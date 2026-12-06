import { Router } from 'express';
import { z } from 'zod';
import { runInTransaction } from '../config/db';
import { PERMISSIONS, ROLES } from '../config/constants';
import {
  AcademicYear,
  Application,
  Programme,
  Student,
  StudentDocument
} from '../models';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { validateBody } from '../middleware/validate';
import { recordAudit } from '../services/auditService';
import { formatSequentialCode } from '../services/counterService';
import { createNotification } from '../services/notificationService';
import { getSystemConfig } from '../services/settingService';
import { AppError } from '../utils/errors';

const router = Router();
router.use(authenticate);

const applicationInputSchema = z.object({
  programmeId: z.string().min(1),
  intakeAcademicYearId: z.string().min(1),
  studyMode: z
    .enum(['FULL_TIME', 'PART_TIME', 'EVENING', 'DISTANCE'])
    .default('FULL_TIME'),
  personalInfo: z.object({
    firstName: z.string().trim().min(2),
    middleName: z.string().trim().optional(),
    lastName: z.string().trim().min(2),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
    dateOfBirth: z.coerce.date(),
    nationality: z.string().trim().min(2),
    nationalIdNumber: z.string().trim().min(4)
  }),
  contactInfo: z.object({
    email: z.string().trim().email().toLowerCase(),
    phone: z.string().trim().min(6),
    physicalAddress: z.string().trim().min(3),
    city: z.string().trim().min(2),
    country: z.string().trim().min(2)
  }),
  emergencyContact: z.object({
    fullName: z.string().trim().min(2),
    relationship: z.string().trim().min(2),
    phone: z.string().trim().min(6),
    email: z.string().trim().email().toLowerCase().optional().or(z.literal(''))
  }),
  academicHistory: z
    .array(
      z.object({
        institutionName: z.string().trim().min(2),
        qualification: z.string().trim().min(2),
        yearCompleted: z.coerce.number().int().min(1960).max(2035),
        gradeOrGpa: z.string().trim().min(1)
      })
    )
    .min(1, 'At least one academic qualification is required'),
  statementOfPurpose: z.string().trim().max(2000).optional()
});

const reviewSchema = z.object({
  decision: z.enum(['UNDER_REVIEW', 'APPROVED', 'REJECTED']),
  reviewNotes: z.string().trim().max(1000).optional()
});

router.get('/', async (req, res, next) => {
  try {
    const canReviewAll = req.user!.permissionCodes.includes(
      PERMISSIONS.APPLICATIONS_REVIEW
    );

    const filter: Record<string, unknown> = {};
    if (!canReviewAll) {
      filter.userId = req.user!.userId;
    } else {
      if (req.query.status) filter.status = String(req.query.status).toUpperCase();
      if (req.query.programmeId) filter.programmeId = req.query.programmeId;
      if (req.query.search) {
        const q = String(req.query.search).trim();
        filter.$or = [
          { applicationNumber: { $regex: q, $options: 'i' } },
          { 'personalInfo.firstName': { $regex: q, $options: 'i' } },
          { 'personalInfo.lastName': { $regex: q, $options: 'i' } },
          { 'contactInfo.email': { $regex: q, $options: 'i' } },
          { 'personalInfo.nationalIdNumber': { $regex: q, $options: 'i' } }
        ];
      }
    }

    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));

    const [items, total] = await Promise.all([
      Application.find(filter)
        .populate('programmeId', 'code name level')
        .populate('intakeAcademicYearId', 'label')
        .populate('reviewedById', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Application.countDocuments(filter)
    ]);

    res.json({
      success: true,
      data: { items, total, page, limit, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const app = await Application.findById(req.params.id)
      .populate('programmeId', 'code name level facultyId departmentId')
      .populate('intakeAcademicYearId', 'label')
      .populate('reviewedById', 'firstName lastName email')
      .lean();
    if (!app) throw new AppError('Application not found', 404, 'NOT_FOUND');

    const canReviewAll = req.user!.permissionCodes.includes(
      PERMISSIONS.APPLICATIONS_REVIEW
    );
    if (!canReviewAll && String(app.userId) !== req.user!.userId) {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }

    const documents = await StudentDocument.find({
      $or: [{ applicationId: app._id }, { userId: app.userId }]
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: { application: app, documents } });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  requirePermission(PERMISSIONS.APPLICATIONS_CREATE),
  validateBody(applicationInputSchema),
  async (req, res, next) => {
    try {
      const existingStudent = await Student.findOne({
        userId: req.user!.userId
      }).lean();
      if (existingStudent) {
        throw new AppError(
          'You already have an approved student profile and registration number',
          409,
          'ALREADY_ADMITTED'
        );
      }

      const duplicateApp = await Application.findOne({
        $or: [
          {
            userId: req.user!.userId,
            status: { $in: ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED'] }
          },
          {
            'personalInfo.nationalIdNumber':
              req.body.personalInfo.nationalIdNumber,
            intakeAcademicYearId: req.body.intakeAcademicYearId,
            status: { $in: ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED'] }
          }
        ]
      }).lean();

      if (duplicateApp) {
        throw new AppError(
          'An active or approved admission application already exists for this applicant or National ID',
          409,
          'DUPLICATE_APPLICATION'
        );
      }

      const [programme, year] = await Promise.all([
        Programme.findById(req.body.programmeId).lean(),
        AcademicYear.findById(req.body.intakeAcademicYearId).lean()
      ]);
      if (!programme || !programme.isActive) {
        throw new AppError('Selected programme is unavailable', 400, 'INVALID_PROGRAMME');
      }
      if (!year) {
        throw new AppError('Selected academic year not found', 400, 'INVALID_YEAR');
      }

      const applicationNumber = await formatSequentialCode('APPLICATION', 'APP');
      const created = await Application.create({
        ...req.body,
        applicationNumber,
        userId: req.user!.userId,
        status: 'DRAFT'
      });

      // Attach any previously uploaded unlinked documents by this user
      await StudentDocument.updateMany(
        { userId: req.user!.userId, applicationId: { $exists: false } },
        { $set: { applicationId: created._id } }
      );

      await recordAudit({
        action: 'APPLICATION_CREATED',
        entityType: 'Application',
        entityId: String(created._id),
        description: `Created admission draft ${applicationNumber}`,
        req
      });

      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id',
  requirePermission(PERMISSIONS.APPLICATIONS_CREATE),
  validateBody(applicationInputSchema.partial()),
  async (req, res, next) => {
    try {
      const app = await Application.findById(req.params.id);
      if (!app) throw new AppError('Application not found', 404, 'NOT_FOUND');
      if (String(app.userId) !== req.user!.userId) {
        throw new AppError('Access denied', 403, 'FORBIDDEN');
      }
      if (app.status !== 'DRAFT' && app.status !== 'REJECTED') {
        throw new AppError(
          'Only DRAFT or REJECTED applications can be edited',
          400,
          'APPLICATION_LOCKED'
        );
      }

      Object.assign(app, req.body);
      await app.save();

      res.json({ success: true, data: app });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/submit',
  requirePermission(PERMISSIONS.APPLICATIONS_CREATE),
  async (req, res, next) => {
    try {
      const app = await Application.findById(req.params.id);
      if (!app) throw new AppError('Application not found', 404, 'NOT_FOUND');
      if (String(app.userId) !== req.user!.userId) {
        throw new AppError('Access denied', 403, 'FORBIDDEN');
      }
      if (app.status !== 'DRAFT' && app.status !== 'REJECTED') {
        throw new AppError(
          'Application has already been submitted',
          400,
          'ALREADY_SUBMITTED'
        );
      }

      app.status = 'SUBMITTED';
      app.submittedAt = new Date();
      await app.save();

      await createNotification({
        recipientUserId: req.user!.userId,
        title: 'Admission Application Submitted',
        message: `Your application (${app.applicationNumber}) has been submitted and is awaiting Registrar review.`,
        type: 'APPLICATION',
        link: '/admissions'
      });

      await recordAudit({
        action: 'APPLICATION_SUBMITTED',
        entityType: 'Application',
        entityId: String(app._id),
        description: `Submitted admission application ${app.applicationNumber}`,
        req
      });

      res.json({ success: true, data: app });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/review',
  requirePermission(PERMISSIONS.APPLICATIONS_REVIEW),
  validateBody(reviewSchema),
  async (req, res, next) => {
    try {
      const { decision, reviewNotes } = req.body;
      if (decision === 'REJECTED' && (!reviewNotes || reviewNotes.length < 3)) {
        throw new AppError(
          'Please provide a rejection reason in reviewNotes',
          400,
          'REJECTION_NOTES_REQUIRED'
        );
      }

      const result = await runInTransaction(async (session) => {
        const app = await Application.findById(req.params.id).session(session);
        if (!app) throw new AppError('Application not found', 404, 'NOT_FOUND');

        if (!['SUBMITTED', 'UNDER_REVIEW'].includes(app.status)) {
          throw new AppError(
            `Cannot review application in '${app.status}' status`,
            400,
            'INVALID_STATUS_TRANSITION'
          );
        }

        if (decision === 'UNDER_REVIEW') {
          app.status = 'UNDER_REVIEW';
          app.reviewNotes = reviewNotes;
          app.reviewedById = req.user!.userId as unknown as typeof app.reviewedById;
          await app.save({ session: session || undefined });
          return { application: app, student: null };
        }

        if (decision === 'REJECTED') {
          app.status = 'REJECTED';
          app.reviewNotes = reviewNotes;
          app.reviewedById = req.user!.userId as unknown as typeof app.reviewedById;
          app.reviewedAt = new Date();
          await app.save({ session: session || undefined });

          await createNotification({
            recipientUserId: app.userId,
            title: 'Admission Application Update',
            message: `Your application (${app.applicationNumber}) was not approved. Reason: ${reviewNotes}`,
            type: 'APPLICATION',
            link: '/admissions',
            createdById: req.user!.userId,
            session
          });

          await recordAudit({
            action: 'APPLICATION_REJECTED',
            entityType: 'Application',
            entityId: String(app._id),
            description: `Rejected application ${app.applicationNumber}: ${reviewNotes}`,
            req,
            session
          });

          return { application: app, student: null };
        }

        // APPROVED -> generate unique student registration number and create centralized Student record
        const existingStudent = await Student.findOne({
          $or: [{ userId: app.userId }, { email: app.contactInfo.email }]
        }).session(session);
        if (existingStudent) {
          throw new AppError(
            'A student record already exists for this user/email',
            409,
            'DUPLICATE_STUDENT'
          );
        }

        const programme = await Programme.findById(app.programmeId).session(session);
        if (!programme) {
          throw new AppError('Programme not found', 404, 'PROGRAMME_NOT_FOUND');
        }

        const config = await getSystemConfig();
        const regNumber = await formatSequentialCode(
          'STUDENT_REG',
          config.registrationNumberPrefix || 'REG',
          4,
          session
        );

        const fullName = [
          app.personalInfo.firstName,
          app.personalInfo.middleName,
          app.personalInfo.lastName
        ]
          .filter(Boolean)
          .join(' ');

        const [student] = await Student.create(
          [
            {
              userId: app.userId,
              applicationId: app._id,
              registrationNumber: regNumber,
              firstName: app.personalInfo.firstName,
              middleName: app.personalInfo.middleName,
              lastName: app.personalInfo.lastName,
              fullName,
              gender: app.personalInfo.gender,
              dateOfBirth: app.personalInfo.dateOfBirth,
              nationality: app.personalInfo.nationality,
              nationalIdNumber: app.personalInfo.nationalIdNumber,
              email: app.contactInfo.email,
              phone: app.contactInfo.phone,
              physicalAddress: `${app.contactInfo.physicalAddress}, ${app.contactInfo.city}, ${app.contactInfo.country}`,
              emergencyContact: app.emergencyContact,
              programmeId: programme._id,
              facultyId: programme.facultyId,
              departmentId: programme.departmentId,
              yearOfStudy: 1,
              academicStatus: 'ACTIVE',
              admissionDate: new Date()
            }
          ],
          session ? { session } : {}
        );

        // Link uploaded documents to the new Student record
        await StudentDocument.updateMany(
          { userId: app.userId },
          { $set: { studentId: student._id, applicationId: app._id } },
          session ? { session } : {}
        );

        app.status = 'APPROVED';
        app.reviewNotes = reviewNotes;
        app.reviewedById = req.user!.userId as unknown as typeof app.reviewedById;
        app.reviewedAt = new Date();
        app.generatedRegistrationNumber = regNumber;
        await app.save({ session: session || undefined });

        await createNotification({
          recipientUserId: app.userId,
          title: 'Admission Approved! Welcome to the University',
          message: `Congratulations! Your application (${app.applicationNumber}) has been approved. Your Registration Number is ${regNumber}.`,
          type: 'APPLICATION',
          link: '/dashboard',
          createdById: req.user!.userId,
          session
        });

        await recordAudit({
          action: 'APPLICATION_APPROVED',
          entityType: 'Application',
          entityId: String(app._id),
          description: `Approved application ${app.applicationNumber} -> Assigned ${regNumber}`,
          metadata: { studentId: String(student._id), regNumber },
          req,
          session
        });

        return { application: app, student };
      });

      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
