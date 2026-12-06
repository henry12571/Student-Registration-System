import { Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS, ROLES } from '../config/constants';
import { Student, StudentDocument } from '../models';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { validateBody } from '../middleware/validate';
import { recordAudit } from '../services/auditService';
import { AppError } from '../utils/errors';

const router = Router();
router.use(authenticate);

const studentSelfUpdateSchema = z.object({
  phone: z.string().trim().min(6).max(30).optional(),
  physicalAddress: z.string().trim().min(4).max(300).optional(),
  emergencyContact: z
    .object({
      fullName: z.string().trim().min(2),
      relationship: z.string().trim().min(2),
      phone: z.string().trim().min(6),
      email: z.string().trim().email().toLowerCase().optional().or(z.literal(''))
    })
    .optional()
});

const staffUpdateStudentSchema = z.object({
  firstName: z.string().trim().min(2).optional(),
  middleName: z.string().trim().optional(),
  lastName: z.string().trim().min(2).optional(),
  phone: z.string().trim().min(6).optional(),
  physicalAddress: z.string().trim().min(3).optional(),
  programmeId: z.string().optional(),
  facultyId: z.string().optional(),
  departmentId: z.string().optional(),
  yearOfStudy: z.number().int().min(1).max(8).optional(),
  academicStatus: z
    .enum(['ACTIVE', 'DEFERRED', 'SUSPENDED', 'GRADUATED', 'WITHDRAWN'])
    .optional(),
  completedCourseIds: z.array(z.string()).optional()
});

router.get(
  '/',
  requirePermission(PERMISSIONS.STUDENTS_VIEW_ALL),
  async (req, res, next) => {
    try {
      const filter: Record<string, unknown> = {};
      if (req.query.facultyId) filter.facultyId = req.query.facultyId;
      if (req.query.departmentId) filter.departmentId = req.query.departmentId;
      if (req.query.programmeId) filter.programmeId = req.query.programmeId;
      if (req.query.yearOfStudy) filter.yearOfStudy = Number(req.query.yearOfStudy);
      if (req.query.academicStatus) {
        filter.academicStatus = String(req.query.academicStatus).toUpperCase();
      }
      if (req.query.search) {
        const q = String(req.query.search).trim();
        filter.$or = [
          { registrationNumber: { $regex: q, $options: 'i' } },
          { fullName: { $regex: q, $options: 'i' } },
          { email: { $regex: q, $options: 'i' } }
        ];
      }

      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));

      const [items, total] = await Promise.all([
        Student.find(filter)
          .populate('programmeId', 'code name level')
          .populate('facultyId', 'code name')
          .populate('departmentId', 'code name')
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        Student.countDocuments(filter)
      ]);

      res.json({
        success: true,
        data: { items, total, page, limit, pages: Math.ceil(total / limit) }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/me', async (req, res, next) => {
  try {
    const student = await Student.findOne({ userId: req.user!.userId })
      .populate('programmeId', 'code name level durationYears requiredCreditUnits')
      .populate('facultyId', 'code name')
      .populate('departmentId', 'code name')
      .populate('completedCourseIds', 'code title creditUnits')
      .lean();
    if (!student) {
      throw new AppError('Student profile not found', 404, 'STUDENT_NOT_FOUND');
    }
    const documents = await StudentDocument.find({ studentId: student._id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: { student, documents } });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/me',
  requirePermission(PERMISSIONS.STUDENTS_VIEW_OWN),
  validateBody(studentSelfUpdateSchema),
  async (req, res, next) => {
    try {
      const student = await Student.findOne({ userId: req.user!.userId });
      if (!student) {
        throw new AppError('Student profile not found', 404, 'STUDENT_NOT_FOUND');
      }

      if (req.body.phone !== undefined) student.phone = req.body.phone;
      if (req.body.physicalAddress !== undefined) {
        student.physicalAddress = req.body.physicalAddress;
      }
      if (req.body.emergencyContact !== undefined) {
        student.emergencyContact = req.body.emergencyContact;
      }
      await student.save();

      await recordAudit({
        action: 'STUDENT_SELF_UPDATED',
        entityType: 'Student',
        entityId: String(student._id),
        description: `Student ${student.registrationNumber} updated personal contact details`,
        req
      });

      res.json({ success: true, data: student });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id)
      .populate('programmeId', 'code name level durationYears requiredCreditUnits')
      .populate('facultyId', 'code name')
      .populate('departmentId', 'code name')
      .populate('completedCourseIds', 'code title creditUnits')
      .lean();
    if (!student) throw new AppError('Student not found', 404, 'NOT_FOUND');

    const canViewAll =
      req.user!.permissionCodes.includes(PERMISSIONS.STUDENTS_VIEW_ALL) ||
      req.user!.roleName === ROLES.LECTURER;

    if (!canViewAll && String(student.userId) !== req.user!.userId) {
      throw new AppError(
        'Students can only access their own private records',
        403,
        'FORBIDDEN'
      );
    }

    const documents = await StudentDocument.find({ studentId: student._id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: { student, documents } });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id',
  requirePermission(PERMISSIONS.STUDENTS_MANAGE),
  validateBody(staffUpdateStudentSchema),
  async (req, res, next) => {
    try {
      const student = await Student.findById(req.params.id);
      if (!student) throw new AppError('Student not found', 404, 'NOT_FOUND');

      Object.assign(student, req.body);
      student.fullName = [student.firstName, student.middleName, student.lastName]
        .filter(Boolean)
        .join(' ');
      await student.save();

      await recordAudit({
        action: 'STUDENT_RECORD_UPDATED',
        entityType: 'Student',
        entityId: String(student._id),
        description: `Staff updated student record ${student.registrationNumber}`,
        metadata: req.body,
        req
      });

      res.json({ success: true, data: student });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
