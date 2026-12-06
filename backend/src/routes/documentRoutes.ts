import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { PERMISSIONS } from '../config/constants';
import { env } from '../config/env';
import { Application, Student, StudentDocument } from '../models';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import {
  computeSha256,
  documentUpload,
  verifyFileMagicBytes
} from '../middleware/upload';
import { validateBody } from '../middleware/validate';
import { recordAudit } from '../services/auditService';
import { createNotification } from '../services/notificationService';
import { AppError } from '../utils/errors';

const router = Router();
router.use(authenticate);

const reviewDocSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reviewNotes: z.string().trim().max(500).optional()
});

router.get('/', async (req, res, next) => {
  try {
    const canReview = req.user!.permissionCodes.includes(
      PERMISSIONS.DOCUMENTS_REVIEW
    );

    const filter: Record<string, unknown> = {};
    if (!canReview) {
      filter.userId = req.user!.userId;
    } else {
      if (req.query.status) filter.status = String(req.query.status).toUpperCase();
      if (req.query.studentId) filter.studentId = req.query.studentId;
      if (req.query.applicationId) filter.applicationId = req.query.applicationId;
      if (req.query.documentType) filter.documentType = req.query.documentType;
    }

    const docs = await StudentDocument.find(filter)
      .populate('userId', 'firstName lastName email')
      .populate('studentId', 'registrationNumber fullName')
      .populate('reviewedById', 'firstName lastName')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: docs });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/upload',
  requirePermission(PERMISSIONS.DOCUMENTS_UPLOAD, PERMISSIONS.STUDENTS_MANAGE),
  documentUpload.single('file'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        throw new AppError('No file provided', 400, 'FILE_REQUIRED');
      }

      const filePath = path.join(env.uploadDir, req.file.filename);
      const validMagic = verifyFileMagicBytes(filePath, req.file.mimetype);
      if (!validMagic) {
        fs.unlinkSync(filePath);
        throw new AppError(
          'Uploaded file content does not match its declared file format',
          400,
          'INVALID_FILE_SIGNATURE'
        );
      }

      const documentType = z
        .enum([
          'PASSPORT_PHOTO',
          'ACADEMIC_CERTIFICATE',
          'NATIONAL_ID',
          'TRANSCRIPT',
          'OTHER'
        ])
        .parse(req.body.documentType || 'OTHER');

      const [student, app] = await Promise.all([
        Student.findOne({ userId: req.user!.userId }).lean(),
        Application.findOne({ userId: req.user!.userId }).sort({ createdAt: -1 }).lean()
      ]);

      const sha256Checksum = computeSha256(filePath);
      const doc = await StudentDocument.create({
        userId: req.user!.userId,
        studentId: student?._id,
        applicationId: req.body.applicationId || app?._id,
        documentType,
        originalName: req.file.originalname,
        storedFilename: req.file.filename,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        sha256Checksum,
        status: 'PENDING'
      });

      if (student && documentType === 'PASSPORT_PHOTO') {
        await Student.findByIdAndUpdate(student._id, {
          photoDocumentId: doc._id
        });
      }

      await recordAudit({
        action: 'DOCUMENT_UPLOADED',
        entityType: 'StudentDocument',
        entityId: String(doc._id),
        description: `Uploaded ${documentType} (${req.file.originalname})`,
        req
      });

      res.status(201).json({ success: true, data: doc });
    } catch (err) {
      if (req.file) {
        const p = path.join(env.uploadDir, req.file.filename);
        if (fs.existsSync(p)) {
          try {
            fs.unlinkSync(p);
          } catch {
            // ignore cleanup errors
          }
        }
      }
      next(err);
    }
  }
);

router.get('/:id/file', async (req, res, next) => {
  try {
    const doc = await StudentDocument.findById(req.params.id).lean();
    if (!doc) throw new AppError('Document not found', 404, 'NOT_FOUND');

    const canReview =
      req.user!.permissionCodes.includes(PERMISSIONS.DOCUMENTS_REVIEW) ||
      req.user!.permissionCodes.includes(PERMISSIONS.STUDENTS_VIEW_ALL);

    if (!canReview && String(doc.userId) !== req.user!.userId) {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }

    const safeFile = path.basename(doc.storedFilename);
    const fullPath = path.join(env.uploadDir, safeFile);
    if (!fs.existsSync(fullPath)) {
      throw new AppError('Document file missing on storage', 404, 'FILE_MISSING');
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(doc.originalName)}"`
    );
    res.sendFile(fullPath);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/review',
  requirePermission(PERMISSIONS.DOCUMENTS_REVIEW),
  validateBody(reviewDocSchema),
  async (req, res, next) => {
    try {
      const { decision, reviewNotes } = req.body;
      if (decision === 'REJECTED' && !reviewNotes) {
        throw new AppError(
          'Please provide review notes explaining the rejection',
          400,
          'NOTES_REQUIRED'
        );
      }

      const doc = await StudentDocument.findById(req.params.id);
      if (!doc) throw new AppError('Document not found', 404, 'NOT_FOUND');

      doc.status = decision;
      doc.reviewNotes = reviewNotes;
      doc.reviewedById = req.user!.userId as unknown as typeof doc.reviewedById;
      doc.reviewedAt = new Date();
      await doc.save();

      await createNotification({
        recipientUserId: doc.userId,
        title: `Document ${decision === 'APPROVED' ? 'Approved' : 'Rejected'}`,
        message:
          decision === 'APPROVED'
            ? `Your ${doc.documentType} (${doc.originalName}) has been approved.`
            : `Your ${doc.documentType} (${doc.originalName}) was rejected: ${reviewNotes}`,
        type: 'DOCUMENT',
        link: '/documents',
        createdById: req.user!.userId
      });

      await recordAudit({
        action: `DOCUMENT_${decision}`,
        entityType: 'StudentDocument',
        entityId: String(doc._id),
        description: `${decision} document ${doc.originalName}`,
        req
      });

      res.json({ success: true, data: doc });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:id', async (req, res, next) => {
  try {
    const doc = await StudentDocument.findById(req.params.id);
    if (!doc) throw new AppError('Document not found', 404, 'NOT_FOUND');

    const isAdmin = req.user!.permissionCodes.includes(PERMISSIONS.DOCUMENTS_REVIEW);
    const isOwner = String(doc.userId) === req.user!.userId;

    if (!isAdmin && !isOwner) {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }
    if (!isAdmin && doc.status === 'APPROVED') {
      throw new AppError(
        'Approved documents cannot be deleted by students',
        400,
        'LOCKED_DOCUMENT'
      );
    }

    const fullPath = path.join(env.uploadDir, path.basename(doc.storedFilename));
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
    await doc.deleteOne();

    res.json({ success: true, message: 'Document deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
