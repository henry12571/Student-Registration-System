import { Router } from 'express';
import { PERMISSIONS, ROLES } from '../config/constants';
import {
  Application,
  AuditLog,
  Course,
  CourseRegistration,
  Payment,
  Programme,
  Semester,
  SemesterRegistration,
  Student,
  StudentDocument
} from '../models';
import { authenticate } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import {
  generateClassListWorkbook,
  generateOutstandingFeesWorkbook,
  generateRegistrationsWorkbook
} from '../services/excelService';
import { getStudentSemesterFeeSummary } from '../services/financeService';
import {
  generateClassListPdf,
  generateRegistrationReportPdf
} from '../services/pdfService';
import { AppError } from '../utils/errors';

const router = Router();
router.use(authenticate);

router.get('/dashboard', async (req, res, next) => {
  try {
    const role = req.user!.roleName;
    const currentSemester = await Semester.findOne({ isCurrent: true })
      .populate('academicYearId', 'label')
      .lean();

    if (role === ROLES.STUDENT) {
      const [student, applications, docs] = await Promise.all([
        Student.findOne({ userId: req.user!.userId })
          .populate('programmeId', 'code name level durationYears')
          .populate('facultyId', 'code name')
          .populate('departmentId', 'code name')
          .lean(),
        Application.find({ userId: req.user!.userId })
          .populate('programmeId', 'code name')
          .sort({ createdAt: -1 })
          .lean(),
        StudentDocument.find({ userId: req.user!.userId }).lean()
      ]);

      let feeSummary = null;
      let currentRegistration = null;
      let registrationHistory: unknown[] = [];

      if (student) {
        registrationHistory = await SemesterRegistration.find({
          studentId: student._id
        })
          .populate('academicYearId', 'label')
          .populate('semesterId', 'name semesterNumber')
          .sort({ createdAt: -1 })
          .lean();

        if (currentSemester) {
          feeSummary = await getStudentSemesterFeeSummary(
            student._id,
            currentSemester._id
          );
          currentRegistration = await SemesterRegistration.findOne({
            studentId: student._id,
            semesterId: currentSemester._id
          }).lean();
        }
      }

      res.json({
        success: true,
        data: {
          role,
          currentSemester,
          student,
          latestApplication: applications[0] || null,
          feeSummary,
          currentRegistration,
          registrationHistory,
          documentsSummary: {
            total: docs.length,
            approved: docs.filter((d) => d.status === 'APPROVED').length,
            pending: docs.filter((d) => d.status === 'PENDING').length,
            rejected: docs.filter((d) => d.status === 'REJECTED').length
          }
        }
      });
      return;
    }

    if (role === ROLES.LECTURER) {
      const assignedCourses = await Course.find({
        lecturerId: req.user!.userId,
        isActive: true
      })
        .populate('departmentId', 'code name')
        .lean();

      const courseIds = assignedCourses.map((c) => c._id);
      const enrolledCount = currentSemester
        ? await CourseRegistration.countDocuments({
            courseId: { $in: courseIds },
            semesterId: currentSemester._id,
            status: 'REGISTERED'
          })
        : 0;

      res.json({
        success: true,
        data: {
          role,
          currentSemester,
          stats: {
            assignedCourses: assignedCourses.length,
            totalEnrolledStudents: enrolledCount
          },
          assignedCourses
        }
      });
      return;
    }

    // ADMIN / REGISTRAR / FINANCE live analytics
    const [
      totalStudents,
      totalApplications,
      pendingApplications,
      approvedApplications,
      activeProgrammes,
      pendingPayments,
      verifiedPaymentsAgg,
      studentsByFaculty,
      studentsByProgramme,
      studentsByYear,
      semesterRegistrationsByStatus,
      recentActivities
    ] = await Promise.all([
      Student.countDocuments(),
      Application.countDocuments(),
      Application.countDocuments({
        status: { $in: ['SUBMITTED', 'UNDER_REVIEW'] }
      }),
      Application.countDocuments({ status: 'APPROVED' }),
      Programme.countDocuments({ isActive: true }),
      Payment.countDocuments({ status: 'PENDING' }),
      Payment.aggregate([
        { $match: { status: 'VERIFIED' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      Student.aggregate([
        {
          $lookup: {
            from: 'faculties',
            localField: 'facultyId',
            foreignField: '_id',
            as: 'faculty'
          }
        },
        { $unwind: '$faculty' },
        { $group: { _id: '$faculty.name', count: { $sum: 1 } } },
        { $project: { name: '$_id', count: 1, _id: 0 } },
        { $sort: { count: -1 } }
      ]),
      Student.aggregate([
        {
          $lookup: {
            from: 'programmes',
            localField: 'programmeId',
            foreignField: '_id',
            as: 'programme'
          }
        },
        { $unwind: '$programme' },
        { $group: { _id: '$programme.code', name: { $first: '$programme.name' }, count: { $sum: 1 } } },
        { $project: { code: '$_id', name: 1, count: 1, _id: 0 } },
        { $sort: { count: -1 } }
      ]),
      Student.aggregate([
        { $group: { _id: '$yearOfStudy', count: { $sum: 1 } } },
        { $project: { year: { $concat: ['Year ', { $toString: '$_id' }] }, count: 1, _id: 0 } },
        { $sort: { year: 1 } }
      ]),
      currentSemester
        ? SemesterRegistration.aggregate([
            { $match: { semesterId: currentSemester._id } },
            { $group: { _id: '$status', count: { $sum: 1 } } },
            { $project: { status: '$_id', count: 1, _id: 0 } }
          ])
        : [],
      AuditLog.find().sort({ createdAt: -1 }).limit(10).lean()
    ]);

    // Count students with outstanding fees & incomplete semester registration
    let studentsWithOutstandingFees = 0;
    let approvedSemesterRegs = 0;
    if (currentSemester) {
      const activeStudents = await Student.find({ academicStatus: 'ACTIVE' })
        .select('_id')
        .lean();
      for (const st of activeStudents) {
        const fee = await getStudentSemesterFeeSummary(st._id, currentSemester._id);
        if (fee.outstandingBalance > 0) studentsWithOutstandingFees += 1;
      }
      approvedSemesterRegs = await SemesterRegistration.countDocuments({
        semesterId: currentSemester._id,
        status: 'APPROVED'
      });
    }

    const incompleteRegistration = Math.max(0, totalStudents - approvedSemesterRegs);

    res.json({
      success: true,
      data: {
        role,
        currentSemester,
        stats: {
          totalStudents,
          totalApplications,
          pendingApplications,
          approvedApplications,
          activeProgrammes,
          pendingPayments,
          totalVerifiedRevenue: verifiedPaymentsAgg[0]?.total || 0,
          studentsWithOutstandingFees,
          incompleteRegistration,
          approvedSemesterRegistrations: approvedSemesterRegs
        },
        charts: {
          studentsByFaculty,
          studentsByProgramme,
          studentsByYear,
          semesterRegistrationsByStatus
        },
        recentActivities
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/registrations/pdf',
  requirePermission(PERMISSIONS.REPORTS_EXPORT),
  async (req, res, next) => {
    try {
      const currentSem = await Semester.findOne({ isCurrent: true }).lean();
      const students = await Student.find()
        .populate('programmeId', 'code name')
        .populate('facultyId', 'name')
        .sort({ registrationNumber: 1 })
        .lean();

      const semRegs = currentSem
        ? await SemesterRegistration.find({ semesterId: currentSem._id }).lean()
        : [];
      const regMap = new Map(semRegs.map((r) => [String(r.studentId), r]));

      const pdf = await generateRegistrationReportPdf({
        title: 'University Student Registration Report',
        generatedBy: `${req.user!.firstName} ${req.user!.lastName}`,
        summary: {
          'Total Registered Students': students.length,
          'Current Semester': currentSem?.name || 'N/A',
          'Approved Semester Registrations': semRegs.filter(
            (r) => r.status === 'APPROVED'
          ).length,
          'Pending Semester Registrations': semRegs.filter(
            (r) => r.status === 'PENDING_APPROVAL'
          ).length
        },
        rows: students.map((s) => ({
          registrationNumber: s.registrationNumber,
          fullName: s.fullName,
          programme: (s.programmeId as unknown as { name: string })?.name || '',
          faculty: (s.facultyId as unknown as { name: string })?.name || '',
          yearOfStudy: s.yearOfStudy,
          status: regMap.get(String(s._id))?.status || 'NOT_REGISTERED'
        }))
      });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="SSRMS-Registration-Report.pdf"'
      );
      res.send(pdf);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/registrations/excel',
  requirePermission(PERMISSIONS.REPORTS_EXPORT),
  async (_req, res, next) => {
    try {
      const currentSem = await Semester.findOne({ isCurrent: true }).lean();
      const students = await Student.find()
        .populate('programmeId', 'code name')
        .populate('facultyId', 'name')
        .populate('departmentId', 'name')
        .sort({ registrationNumber: 1 })
        .lean();

      const semRegs = currentSem
        ? await SemesterRegistration.find({ semesterId: currentSem._id }).lean()
        : [];
      const regMap = new Map(semRegs.map((r) => [String(r.studentId), r]));

      const xlsx = await generateRegistrationsWorkbook(
        students.map((s) => {
          const sr = regMap.get(String(s._id));
          return {
            registrationNumber: s.registrationNumber,
            fullName: s.fullName,
            email: s.email,
            gender: s.gender,
            faculty: (s.facultyId as unknown as { name: string })?.name || '',
            department: (s.departmentId as unknown as { name: string })?.name || '',
            programme: (s.programmeId as unknown as { name: string })?.name || '',
            yearOfStudy: s.yearOfStudy,
            academicStatus: s.academicStatus,
            semesterStatus: sr?.status || 'NOT_REGISTERED',
            totalCredits: sr?.totalCredits || 0
          };
        })
      );

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="SSRMS-Registration-Report.xlsx"'
      );
      res.send(xlsx);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/outstanding-fees/excel',
  requirePermission(PERMISSIONS.REPORTS_EXPORT, PERMISSIONS.FINANCE_VIEW_ALL),
  async (_req, res, next) => {
    try {
      const currentSem = await Semester.findOne({ isCurrent: true }).lean();
      const students = await Student.find({ academicStatus: 'ACTIVE' })
        .populate('programmeId', 'name')
        .sort({ registrationNumber: 1 })
        .lean();

      const rows = [];
      if (currentSem) {
        for (const s of students) {
          const fee = await getStudentSemesterFeeSummary(s._id, currentSem._id);
          if (fee.outstandingBalance > 0) {
            rows.push({
              registrationNumber: s.registrationNumber,
              fullName: s.fullName,
              programme: (s.programmeId as unknown as { name: string })?.name || '',
              totalBilled: fee.totalBilled,
              verifiedPaid: fee.verifiedPaid,
              pendingAmount: fee.pendingAmount,
              outstandingBalance: fee.outstandingBalance,
              currency: fee.currency
            });
          }
        }
      }

      const xlsx = await generateOutstandingFeesWorkbook(rows);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="SSRMS-Outstanding-Fees.xlsx"'
      );
      res.send(xlsx);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/classlist/:courseId/:format',
  requirePermission(
    PERMISSIONS.COURSES_VIEW_CLASSLIST,
    PERMISSIONS.REPORTS_EXPORT
  ),
  async (req, res, next) => {
    try {
      const { courseId, format } = req.params;
      if (format !== 'pdf' && format !== 'excel') {
        throw new AppError('Format must be pdf or excel', 400, 'INVALID_FORMAT');
      }

      const course = await Course.findById(courseId)
        .populate('lecturerId', 'firstName lastName')
        .lean();
      if (!course) throw new AppError('Course not found', 404, 'NOT_FOUND');

      if (
        req.user!.roleName === ROLES.LECTURER &&
        String((course.lecturerId as { _id?: unknown })?._id || course.lecturerId) !==
          req.user!.userId
      ) {
        throw new AppError(
          'You can only export class lists for your assigned courses',
          403,
          'FORBIDDEN'
        );
      }

      const semester = await Semester.findOne({ isCurrent: true })
        .populate('academicYearId', 'label')
        .lean();
      if (!semester) throw new AppError('No current semester', 404, 'NOT_FOUND');

      const approvedRegs = await SemesterRegistration.find({
        semesterId: semester._id,
        status: 'APPROVED'
      })
        .select('_id')
        .lean();

      const enrollments = await CourseRegistration.find({
        courseId: course._id,
        semesterId: semester._id,
        status: 'REGISTERED',
        semesterRegistrationId: { $in: approvedRegs.map((r) => r._id) }
      })
        .populate({
          path: 'studentId',
          select: 'registrationNumber fullName email yearOfStudy programmeId',
          populate: { path: 'programmeId', select: 'name' }
        })
        .lean();

      const students = enrollments
        .map((e) => {
          const st = e.studentId as unknown as {
            registrationNumber: string;
            fullName: string;
            email: string;
            yearOfStudy: number;
            programmeId?: { name: string };
          };
          if (!st) return null;
          return {
            registrationNumber: st.registrationNumber,
            fullName: st.fullName,
            email: st.email,
            programme: st.programmeId?.name || '',
            yearOfStudy: st.yearOfStudy,
            status: 'APPROVED'
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      if (format === 'pdf') {
        const lecturer = course.lecturerId as unknown as {
          firstName?: string;
          lastName?: string;
        } | null;
        const pdf = await generateClassListPdf({
          courseCode: course.code,
          courseTitle: course.title,
          creditUnits: course.creditUnits,
          academicYear: (semester.academicYearId as unknown as { label: string })?.label || '',
          semesterName: semester.name,
          lecturerName: lecturer
            ? `${lecturer.firstName} ${lecturer.lastName}`
            : 'Unassigned',
          students
        });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="ClassList-${course.code}.pdf"`
        );
        res.send(pdf);
      } else {
        const xlsx = await generateClassListWorkbook(course.code, students);
        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="ClassList-${course.code}.xlsx"`
        );
        res.send(xlsx);
      }
    } catch (err) {
      next(err);
    }
  }
);

export default router;
