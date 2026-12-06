import { Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS, ROLES } from '../config/constants';
import {
  AcademicYear,
  Course,
  CourseRegistration,
  Department,
  Faculty,
  Programme,
  Semester,
  SemesterRegistration,
  User
} from '../models';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { validateBody } from '../middleware/validate';
import { recordAudit } from '../services/auditService';
import { AppError } from '../utils/errors';

const router = Router();
router.use(authenticate);

const facultySchema = z.object({
  code: z.string().trim().min(2).max(16).toUpperCase(),
  name: z.string().trim().min(3).max(120),
  deanName: z.string().trim().optional(),
  description: z.string().trim().optional(),
  isActive: z.boolean().optional()
});

const departmentSchema = z.object({
  code: z.string().trim().min(2).max(16).toUpperCase(),
  name: z.string().trim().min(3).max(120),
  facultyId: z.string().min(1),
  headName: z.string().trim().optional(),
  description: z.string().trim().optional(),
  isActive: z.boolean().optional()
});

const programmeSchema = z.object({
  code: z.string().trim().min(2).max(20).toUpperCase(),
  name: z.string().trim().min(3).max(150),
  level: z.enum(['CERTIFICATE', 'DIPLOMA', 'UNDERGRADUATE', 'POSTGRADUATE']),
  durationYears: z.number().int().min(1).max(8),
  facultyId: z.string().min(1),
  departmentId: z.string().min(1),
  requiredCreditUnits: z.number().int().min(10).max(400),
  minimumEntryRequirements: z.string().trim().optional(),
  description: z.string().trim().optional(),
  isActive: z.boolean().optional()
});

const courseSchema = z.object({
  code: z.string().trim().min(2).max(20).toUpperCase(),
  title: z.string().trim().min(3).max(160),
  creditUnits: z.number().int().min(1).max(12),
  description: z.string().trim().optional(),
  departmentId: z.string().min(1),
  programmeId: z.string().optional().nullable(),
  studyYear: z.number().int().min(1).max(8),
  semesterNumber: z.union([z.literal(1), z.literal(2)]),
  capacity: z.number().int().min(1).max(2000),
  lecturerId: z.string().optional().nullable(),
  prerequisiteIds: z.array(z.string()).optional(),
  isElective: z.boolean().optional(),
  isActive: z.boolean().optional()
});

const academicYearSchema = z.object({
  label: z.string().trim().min(4).max(30),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  isCurrent: z.boolean().optional()
});

const semesterSchema = z.object({
  academicYearId: z.string().min(1),
  name: z.string().trim().min(3).max(60),
  semesterNumber: z.union([z.literal(1), z.literal(2)]),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  registrationDeadline: z.coerce.date(),
  addDropDeadline: z.coerce.date().optional(),
  isCurrent: z.boolean().optional(),
  registrationOpen: z.boolean().optional()
});

// ---------------- FACULTIES ----------------
router.get('/faculties', async (_req, res, next) => {
  try {
    const items = await Faculty.find().sort({ name: 1 }).lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/faculties',
  requirePermission(PERMISSIONS.ACADEMIC_MANAGE),
  validateBody(facultySchema),
  async (req, res, next) => {
    try {
      const created = await Faculty.create(req.body);
      await recordAudit({
        action: 'FACULTY_CREATED',
        entityType: 'Faculty',
        entityId: String(created._id),
        description: `Created faculty ${created.code} - ${created.name}`,
        req
      });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/faculties/:id',
  requirePermission(PERMISSIONS.ACADEMIC_MANAGE),
  validateBody(facultySchema.partial()),
  async (req, res, next) => {
    try {
      const updated = await Faculty.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true
      });
      if (!updated) throw new AppError('Faculty not found', 404, 'NOT_FOUND');
      await recordAudit({
        action: 'FACULTY_UPDATED',
        entityType: 'Faculty',
        entityId: String(updated._id),
        description: `Updated faculty ${updated.code}`,
        req
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// ---------------- DEPARTMENTS ----------------
router.get('/departments', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.facultyId) filter.facultyId = req.query.facultyId;
    const items = await Department.find(filter)
      .populate('facultyId', 'code name')
      .sort({ name: 1 })
      .lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/departments',
  requirePermission(PERMISSIONS.ACADEMIC_MANAGE),
  validateBody(departmentSchema),
  async (req, res, next) => {
    try {
      const faculty = await Faculty.findById(req.body.facultyId).lean();
      if (!faculty) throw new AppError('Faculty not found', 404, 'NOT_FOUND');
      const created = await Department.create(req.body);
      await recordAudit({
        action: 'DEPARTMENT_CREATED',
        entityType: 'Department',
        entityId: String(created._id),
        description: `Created department ${created.code} - ${created.name}`,
        req
      });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/departments/:id',
  requirePermission(PERMISSIONS.ACADEMIC_MANAGE),
  validateBody(departmentSchema.partial()),
  async (req, res, next) => {
    try {
      const updated = await Department.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true
      });
      if (!updated) throw new AppError('Department not found', 404, 'NOT_FOUND');
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// ---------------- PROGRAMMES ----------------
router.get('/programmes', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.facultyId) filter.facultyId = req.query.facultyId;
    if (req.query.departmentId) filter.departmentId = req.query.departmentId;
    if (req.query.activeOnly === 'true') filter.isActive = true;

    const items = await Programme.find(filter)
      .populate('facultyId', 'code name')
      .populate('departmentId', 'code name')
      .sort({ name: 1 })
      .lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/programmes',
  requirePermission(PERMISSIONS.ACADEMIC_MANAGE),
  validateBody(programmeSchema),
  async (req, res, next) => {
    try {
      const dept = await Department.findById(req.body.departmentId).lean();
      if (!dept) throw new AppError('Department not found', 404, 'NOT_FOUND');

      const created = await Programme.create(req.body);
      await recordAudit({
        action: 'PROGRAMME_CREATED',
        entityType: 'Programme',
        entityId: String(created._id),
        description: `Created programme ${created.code} - ${created.name}`,
        req
      });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/programmes/:id',
  requirePermission(PERMISSIONS.ACADEMIC_MANAGE),
  validateBody(programmeSchema.partial()),
  async (req, res, next) => {
    try {
      const updated = await Programme.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true
      });
      if (!updated) throw new AppError('Programme not found', 404, 'NOT_FOUND');
      await recordAudit({
        action: 'PROGRAMME_UPDATED',
        entityType: 'Programme',
        entityId: String(updated._id),
        description: `Updated programme ${updated.code}`,
        req
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// ---------------- COURSES ----------------
router.get('/courses', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.departmentId) filter.departmentId = req.query.departmentId;
    if (req.query.programmeId) filter.programmeId = req.query.programmeId;
    if (req.query.semesterNumber) {
      filter.semesterNumber = Number(req.query.semesterNumber);
    }
    if (req.query.search) {
      const q = String(req.query.search).trim();
      filter.$or = [
        { code: { $regex: q, $options: 'i' } },
        { title: { $regex: q, $options: 'i' } }
      ];
    }

    const items = await Course.find(filter)
      .populate('departmentId', 'code name')
      .populate('programmeId', 'code name')
      .populate('lecturerId', 'firstName lastName email')
      .populate('prerequisiteIds', 'code title')
      .sort({ code: 1 })
      .lean();

    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/courses',
  requirePermission(PERMISSIONS.ACADEMIC_MANAGE),
  validateBody(courseSchema),
  async (req, res, next) => {
    try {
      const payload = { ...req.body };
      if (!payload.programmeId) delete payload.programmeId;
      if (!payload.lecturerId) delete payload.lecturerId;
      const created = await Course.create(payload);
      await recordAudit({
        action: 'COURSE_CREATED',
        entityType: 'Course',
        entityId: String(created._id),
        description: `Created course ${created.code} - ${created.title}`,
        req
      });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/courses/:id',
  requirePermission(PERMISSIONS.ACADEMIC_MANAGE),
  validateBody(courseSchema.partial()),
  async (req, res, next) => {
    try {
      const payload = { ...req.body };
      if (payload.prerequisiteIds?.includes(req.params.id)) {
        throw new AppError(
          'A course cannot be a prerequisite of itself',
          400,
          'INVALID_PREREQUISITE'
        );
      }
      const updated = await Course.findByIdAndUpdate(req.params.id, payload, {
        new: true,
        runValidators: true
      });
      if (!updated) throw new AppError('Course not found', 404, 'NOT_FOUND');
      await recordAudit({
        action: 'COURSE_UPDATED',
        entityType: 'Course',
        entityId: String(updated._id),
        description: `Updated course ${updated.code}`,
        req
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// ---------------- ACADEMIC YEARS & SEMESTERS ----------------
router.get('/academic-years', async (_req, res, next) => {
  try {
    const items = await AcademicYear.find().sort({ startDate: -1 }).lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/academic-years',
  requirePermission(PERMISSIONS.SEMESTER_MANAGE, PERMISSIONS.ACADEMIC_MANAGE),
  validateBody(academicYearSchema),
  async (req, res, next) => {
    try {
      if (req.body.endDate <= req.body.startDate) {
        throw new AppError('End date must be after start date', 400, 'INVALID_DATES');
      }
      if (req.body.isCurrent) {
        await AcademicYear.updateMany({}, { $set: { isCurrent: false } });
      }
      const created = await AcademicYear.create(req.body);
      await recordAudit({
        action: 'ACADEMIC_YEAR_CREATED',
        entityType: 'AcademicYear',
        entityId: String(created._id),
        description: `Created academic year ${created.label}`,
        req
      });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/academic-years/:id',
  requirePermission(PERMISSIONS.SEMESTER_MANAGE, PERMISSIONS.ACADEMIC_MANAGE),
  validateBody(academicYearSchema.partial()),
  async (req, res, next) => {
    try {
      if (req.body.isCurrent) {
        await AcademicYear.updateMany(
          { _id: { $ne: req.params.id } },
          { $set: { isCurrent: false } }
        );
      }
      const updated = await AcademicYear.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true
      });
      if (!updated) throw new AppError('Academic year not found', 404, 'NOT_FOUND');
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/semesters', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.academicYearId) filter.academicYearId = req.query.academicYearId;
    const items = await Semester.find(filter)
      .populate('academicYearId', 'label isCurrent')
      .sort({ startDate: -1 })
      .lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/semesters',
  requirePermission(PERMISSIONS.SEMESTER_MANAGE, PERMISSIONS.ACADEMIC_MANAGE),
  validateBody(semesterSchema),
  async (req, res, next) => {
    try {
      if (req.body.endDate <= req.body.startDate) {
        throw new AppError('Semester end date must be after start date', 400, 'INVALID_DATES');
      }
      if (req.body.isCurrent) {
        await Semester.updateMany({}, { $set: { isCurrent: false } });
      }
      const created = await Semester.create(req.body);
      await recordAudit({
        action: 'SEMESTER_CREATED',
        entityType: 'Semester',
        entityId: String(created._id),
        description: `Created semester ${created.name}`,
        req
      });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/semesters/:id',
  requirePermission(PERMISSIONS.SEMESTER_MANAGE, PERMISSIONS.ACADEMIC_MANAGE),
  validateBody(semesterSchema.partial()),
  async (req, res, next) => {
    try {
      if (req.body.isCurrent) {
        await Semester.updateMany(
          { _id: { $ne: req.params.id } },
          { $set: { isCurrent: false } }
        );
      }
      const updated = await Semester.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true
      });
      if (!updated) throw new AppError('Semester not found', 404, 'NOT_FOUND');
      await recordAudit({
        action: 'SEMESTER_UPDATED',
        entityType: 'Semester',
        entityId: String(updated._id),
        description: `Updated semester ${updated.name} (open=${updated.registrationOpen}, current=${updated.isCurrent})`,
        req
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// ---------------- LECTURERS & CLASS LISTS ----------------
router.get(
  '/lecturers',
  requirePermission(PERMISSIONS.ACADEMIC_MANAGE, PERMISSIONS.USERS_MANAGE),
  async (_req, res, next) => {
    try {
      const lecturers = await User.find({
        roleName: ROLES.LECTURER,
        isActive: true
      })
        .select('firstName lastName email departmentId')
        .sort({ firstName: 1 })
        .lean();
      res.json({ success: true, data: lecturers });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/lecturer/courses',
  requirePermission(
    PERMISSIONS.COURSES_VIEW_ASSIGNED,
    PERMISSIONS.ACADEMIC_MANAGE
  ),
  async (req, res, next) => {
    try {
      const filter: Record<string, unknown> = { isActive: true };
      if (req.user!.roleName === ROLES.LECTURER) {
        filter.lecturerId = req.user!.userId;
      }

      const currentSem = await Semester.findOne({ isCurrent: true }).lean();
      const courses = await Course.find(filter)
        .populate('departmentId', 'code name')
        .populate('programmeId', 'code name')
        .populate('lecturerId', 'firstName lastName email')
        .sort({ code: 1 })
        .lean();

      const counts = currentSem
        ? await CourseRegistration.aggregate([
            {
              $match: {
                semesterId: currentSem._id,
                status: 'REGISTERED'
              }
            },
            { $group: { _id: '$courseId', count: { $sum: 1 } } }
          ])
        : [];

      const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
      const enriched = courses.map((c) => ({
        ...c,
        currentEnrollmentCount: countMap.get(String(c._id)) || 0
      }));

      res.json({ success: true, data: enriched });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/lecturer/courses/:courseId/classlist',
  requirePermission(
    PERMISSIONS.COURSES_VIEW_CLASSLIST,
    PERMISSIONS.ACADEMIC_MANAGE,
    PERMISSIONS.REGISTRATION_VIEW_ALL
  ),
  async (req, res, next) => {
    try {
      const course = await Course.findById(req.params.courseId)
        .populate('lecturerId', 'firstName lastName email')
        .lean();
      if (!course) throw new AppError('Course not found', 404, 'NOT_FOUND');

      if (
        req.user!.roleName === ROLES.LECTURER &&
        String((course.lecturerId as { _id?: unknown })?._id || course.lecturerId) !==
          req.user!.userId
      ) {
        throw new AppError(
          'You can only view class lists for courses assigned to you',
          403,
          'FORBIDDEN'
        );
      }

      const semesterId = req.query.semesterId
        ? String(req.query.semesterId)
        : String((await Semester.findOne({ isCurrent: true }).lean())?._id || '');

      if (!semesterId) {
        res.json({ success: true, data: { course, semester: null, students: [] } });
        return;
      }

      const semester = await Semester.findById(semesterId)
        .populate('academicYearId', 'label')
        .lean();

      const approvedRegs = await SemesterRegistration.find({
        semesterId,
        status: 'APPROVED'
      })
        .select('_id')
        .lean();
      const approvedRegIds = approvedRegs.map((r) => r._id);

      const enrollments = await CourseRegistration.find({
        courseId: course._id,
        semesterId,
        status: 'REGISTERED',
        semesterRegistrationId: { $in: approvedRegIds }
      })
        .populate({
          path: 'studentId',
          select: 'registrationNumber fullName email yearOfStudy academicStatus programmeId',
          populate: { path: 'programmeId', select: 'code name' }
        })
        .lean();

      res.json({
        success: true,
        data: {
          course,
          semester,
          students: enrollments
            .map((e) => e.studentId)
            .filter(Boolean)
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
