import request from 'supertest';
import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { connectDB, disconnectDB } from '../src/config/db';
import { ROLES } from '../src/config/constants';
import {
  AcademicYear,
  Application,
  AuditLog,
  Counter,
  Course,
  CourseRegistration,
  Department,
  Faculty,
  FeeStructure,
  Notification,
  Payment,
  Programme,
  Role,
  Semester,
  SemesterRegistration,
  Student,
  StudentDocument,
  User
} from '../src/models';
import { runMigrations } from '../src/scripts/migrate';

const TEST_MONGO_URI =
  process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/ssrms_test_suite';

const app = createApp();

let adminToken = '';
let registrarToken = '';
let financeToken = '';
let lecturerToken = '';
let studentToken = '';

let facultyId = '';
let departmentId = '';
let programmeId = '';
let academicYearId = '';
let openSemesterId = '';
let closedSemesterId = '';
let prereqCourseId = '';
let advancedCourseId = '';
let cappedCourseId = '';
let applicationId = '';
let studentRecordId = '';

async function clearTestDatabase() {
  await Promise.all([
    User.deleteMany({}),
    Faculty.deleteMany({}),
    Department.deleteMany({}),
    Programme.deleteMany({}),
    Course.deleteMany({}),
    AcademicYear.deleteMany({}),
    Semester.deleteMany({}),
    Application.deleteMany({}),
    Student.deleteMany({}),
    SemesterRegistration.deleteMany({}),
    CourseRegistration.deleteMany({}),
    FeeStructure.deleteMany({}),
    Payment.deleteMany({}),
    StudentDocument.deleteMany({}),
    Notification.deleteMany({}),
    AuditLog.deleteMany({}),
    Counter.deleteMany({})
  ]);
}

describe('SSRMS API — Integration, Business Rules & Security Suite', () => {
  beforeAll(async () => {
    await connectDB(TEST_MONGO_URI);
    await clearTestDatabase();
    await runMigrations();

    const roles = await Role.find().lean();
    const roleMap = new Map(roles.map((r) => [r.name, r._id]));
    const passwordHash = await bcrypt.hash('TestPass@2026', 10);

    const [admin, registrar, finance, lecturer] = await User.create([
      {
        firstName: 'Test',
        lastName: 'Admin',
        email: 'admin@test.edu',
        passwordHash,
        roleId: roleMap.get(ROLES.ADMIN),
        roleName: ROLES.ADMIN
      },
      {
        firstName: 'Test',
        lastName: 'Registrar',
        email: 'registrar@test.edu',
        passwordHash,
        roleId: roleMap.get(ROLES.REGISTRAR),
        roleName: ROLES.REGISTRAR
      },
      {
        firstName: 'Test',
        lastName: 'Finance',
        email: 'finance@test.edu',
        passwordHash,
        roleId: roleMap.get(ROLES.FINANCE),
        roleName: ROLES.FINANCE
      },
      {
        firstName: 'Test',
        lastName: 'Lecturer',
        email: 'lecturer@test.edu',
        passwordHash,
        roleId: roleMap.get(ROLES.LECTURER),
        roleName: ROLES.LECTURER
      }
    ]);

    const login = async (email: string) => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: 'TestPass@2026' });
      return res.body.data.token as string;
    };

    adminToken = await login(admin.email);
    registrarToken = await login(registrar.email);
    financeToken = await login(finance.email);
    lecturerToken = await login(lecturer.email);

    // Create Academic Hierarchy
    const faculty = await Faculty.create({
      code: 'FSCI',
      name: 'Faculty of Science'
    });
    facultyId = String(faculty._id);

    const dept = await Department.create({
      code: 'DCS',
      name: 'Computer Science',
      facultyId: faculty._id
    });
    departmentId = String(dept._id);

    const prog = await Programme.create({
      code: 'BSCS',
      name: 'B.Sc. Computer Science',
      level: 'UNDERGRADUATE',
      durationYears: 4,
      facultyId: faculty._id,
      departmentId: dept._id,
      requiredCreditUnits: 120
    });
    programmeId = String(prog._id);

    const ay = await AcademicYear.create({
      label: '2026/2027',
      startDate: new Date('2026-09-01'),
      endDate: new Date('2027-06-30'),
      isCurrent: true
    });
    academicYearId = String(ay._id);

    const openSem = await Semester.create({
      academicYearId: ay._id,
      name: 'Semester 1',
      semesterNumber: 1,
      startDate: new Date('2026-09-01'),
      endDate: new Date('2027-02-28'),
      registrationDeadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      isCurrent: true,
      registrationOpen: true
    });
    openSemesterId = String(openSem._id);

    const closedSem = await Semester.create({
      academicYearId: ay._id,
      name: 'Semester 2 (Expired)',
      semesterNumber: 2,
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-05-01'),
      registrationDeadline: new Date('2026-01-15'),
      isCurrent: false,
      registrationOpen: true
    });
    closedSemesterId = String(closedSem._id);

    const c1 = await Course.create({
      code: 'CSC101',
      title: 'Intro to Programming',
      creditUnits: 4,
      departmentId: dept._id,
      programmeId: prog._id,
      studyYear: 1,
      semesterNumber: 1,
      capacity: 30,
      lecturerId: lecturer._id
    });
    prereqCourseId = String(c1._id);

    const c2 = await Course.create({
      code: 'CSC201',
      title: 'Algorithms',
      creditUnits: 4,
      departmentId: dept._id,
      programmeId: prog._id,
      studyYear: 2,
      semesterNumber: 1,
      capacity: 30,
      lecturerId: lecturer._id,
      prerequisiteIds: [c1._id]
    });
    advancedCourseId = String(c2._id);

    const c3 = await Course.create({
      code: 'CSC199',
      title: 'Seminar (Capacity 1)',
      creditUnits: 3,
      departmentId: dept._id,
      programmeId: prog._id,
      studyYear: 1,
      semesterNumber: 1,
      capacity: 1,
      lecturerId: lecturer._id
    });
    cappedCourseId = String(c3._id);

    await FeeStructure.create({
      programmeId: prog._id,
      academicYearId: ay._id,
      semesterNumber: 1,
      tuitionFee: 1000,
      registrationFee: 100,
      technologyFee: 0,
      libraryFee: 0,
      examFee: 0,
      otherFees: 0,
      totalAmount: 1100,
      currency: 'USD'
    });
  });

  afterAll(async () => {
    await clearTestDatabase();
    await disconnectDB();
  });

  it('registers a student account and prevents duplicate email & weak passwords', async () => {
    const weak = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@test.edu',
      password: 'weak'
    });
    expect(weak.status).toBe(400);

    const ok = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@test.edu',
      password: 'StrongPass@123'
    });
    expect(ok.status).toBe(201);
    expect(ok.body.data.user.roleName).toBe('STUDENT');
    studentToken = ok.body.data.token;

    const dup = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@test.edu',
      password: 'StrongPass@123'
    });
    expect(dup.status).toBe(409);
  });

  it('enforces RBAC: student cannot access admin, registrar, or finance verification endpoints', async () => {
    const adminUsers = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(adminUsers.status).toBe(403);

    const unauth = await request(app).get('/api/v1/students');
    expect(unauth.status).toBe(401);
  });

  it('completes admission workflow, prevents duplicates, and generates unique registration number', async () => {
    const payload = {
      programmeId,
      intakeAcademicYearId: academicYearId,
      studyMode: 'FULL_TIME',
      personalInfo: {
        firstName: 'Jane',
        lastName: 'Doe',
        gender: 'FEMALE',
        dateOfBirth: '2005-05-15',
        nationality: 'Kenyan',
        nationalIdNumber: 'NID-990011'
      },
      contactInfo: {
        email: 'jane@test.edu',
        phone: '+1-555-8080',
        physicalAddress: '10 Campus Road',
        city: 'Nairobi',
        country: 'Kenya'
      },
      emergencyContact: {
        fullName: 'John Doe',
        relationship: 'Father',
        phone: '+1-555-8081'
      },
      academicHistory: [
        {
          institutionName: 'Highland Academy',
          qualification: 'High School',
          yearCompleted: 2024,
          gradeOrGpa: 'A'
        }
      ]
    };

    const draft = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${studentToken}`)
      .send(payload);
    expect(draft.status).toBe(201);
    applicationId = draft.body.data._id;

    // Duplicate application blocked
    const dup = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${studentToken}`)
      .send(payload);
    expect(dup.status).toBe(409);

    const submitted = await request(app)
      .post(`/api/v1/applications/${applicationId}/submit`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(submitted.status).toBe(200);
    expect(submitted.body.data.status).toBe('SUBMITTED');

    // Student cannot approve their own application
    const studentApprove = await request(app)
      .post(`/api/v1/applications/${applicationId}/review`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ decision: 'APPROVED' });
    expect(studentApprove.status).toBe(403);

    // Registrar approves -> auto-generates unique registration number
    const approved = await request(app)
      .post(`/api/v1/applications/${applicationId}/review`)
      .set('Authorization', `Bearer ${registrarToken}`)
      .send({ decision: 'APPROVED', reviewNotes: 'All credentials verified' });

    expect(approved.status).toBe(200);
    expect(approved.body.data.application.status).toBe('APPROVED');
    expect(approved.body.data.student.registrationNumber).toMatch(/^REG-\d{4}-\d{4}$/);
    studentRecordId = approved.body.data.student._id;
  });

  it('blocks semester registration without fee clearance and requires Finance verification for payments', async () => {
    const blocked = await request(app)
      .post('/api/v1/registrations')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ semesterId: openSemesterId, courseIds: [prereqCourseId] });
    expect(blocked.status).toBe(402);

    // Student records a payment -> MUST remain PENDING until Finance verifies
    const payRes = await request(app)
      .post('/api/v1/finance/payments')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        semesterId: openSemesterId,
        amount: 600,
        currency: 'USD',
        paymentMethod: 'BANK_DEPOSIT',
        referenceNumber: 'TEST-BANK-001'
      });
    expect(payRes.status).toBe(201);
    expect(payRes.body.data.status).toBe('PENDING');
    const paymentId = payRes.body.data._id;

    // Student cannot verify their own payment
    const studentVerify = await request(app)
      .post(`/api/v1/finance/payments/${paymentId}/verify`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentVerify.status).toBe(403);

    // Still blocked until Finance verifies
    const stillBlocked = await request(app)
      .post('/api/v1/registrations')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ semesterId: openSemesterId, courseIds: [prereqCourseId] });
    expect(stillBlocked.status).toBe(402);

    // Finance verifies payment (600 / 1100 = 54.5% >= 50% threshold)
    const verifyRes = await request(app)
      .post(`/api/v1/finance/payments/${paymentId}/verify`)
      .set('Authorization', `Bearer ${financeToken}`);
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.payment.status).toBe('VERIFIED');
    expect(verifyRes.body.data.feeSummary.isCleared).toBe(true);
  });

  it('enforces prerequisites, deadlines, duplicate prevention, capacity, and PDF confirmation', async () => {
    // 1. Expired deadline blocked
    const deadlineRes = await request(app)
      .post('/api/v1/registrations')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ semesterId: closedSemesterId, courseIds: [prereqCourseId] });
    expect(deadlineRes.status).toBe(400);

    // 2. Missing prerequisite blocked (CSC201 requires CSC101)
    const prereqRes = await request(app)
      .post('/api/v1/registrations')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ semesterId: openSemesterId, courseIds: [advancedCourseId] });
    expect(prereqRes.status).toBe(400);
    expect(prereqRes.body.error.code).toBe('PREREQUISITE_NOT_MET');

    // 3. Duplicate course selection blocked
    const dupRes = await request(app)
      .post('/api/v1/registrations')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        semesterId: openSemesterId,
        courseIds: [prereqCourseId, prereqCourseId]
      });
    expect(dupRes.status).toBe(400);

    // 4. Valid registration succeeds (CSC101 + CSC199 capacity=1)
    const okRes = await request(app)
      .post('/api/v1/registrations')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        semesterId: openSemesterId,
        courseIds: [prereqCourseId, cappedCourseId]
      });
    expect(okRes.status).toBe(201);
    const regId = okRes.body.data._id;

    // 5. Registrar approves registration -> assigns confirmation number
    const approveRes = await request(app)
      .post(`/api/v1/registrations/${regId}/approve`)
      .set('Authorization', `Bearer ${registrarToken}`)
      .send({ decision: 'APPROVED' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('APPROVED');
    expect(approveRes.body.data.confirmationNumber).toMatch(/^CONF-\d{4}-\d{4}$/);

    // 6. Student downloads PDF registration confirmation
    const pdfRes = await request(app)
      .get(`/api/v1/registrations/${regId}/confirmation-pdf`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.body.subarray(0, 4).toString('ascii')).toBe('%PDF');

    // 7. Lecturer can view approved class list for assigned course
    const classRes = await request(app)
      .get(`/api/v1/academic/lecturer/courses/${prereqCourseId}/classlist`)
      .set('Authorization', `Bearer ${lecturerToken}`);
    expect(classRes.status).toBe(200);
    expect(classRes.body.data.students.length).toBe(1);
    expect(classRes.body.data.students[0]._id).toBe(studentRecordId);
  });

  it('rejects spoofed file upload magic bytes and serves live dashboard & Excel reports', async () => {
    const spoofedUpload = await request(app)
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${studentToken}`)
      .field('documentType', 'NATIONAL_ID')
      .attach('file', Buffer.from('NOT_A_REAL_PDF_SCRIPT'), {
        filename: 'malicious.pdf',
        contentType: 'application/pdf'
      });
    expect(spoofedUpload.status).toBe(400);
    expect(spoofedUpload.body.error.code).toBe('INVALID_FILE_SIGNATURE');

    const dash = await request(app)
      .get('/api/v1/reports/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.stats.totalStudents).toBe(1);
    expect(dash.body.data.stats.approvedSemesterRegistrations).toBe(1);

    const xlsx = await request(app)
      .get('/api/v1/reports/registrations/excel')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(xlsx.status).toBe(200);
    expect(xlsx.headers['content-type']).toContain('spreadsheetml');
  });

  it('enforces course capacity across students, student privacy isolation, password reset, and backups', async () => {
    // Register & admit a second student
    const reg2 = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Mark',
      lastName: 'Smith',
      email: 'mark@test.edu',
      password: 'StrongPass@123'
    });
    expect(reg2.status).toBe(201);
    const student2Token = reg2.body.data.token as string;

    const app2 = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({
        programmeId,
        intakeAcademicYearId: academicYearId,
        studyMode: 'FULL_TIME',
        personalInfo: {
          firstName: 'Mark',
          lastName: 'Smith',
          gender: 'MALE',
          dateOfBirth: '2005-03-10',
          nationality: 'Kenyan',
          nationalIdNumber: 'NID-778899'
        },
        contactInfo: {
          email: 'mark@test.edu',
          phone: '+1-555-8090',
          physicalAddress: '20 Campus Road',
          city: 'Nairobi',
          country: 'Kenya'
        },
        emergencyContact: {
          fullName: 'Sarah Smith',
          relationship: 'Mother',
          phone: '+1-555-8091'
        },
        academicHistory: [
          {
            institutionName: 'Metro High',
            qualification: 'High School',
            yearCompleted: 2024,
            gradeOrGpa: 'A-'
          }
        ]
      });
    const app2Id = app2.body.data._id;
    await request(app)
      .post(`/api/v1/applications/${app2Id}/submit`)
      .set('Authorization', `Bearer ${student2Token}`);
    await request(app)
      .post(`/api/v1/applications/${app2Id}/review`)
      .set('Authorization', `Bearer ${registrarToken}`)
      .send({ decision: 'APPROVED' });

    // Privacy check: student2 cannot read student1's private profile
    const privacyRes = await request(app)
      .get(`/api/v1/students/${studentRecordId}`)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(privacyRes.status).toBe(403);

    // Pay & verify for student2
    const p2 = await request(app)
      .post('/api/v1/finance/payments')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({
        semesterId: openSemesterId,
        amount: 700,
        currency: 'USD',
        paymentMethod: 'MOBILE_MONEY',
        referenceNumber: 'TEST-MM-002'
      });
    await request(app)
      .post(`/api/v1/finance/payments/${p2.body.data._id}/verify`)
      .set('Authorization', `Bearer ${financeToken}`);

    // Capacity check: CSC199 capacity=1 was already filled by student1
    const fullRes = await request(app)
      .post('/api/v1/registrations')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({
        semesterId: openSemesterId,
        courseIds: [cappedCourseId]
      });
    expect(fullRes.status).toBe(400);
    expect(fullRes.body.error.code).toBe('COURSE_FULL');

    // Password reset flow
    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'mark@test.edu' });
    expect(forgotRes.status).toBe(200);
    const resetToken = forgotRes.body.devResetToken as string;
    expect(resetToken).toBeTruthy();

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'NewStrong@2026' });
    expect(resetRes.status).toBe(200);

    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'mark@test.edu', password: 'NewStrong@2026' });
    expect(newLogin.status).toBe(200);

    // Admin database backup creation & listing
    const backupCreate = await request(app)
      .post('/api/v1/admin/backups')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(backupCreate.status).toBe(201);
    expect(backupCreate.body.data.filename).toMatch(/^ssrms-backup-.*\.json$/);

    const backupList = await request(app)
      .get('/api/v1/admin/backups')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(backupList.status).toBe(200);
    expect(backupList.body.data.length).toBeGreaterThan(0);
  });
});
