import { Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../config/constants';
import {
  FeeStructure,
  Payment,
  Semester,
  SemesterRegistration,
  Student
} from '../models';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { validateBody } from '../middleware/validate';
import { recordAudit } from '../services/auditService';
import { formatSequentialCode } from '../services/counterService';
import { getStudentSemesterFeeSummary } from '../services/financeService';
import { createNotification } from '../services/notificationService';
import { generateFinancialStatementPdf } from '../services/pdfService';
import { getSystemConfig } from '../services/settingService';
import { AppError } from '../utils/errors';

const router = Router();
router.use(authenticate);

const feeStructureSchema = z.object({
  programmeId: z.string().min(1),
  academicYearId: z.string().min(1),
  semesterNumber: z.union([z.literal(1), z.literal(2)]),
  tuitionFee: z.coerce.number().min(0),
  registrationFee: z.coerce.number().min(0).default(0),
  technologyFee: z.coerce.number().min(0).default(0),
  libraryFee: z.coerce.number().min(0).default(0),
  examFee: z.coerce.number().min(0).default(0),
  otherFees: z.coerce.number().min(0).default(0),
  currency: z.string().trim().min(3).max(5).default('UGX'),
  description: z.string().trim().optional()
});

const createPaymentSchema = z.object({
  studentId: z.string().optional(),
  semesterId: z.string().min(1),
  amount: z.coerce.number().positive(),
  currency: z.string().trim().min(3).max(5).default('UGX'),
  paymentMethod: z.enum([
    'BANK_DEPOSIT',
    'MOBILE_MONEY',
    'CARD_GATEWAY_STUB',
    'CASH',
    'SCHOLARSHIP'
  ]),
  referenceNumber: z.string().trim().min(3).max(80),
  paymentDate: z.coerce.date().optional(),
  notes: z.string().trim().max(500).optional()
});

const rejectPaymentSchema = z.object({
  rejectionReason: z.string().trim().min(3).max(500)
});

router.get('/fee-structures', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.programmeId) filter.programmeId = req.query.programmeId;
    if (req.query.academicYearId) filter.academicYearId = req.query.academicYearId;

    const items = await FeeStructure.find(filter)
      .populate('programmeId', 'code name level')
      .populate('academicYearId', 'label')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/fee-structures',
  requirePermission(PERMISSIONS.FINANCE_MANAGE_FEES),
  validateBody(feeStructureSchema),
  async (req, res, next) => {
    try {
      const b = req.body;
      const totalAmount =
        b.tuitionFee +
        b.registrationFee +
        b.technologyFee +
        b.libraryFee +
        b.examFee +
        b.otherFees;

      const created = await FeeStructure.findOneAndUpdate(
        {
          programmeId: b.programmeId,
          academicYearId: b.academicYearId,
          semesterNumber: b.semesterNumber
        },
        { ...b, totalAmount },
        { upsert: true, new: true, runValidators: true }
      );

      await recordAudit({
        action: 'FEE_STRUCTURE_SAVED',
        entityType: 'FeeStructure',
        entityId: String(created._id),
        description: `Saved fee structure (${b.currency} ${totalAmount})`,
        req
      });

      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/summary', async (req, res, next) => {
  try {
    const canViewAll = req.user!.permissionCodes.includes(
      PERMISSIONS.FINANCE_VIEW_ALL
    );

    let studentId = req.query.studentId ? String(req.query.studentId) : '';
    if (!canViewAll || !studentId) {
      const own = await Student.findOne({ userId: req.user!.userId }).lean();
      if (!own) {
        if (!canViewAll) {
          throw new AppError('Student profile not found', 404, 'STUDENT_NOT_FOUND');
        }
        throw new AppError('studentId query parameter required', 400, 'MISSING_PARAM');
      }
      studentId = String(own._id);
    }

    const semesterId = req.query.semesterId
      ? String(req.query.semesterId)
      : String((await Semester.findOne({ isCurrent: true }).lean())?._id || '');

    if (!semesterId) {
      throw new AppError('No active semester found', 404, 'SEMESTER_NOT_FOUND');
    }

    const summary = await getStudentSemesterFeeSummary(studentId, semesterId);
    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
});

router.get('/payments', async (req, res, next) => {
  try {
    const canViewAll = req.user!.permissionCodes.includes(
      PERMISSIONS.FINANCE_VIEW_ALL
    );

    const filter: Record<string, unknown> = {};
    if (!canViewAll) {
      const own = await Student.findOne({ userId: req.user!.userId }).lean();
      if (!own) {
        res.json({ success: true, data: [] });
        return;
      }
      filter.studentId = own._id;
    } else {
      if (req.query.studentId) filter.studentId = req.query.studentId;
      if (req.query.semesterId) filter.semesterId = req.query.semesterId;
      if (req.query.status) filter.status = String(req.query.status).toUpperCase();
    }

    const payments = await Payment.find(filter)
      .populate({
        path: 'studentId',
        select: 'registrationNumber fullName email programmeId',
        populate: { path: 'programmeId', select: 'code name' }
      })
      .populate('semesterId', 'name semesterNumber')
      .populate('academicYearId', 'label')
      .populate('verifiedById', 'firstName lastName')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: payments });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/payments',
  requirePermission(PERMISSIONS.FINANCE_RECORD_PAYMENT),
  validateBody(createPaymentSchema),
  async (req, res, next) => {
    try {
      const canVerify = req.user!.permissionCodes.includes(
        PERMISSIONS.FINANCE_VERIFY_PAYMENT
      );
      const config = await getSystemConfig();

      let targetStudent;
      if (canVerify && req.body.studentId) {
        targetStudent = await Student.findById(req.body.studentId).lean();
      } else {
        if (!config.allowStudentPaymentSubmission && !canVerify) {
          throw new AppError(
            'Self-service payment submission is disabled by administration',
            403,
            'PAYMENT_SUBMISSION_DISABLED'
          );
        }
        targetStudent = await Student.findOne({ userId: req.user!.userId }).lean();
      }

      if (!targetStudent) {
        throw new AppError('Student record not found', 404, 'STUDENT_NOT_FOUND');
      }

      const semester = await Semester.findById(req.body.semesterId).lean();
      if (!semester) throw new AppError('Semester not found', 404, 'NOT_FOUND');

      const receiptNumber = await formatSequentialCode('RECEIPT', 'RCP');

      // Security & business rule: Always create payments as PENDING.
      // Never falsely mark payments as successful without explicit verification.
      const payment = await Payment.create({
        studentId: targetStudent._id,
        academicYearId: semester.academicYearId,
        semesterId: semester._id,
        receiptNumber,
        amount: req.body.amount,
        currency: req.body.currency,
        paymentMethod: req.body.paymentMethod,
        referenceNumber: req.body.referenceNumber,
        status: 'PENDING',
        paymentDate: req.body.paymentDate || new Date(),
        recordedById: req.user!.userId,
        notes: req.body.notes
      });

      await createNotification({
        recipientUserId: targetStudent.userId,
        title: 'Payment Recorded (Pending Verification)',
        message: `Payment ${receiptNumber} (${req.body.currency} ${req.body.amount}) has been recorded and is awaiting Finance verification.`,
        type: 'FINANCE',
        link: '/finance'
      });

      await recordAudit({
        action: 'PAYMENT_RECORDED',
        entityType: 'Payment',
        entityId: String(payment._id),
        description: `Recorded PENDING payment ${receiptNumber} for ${targetStudent.registrationNumber}`,
        metadata: { amount: payment.amount, method: payment.paymentMethod },
        req
      });

      res.status(201).json({ success: true, data: payment });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/payments/:id/verify',
  requirePermission(PERMISSIONS.FINANCE_VERIFY_PAYMENT),
  async (req, res, next) => {
    try {
      const payment = await Payment.findById(req.params.id);
      if (!payment) throw new AppError('Payment not found', 404, 'NOT_FOUND');
      if (payment.status !== 'PENDING') {
        throw new AppError(
          `Cannot verify payment in '${payment.status}' status`,
          400,
          'INVALID_PAYMENT_STATUS'
        );
      }

      payment.status = 'VERIFIED';
      payment.verifiedById = req.user!.userId as unknown as typeof payment.verifiedById;
      payment.verifiedAt = new Date();
      await payment.save();

      const student = await Student.findById(payment.studentId).lean();
      const summary = await getStudentSemesterFeeSummary(
        payment.studentId,
        payment.semesterId
      );

      // Update any existing SemesterRegistration feeCleared flag
      await SemesterRegistration.updateMany(
        { studentId: payment.studentId, semesterId: payment.semesterId },
        { $set: { feeCleared: summary.isCleared } }
      );

      if (student) {
        await createNotification({
          recipientUserId: student.userId,
          title: 'Payment Verified',
          message: `Your payment ${payment.receiptNumber} (${payment.currency} ${payment.amount.toFixed(2)}) has been verified. Remaining balance: ${payment.currency} ${summary.outstandingBalance.toFixed(2)}.`,
          type: 'FINANCE',
          link: '/finance',
          createdById: req.user!.userId
        });
      }

      await recordAudit({
        action: 'PAYMENT_VERIFIED',
        entityType: 'Payment',
        entityId: String(payment._id),
        description: `Verified payment ${payment.receiptNumber} (${payment.currency} ${payment.amount})`,
        req
      });

      res.json({ success: true, data: { payment, feeSummary: summary } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/payments/:id/reject',
  requirePermission(PERMISSIONS.FINANCE_VERIFY_PAYMENT),
  validateBody(rejectPaymentSchema),
  async (req, res, next) => {
    try {
      const payment = await Payment.findById(req.params.id);
      if (!payment) throw new AppError('Payment not found', 404, 'NOT_FOUND');
      if (payment.status !== 'PENDING') {
        throw new AppError(
          `Cannot reject payment in '${payment.status}' status`,
          400,
          'INVALID_PAYMENT_STATUS'
        );
      }

      payment.status = 'REJECTED';
      payment.verifiedById = req.user!.userId as unknown as typeof payment.verifiedById;
      payment.verifiedAt = new Date();
      payment.rejectionReason = req.body.rejectionReason;
      await payment.save();

      const student = await Student.findById(payment.studentId).lean();
      if (student) {
        await createNotification({
          recipientUserId: student.userId,
          title: 'Payment Verification Rejected',
          message: `Payment ${payment.receiptNumber} could not be verified: ${req.body.rejectionReason}`,
          type: 'FINANCE',
          link: '/finance',
          createdById: req.user!.userId
        });
      }

      await recordAudit({
        action: 'PAYMENT_REJECTED',
        entityType: 'Payment',
        entityId: String(payment._id),
        description: `Rejected payment ${payment.receiptNumber}: ${req.body.rejectionReason}`,
        req
      });

      res.json({ success: true, data: payment });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/outstanding-balances',
  requirePermission(PERMISSIONS.FINANCE_VIEW_ALL),
  async (req, res, next) => {
    try {
      const semesterId = req.query.semesterId
        ? String(req.query.semesterId)
        : String((await Semester.findOne({ isCurrent: true }).lean())?._id || '');

      if (!semesterId) {
        res.json({ success: true, data: [] });
        return;
      }

      const students = await Student.find({ academicStatus: 'ACTIVE' })
        .populate('programmeId', 'code name')
        .sort({ registrationNumber: 1 })
        .lean();

      const rows = [];
      for (const s of students) {
        const summary = await getStudentSemesterFeeSummary(s._id, semesterId);
        if (summary.outstandingBalance > 0) {
          rows.push({
            registrationNumber: s.registrationNumber,
            fullName: s.fullName,
            email: s.email,
            programme: (s.programmeId as unknown as { name: string })?.name || '',
            ...summary
          });
        }
      }

      res.json({ success: true, data: rows });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/statement-pdf', async (req, res, next) => {
  try {
    const canViewAll = req.user!.permissionCodes.includes(
      PERMISSIONS.FINANCE_VIEW_ALL
    );

    let student;
    if (canViewAll && req.query.studentId) {
      student = await Student.findById(req.query.studentId)
        .populate('programmeId', 'code name')
        .lean();
    } else {
      student = await Student.findOne({ userId: req.user!.userId })
        .populate('programmeId', 'code name')
        .lean();
    }

    if (!student) throw new AppError('Student not found', 404, 'STUDENT_NOT_FOUND');

    const semesterId = req.query.semesterId
      ? String(req.query.semesterId)
      : String((await Semester.findOne({ isCurrent: true }).lean())?._id || '');
    const semester = await Semester.findById(semesterId)
      .populate('academicYearId', 'label')
      .lean();
    if (!semester) throw new AppError('Semester not found', 404, 'SEMESTER_NOT_FOUND');

    const [summary, payments] = await Promise.all([
      getStudentSemesterFeeSummary(student._id, semester._id),
      Payment.find({ studentId: student._id, semesterId: semester._id })
        .sort({ paymentDate: -1 })
        .lean()
    ]);

    const pdf = await generateFinancialStatementPdf({
      registrationNumber: student.registrationNumber,
      studentName: student.fullName,
      programmeName: (student.programmeId as unknown as { name: string })?.name || '',
      academicYear: (semester.academicYearId as unknown as { label: string })?.label || '',
      semesterName: semester.name,
      currency: summary.currency,
      breakdown: summary.breakdown,
      totalBilled: summary.totalBilled,
      verifiedPaid: summary.verifiedPaid,
      pendingAmount: summary.pendingAmount,
      outstandingBalance: summary.outstandingBalance,
      payments
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Statement-${student.registrationNumber}.pdf"`
    );
    res.send(pdf);
  } catch (err) {
    next(err);
  }
});

export default router;
