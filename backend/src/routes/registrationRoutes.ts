import { Router } from 'express';
import { z } from 'zod';
import { runInTransaction } from '../config/db';
import { PERMISSIONS } from '../config/constants';
import {
  Course,
  CourseRegistration,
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
import { generateRegistrationConfirmationPdf } from '../services/pdfService';
import { getSystemConfig } from '../services/settingService';
import { AppError } from '../utils/errors';

const router = Router();
router.use(authenticate);

const submitRegSchema = z.object({
  semesterId: z.string().min(1),
  courseIds: z.array(z.string().min(1)).min(1, 'Select at least one course')
});

const approveRegSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  rejectionReason: z.string().trim().optional()
});

const dropCourseSchema = z.object({
  courseId: z.string().min(1)
});

router.get(
  '/eligible-courses',
  requirePermission(PERMISSIONS.REGISTRATION_SUBMIT),
  async (req, res, next) => {
    try {
      const student = await Student.findOne({ userId: req.user!.userId }).lean();
      if (!student) {
        throw new AppError(
          'No admitted student profile found for your account',
          404,
          'STUDENT_NOT_FOUND'
        );
      }

      const semesterId = req.query.semesterId
        ? String(req.query.semesterId)
        : String((await Semester.findOne({ isCurrent: true }).lean())?._id || '');

      if (!semesterId) {
        throw new AppError('No active semester configured', 404, 'SEMESTER_NOT_FOUND');
      }

      const semester = await Semester.findById(semesterId)
        .populate('academicYearId', 'label')
        .lean();
      if (!semester) throw new AppError('Semester not found', 404, 'NOT_FOUND');

      const [courses, enrollments, existingReg, feeSummary, config] = await Promise.all([
        Course.find({
          isActive: true,
          semesterNumber: semester.semesterNumber,
          $or: [{ programmeId: student.programmeId }, { departmentId: student.departmentId }]
        })
          .populate('prerequisiteIds', 'code title')
          .populate('lecturerId', 'firstName lastName')
          .sort({ studyYear: 1, code: 1 })
          .lean(),
        CourseRegistration.aggregate([
          { $match: { semesterId: semester._id, status: 'REGISTERED' } },
          { $group: { _id: '$courseId', count: { $sum: 1 } } }
        ]),
        SemesterRegistration.findOne({
          studentId: student._id,
          semesterId: semester._id
        }).lean(),
        getStudentSemesterFeeSummary(student._id, semester._id),
        getSystemConfig()
      ]);

      const countMap = new Map(enrollments.map((e) => [String(e._id), e.count]));
      const completedSet = new Set(student.completedCourseIds.map(String));

      const registeredCourses = existingReg
        ? await CourseRegistration.find({
            semesterRegistrationId: existingReg._id,
            status: 'REGISTERED'
          }).lean()
        : [];
      const registeredSet = new Set(registeredCourses.map((r) => String(r.courseId)));

      const enriched = courses.map((course) => {
        const prereqs = (course.prerequisiteIds || []) as unknown as Array<{
          _id: unknown;
          code: string;
          title: string;
        }>;
        const missingPrerequisites = prereqs.filter(
          (p) => !completedSet.has(String(p._id))
        );
        const enrolledCount = countMap.get(String(course._id)) || 0;
        const isFull = enrolledCount >= course.capacity;

        return {
          ...course,
          enrolledCount,
          isFull,
          prerequisitesMet: missingPrerequisites.length === 0,
          missingPrerequisites,
          isAlreadyRegistered: registeredSet.has(String(course._id))
        };
      });

      const now = new Date();
      const deadlinePassed = now > new Date(semester.registrationDeadline);

      res.json({
        success: true,
        data: {
          semester,
          existingRegistration: existingReg,
          feeSummary,
          rules: {
            registrationOpen: semester.registrationOpen,
            deadlinePassed,
            minCreditsPerSemester: config.minCreditsPerSemester,
            maxCreditsPerSemester: config.maxCreditsPerSemester
          },
          courses: enriched
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/', async (req, res, next) => {
  try {
    const canViewAll = req.user!.permissionCodes.includes(
      PERMISSIONS.REGISTRATION_VIEW_ALL
    );

    const filter: Record<string, unknown> = {};
    if (!canViewAll) {
      const student = await Student.findOne({ userId: req.user!.userId }).lean();
      if (!student) {
        res.json({ success: true, data: [] });
        return;
      }
      filter.studentId = student._id;
    } else {
      if (req.query.semesterId) filter.semesterId = req.query.semesterId;
      if (req.query.status) filter.status = String(req.query.status).toUpperCase();
    }

    const regs = await SemesterRegistration.find(filter)
      .populate({
        path: 'studentId',
        select: 'registrationNumber fullName email yearOfStudy programmeId facultyId',
        populate: [
          { path: 'programmeId', select: 'code name' },
          { path: 'facultyId', select: 'code name' }
        ]
      })
      .populate('academicYearId', 'label')
      .populate('semesterId', 'name semesterNumber registrationDeadline')
      .sort({ createdAt: -1 })
      .lean();

    const regIds = regs.map((r) => r._id);
    const courseRegs = await CourseRegistration.find({
      semesterRegistrationId: { $in: regIds },
      status: { $ne: 'DROPPED' }
    })
      .populate('courseId', 'code title creditUnits')
      .lean();

    const coursesByReg = new Map<string, typeof courseRegs>();
    for (const cr of courseRegs) {
      const key = String(cr.semesterRegistrationId);
      const list = coursesByReg.get(key) || [];
      list.push(cr);
      coursesByReg.set(key, list);
    }

    const enriched = regs.map((r) => ({
      ...r,
      courses: coursesByReg.get(String(r._id)) || []
    }));

    res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  requirePermission(PERMISSIONS.REGISTRATION_SUBMIT),
  validateBody(submitRegSchema),
  async (req, res, next) => {
    try {
      const { semesterId, courseIds } = req.body;
      const uniqueCourseIds = Array.from(new Set<string>(courseIds));
      if (uniqueCourseIds.length !== courseIds.length) {
        throw new AppError(
          'Duplicate courses selected in the same registration request',
          400,
          'DUPLICATE_COURSE_SELECTION'
        );
      }

      const result = await runInTransaction(async (session) => {
        const [student, semester, config] = await Promise.all([
          Student.findOne({ userId: req.user!.userId }).session(session),
          Semester.findById(semesterId).session(session),
          getSystemConfig()
        ]);

        if (!student) {
          throw new AppError('Admitted student profile not found', 404, 'STUDENT_NOT_FOUND');
        }
        if (student.academicStatus !== 'ACTIVE') {
          throw new AppError(
            `Registration blocked: student academic status is ${student.academicStatus}`,
            403,
            'STUDENT_NOT_ACTIVE'
          );
        }
        if (!semester) {
          throw new AppError('Semester not found', 404, 'SEMESTER_NOT_FOUND');
        }
        if (!semester.registrationOpen) {
          throw new AppError(
            'Registration is currently closed for the selected semester',
            400,
            'REGISTRATION_CLOSED'
          );
        }
        if (new Date() > new Date(semester.registrationDeadline)) {
          throw new AppError(
            'The registration deadline for this semester has passed',
            400,
            'DEADLINE_PASSED'
          );
        }

        const existingSemReg = await SemesterRegistration.findOne({
          studentId: student._id,
          semesterId: semester._id
        }).session(session);

        if (existingSemReg && existingSemReg.status === 'APPROVED') {
          throw new AppError(
            'You are already approved for this semester',
            409,
            'ALREADY_REGISTERED'
          );
        }

        const feeSummary = await getStudentSemesterFeeSummary(
          student._id,
          semester._id
        );
        if (!feeSummary.isCleared) {
          throw new AppError(
            `Fee clearance required: at least ${feeSummary.minRequiredClearancePercent}% of semester fees must be verified (currently ${feeSummary.clearancePercentage}%)`,
            402,
            'FEE_CLEARANCE_REQUIRED'
          );
        }

        const courses = await Course.find({
          _id: { $in: uniqueCourseIds },
          isActive: true
        })
          .populate('prerequisiteIds', 'code title')
          .session(session);

        if (courses.length !== uniqueCourseIds.length) {
          throw new AppError(
            'One or more selected courses are invalid or inactive',
            400,
            'INVALID_COURSES'
          );
        }

        const completedSet = new Set(student.completedCourseIds.map(String));
        let totalCredits = 0;

        for (const course of courses) {
          if (course.semesterNumber !== semester.semesterNumber) {
            throw new AppError(
              `Course ${course.code} is not offered in Semester ${semester.semesterNumber}`,
              400,
              'WRONG_SEMESTER_COURSE'
            );
          }

          // Prerequisite validation
          for (const prereq of course.prerequisiteIds as unknown as Array<{
            _id: unknown;
            code: string;
          }>) {
            if (!completedSet.has(String(prereq._id))) {
              throw new AppError(
                `Prerequisite ${prereq.code} is required before registering for ${course.code}`,
                400,
                'PREREQUISITE_NOT_MET'
              );
            }
          }

          // Duplicate active registration validation
          const duplicateCourse = await CourseRegistration.findOne({
            studentId: student._id,
            courseId: course._id,
            semesterId: semester._id,
            status: 'REGISTERED'
          }).session(session);
          if (duplicateCourse) {
            throw new AppError(
              `You are already registered for ${course.code} in this semester`,
              409,
              'DUPLICATE_COURSE'
            );
          }

          // Capacity check
          const enrolledCount = await CourseRegistration.countDocuments({
            courseId: course._id,
            semesterId: semester._id,
            status: 'REGISTERED'
          }).session(session);

          if (enrolledCount >= course.capacity) {
            throw new AppError(
              `Course ${course.code} has reached its maximum capacity (${course.capacity})`,
              400,
              'COURSE_FULL'
            );
          }

          totalCredits += course.creditUnits;
        }

        if (totalCredits < config.minCreditsPerSemester) {
          throw new AppError(
            `Minimum ${config.minCreditsPerSemester} credit units required (selected ${totalCredits})`,
            400,
            'MIN_CREDITS_NOT_MET'
          );
        }
        if (totalCredits > config.maxCreditsPerSemester) {
          throw new AppError(
            `Maximum ${config.maxCreditsPerSemester} credit units allowed per semester (selected ${totalCredits})`,
            400,
            'MAX_CREDITS_EXCEEDED'
          );
        }

        let semReg = existingSemReg;
        if (!semReg) {
          const [created] = await SemesterRegistration.create(
            [
              {
                studentId: student._id,
                academicYearId: semester.academicYearId,
                semesterId: semester._id,
                status: 'PENDING_APPROVAL',
                totalCredits,
                feeCleared: feeSummary.isCleared,
                submittedAt: new Date()
              }
            ],
            session ? { session } : {}
          );
          semReg = created;
        } else {
          semReg.status = 'PENDING_APPROVAL';
          semReg.totalCredits = totalCredits;
          semReg.feeCleared = feeSummary.isCleared;
          semReg.rejectionReason = undefined;
          semReg.submittedAt = new Date();
          await semReg.save({ session: session || undefined });
        }

        // Remove any old dropped/pending rows and upsert selected courses
        await CourseRegistration.deleteMany(
          { semesterRegistrationId: semReg._id },
          session ? { session } : {}
        );

        await CourseRegistration.insertMany(
          courses.map((c) => ({
            semesterRegistrationId: semReg!._id,
            studentId: student._id,
            courseId: c._id,
            academicYearId: semester.academicYearId,
            semesterId: semester._id,
            status: 'REGISTERED',
            registeredAt: new Date()
          })),
          session ? { session } : {}
        );

        await createNotification({
          recipientUserId: req.user!.userId,
          title: 'Semester Registration Submitted',
          message: `Your registration for ${semester.name} (${totalCredits} credit units) has been submitted for Registrar approval.`,
          type: 'REGISTRATION',
          link: '/registration',
          session
        });

        await recordAudit({
          action: 'SEMESTER_REGISTRATION_SUBMITTED',
          entityType: 'SemesterRegistration',
          entityId: String(semReg._id),
          description: `Student ${student.registrationNumber} submitted registration for ${semester.name} (${totalCredits} credits)`,
          metadata: { courseIds: uniqueCourseIds },
          req,
          session
        });

        return semReg;
      });

      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/drop-course',
  requirePermission(PERMISSIONS.REGISTRATION_SUBMIT),
  validateBody(dropCourseSchema),
  async (req, res, next) => {
    try {
      const semReg = await SemesterRegistration.findById(req.params.id);
      if (!semReg) throw new AppError('Registration not found', 404, 'NOT_FOUND');

      const student = await Student.findOne({ userId: req.user!.userId }).lean();
      if (!student || String(semReg.studentId) !== String(student._id)) {
        throw new AppError('Access denied', 403, 'FORBIDDEN');
      }

      const semester = await Semester.findById(semReg.semesterId).lean();
      const deadline = semester?.addDropDeadline || semester?.registrationDeadline;
      if (deadline && new Date() > new Date(deadline)) {
        throw new AppError('Add/drop deadline has passed', 400, 'DEADLINE_PASSED');
      }

      const cr = await CourseRegistration.findOne({
        semesterRegistrationId: semReg._id,
        courseId: req.body.courseId,
        status: 'REGISTERED'
      });
      if (!cr) throw new AppError('Course registration not found', 404, 'NOT_FOUND');

      cr.status = 'DROPPED';
      await cr.save();

      const remaining = await CourseRegistration.find({
        semesterRegistrationId: semReg._id,
        status: 'REGISTERED'
      })
        .populate('courseId', 'creditUnits')
        .lean();

      semReg.totalCredits = remaining.reduce(
        (sum, r) => sum + ((r.courseId as unknown as { creditUnits: number })?.creditUnits || 0),
        0
      );
      await semReg.save();

      await recordAudit({
        action: 'COURSE_DROPPED',
        entityType: 'SemesterRegistration',
        entityId: String(semReg._id),
        description: `Student ${student.registrationNumber} dropped course ${req.body.courseId}`,
        req
      });

      res.json({ success: true, data: semReg });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/approve',
  requirePermission(PERMISSIONS.REGISTRATION_APPROVE),
  validateBody(approveRegSchema),
  async (req, res, next) => {
    try {
      const { decision, rejectionReason } = req.body;
      if (decision === 'REJECTED' && !rejectionReason) {
        throw new AppError(
          'Rejection reason is required',
          400,
          'REJECTION_REASON_REQUIRED'
        );
      }

      const semReg = await SemesterRegistration.findById(req.params.id);
      if (!semReg) throw new AppError('Registration not found', 404, 'NOT_FOUND');

      const student = await Student.findById(semReg.studentId).lean();
      if (!student) throw new AppError('Student not found', 404, 'NOT_FOUND');

      if (decision === 'APPROVED') {
        const feeSummary = await getStudentSemesterFeeSummary(
          student._id,
          semReg.semesterId
        );
        if (!feeSummary.isCleared) {
          throw new AppError(
            `Cannot approve registration: student fee clearance is ${feeSummary.clearancePercentage}% (minimum ${feeSummary.minRequiredClearancePercent}% required)`,
            400,
            'FEE_NOT_CLEARED'
          );
        }

        semReg.status = 'APPROVED';
        semReg.feeCleared = true;
        semReg.approvedById = req.user!.userId as unknown as typeof semReg.approvedById;
        semReg.approvedAt = new Date();
        semReg.rejectionReason = undefined;
        if (!semReg.confirmationNumber) {
          semReg.confirmationNumber = await formatSequentialCode('CONFIRM', 'CONF');
        }
        await semReg.save();

        await createNotification({
          recipientUserId: student.userId,
          title: 'Semester Registration Approved',
          message: `Your semester registration has been approved (${semReg.confirmationNumber}). You can now download your official registration confirmation PDF.`,
          type: 'REGISTRATION',
          link: '/registration',
          createdById: req.user!.userId
        });

        await recordAudit({
          action: 'SEMESTER_REGISTRATION_APPROVED',
          entityType: 'SemesterRegistration',
          entityId: String(semReg._id),
          description: `Approved semester registration for ${student.registrationNumber} (${semReg.confirmationNumber})`,
          req
        });
      } else {
        semReg.status = 'REJECTED';
        semReg.rejectionReason = rejectionReason;
        semReg.approvedById = req.user!.userId as unknown as typeof semReg.approvedById;
        semReg.approvedAt = new Date();
        await semReg.save();

        await createNotification({
          recipientUserId: student.userId,
          title: 'Semester Registration Returned',
          message: `Your semester registration requires attention: ${rejectionReason}`,
          type: 'REGISTRATION',
          link: '/registration',
          createdById: req.user!.userId
        });

        await recordAudit({
          action: 'SEMESTER_REGISTRATION_REJECTED',
          entityType: 'SemesterRegistration',
          entityId: String(semReg._id),
          description: `Rejected semester registration for ${student.registrationNumber}: ${rejectionReason}`,
          req
        });
      }

      res.json({ success: true, data: semReg });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id/confirmation-pdf', async (req, res, next) => {
  try {
    const semReg = await SemesterRegistration.findById(req.params.id)
      .populate('academicYearId', 'label')
      .populate('semesterId', 'name')
      .lean();
    if (!semReg) throw new AppError('Registration not found', 404, 'NOT_FOUND');

    const student = await Student.findById(semReg.studentId)
      .populate('programmeId', 'code name')
      .populate('facultyId', 'name')
      .populate('departmentId', 'name')
      .lean();
    if (!student) throw new AppError('Student not found', 404, 'NOT_FOUND');

    const canViewAll = req.user!.permissionCodes.includes(
      PERMISSIONS.REGISTRATION_VIEW_ALL
    );
    if (!canViewAll && String(student.userId) !== req.user!.userId) {
      throw new AppError('Access denied', 403, 'FORBIDDEN');
    }

    const courseRegs = await CourseRegistration.find({
      semesterRegistrationId: semReg._id,
      status: 'REGISTERED'
    })
      .populate('courseId', 'code title creditUnits')
      .lean();

    const programme = student.programmeId as unknown as { code: string; name: string };
    const faculty = student.facultyId as unknown as { name: string };
    const department = student.departmentId as unknown as { name: string };
    const ay = semReg.academicYearId as unknown as { label: string };
    const sem = semReg.semesterId as unknown as { name: string };

    const pdfBuffer = await generateRegistrationConfirmationPdf({
      confirmationNumber: semReg.confirmationNumber || 'PENDING-APPROVAL',
      registrationNumber: student.registrationNumber,
      studentName: student.fullName,
      email: student.email,
      programmeName: programme.name,
      programmeCode: programme.code,
      facultyName: faculty.name,
      departmentName: department.name,
      yearOfStudy: student.yearOfStudy,
      academicYear: ay.label,
      semesterName: sem.name,
      status: semReg.status,
      feeCleared: semReg.feeCleared,
      submittedAt: semReg.submittedAt,
      approvedAt: semReg.approvedAt,
      courses: courseRegs
        .map((c) => c.courseId as unknown as { code: string; title: string; creditUnits: number })
        .filter(Boolean)
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Registration-${student.registrationNumber}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

export default router;
