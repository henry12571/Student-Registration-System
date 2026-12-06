import bcrypt from 'bcryptjs';
import { ROLES } from '../config/constants';
import { connectDB, disconnectDB } from '../config/db';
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
  User
} from '../models';
import { runMigrations } from './migrate';

async function seed() {
  await connectDB();
  await runMigrations();

  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && process.argv.includes('--force') === false) {
    console.log('Database already contains users. Pass --force to reset and re-seed.');
    await disconnectDB();
    return;
  }

  if (process.argv.includes('--force')) {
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
      Notification.deleteMany({}),
      AuditLog.deleteMany({}),
      Counter.deleteMany({})
    ]);
  }

  const roles = await Role.find().lean();
  const roleMap = new Map(roles.map((r) => [r.name, r._id]));
  const passwordHash = await bcrypt.hash('Demo@2026!', 12);

  // 1. Faculties / Schools (Bugema University)
  const [fSci, fBus, fEng] = await Faculty.create([
    {
      code: 'SCI',
      name: 'School of Computing & Informatics',
      deanName: 'Dr. Samuel Kigozi',
      description: 'Software Engineering, Information Technology, and Computer Science'
    },
    {
      code: 'SOB',
      name: 'School of Business',
      deanName: 'Dr. Grace Namukasa',
      description: 'Accounting, Finance, and Business Administration'
    },
    {
      code: 'SHS',
      name: 'School of Health & Allied Sciences',
      deanName: 'Prof. Moses Ssekitoleko',
      description: 'Nursing Science, Public Health, and Laboratory Sciences'
    }
  ]);

  // 2. Departments
  const [dCs, dIt, dAcc, dCiv] = await Department.create([
    {
      code: 'DSE',
      name: 'Department of Software Engineering & Computing',
      facultyId: fSci._id,
      headName: 'Dr. Grace Lin'
    },
    {
      code: 'DIT',
      name: 'Department of Information Technology',
      facultyId: fSci._id,
      headName: 'Dr. David Mensah'
    },
    {
      code: 'DAF',
      name: 'Department of Accounting & Finance',
      facultyId: fBus._id,
      headName: 'Dr. Claire Dubois'
    },
    {
      code: 'DNS',
      name: 'Department of Nursing & Public Health',
      facultyId: fEng._id,
      headName: 'Dr. Sarah Nabwire'
    }
  ]);

  // 3. Users (Staff + Lecturers + Students)
  const [adminUser, registrarUser, financeUser, lecturer1, lecturer2] =
    await User.create([
      {
        firstName: 'System',
        lastName: 'Administrator',
        email: 'admin@ssrms.edu',
        passwordHash,
        roleId: roleMap.get(ROLES.ADMIN),
        roleName: ROLES.ADMIN,
        phone: '+1-555-0100'
      },
      {
        firstName: 'Hannah',
        lastName: 'Registrar',
        email: 'registrar@ssrms.edu',
        passwordHash,
        roleId: roleMap.get(ROLES.REGISTRAR),
        roleName: ROLES.REGISTRAR,
        phone: '+1-555-0101'
      },
      {
        firstName: 'Victor',
        lastName: 'Bursar',
        email: 'finance@ssrms.edu',
        passwordHash,
        roleId: roleMap.get(ROLES.FINANCE),
        roleName: ROLES.FINANCE,
        phone: '+1-555-0102'
      },
      {
        firstName: 'Grace',
        lastName: 'Lin',
        email: 'lecturer@ssrms.edu',
        passwordHash,
        roleId: roleMap.get(ROLES.LECTURER),
        roleName: ROLES.LECTURER,
        departmentId: dCs._id,
        phone: '+1-555-0103'
      },
      {
        firstName: 'Claire',
        lastName: 'Dubois',
        email: 'lecturer2@ssrms.edu',
        passwordHash,
        roleId: roleMap.get(ROLES.LECTURER),
        roleName: ROLES.LECTURER,
        departmentId: dAcc._id,
        phone: '+1-555-0104'
      }
    ]);

  // 4. Programmes (Bugema University)
  const [progBscCs, progBscIt, progBba, progBEng] = await Programme.create([
    {
      code: 'BSSE',
      name: 'B.Sc. in Software Engineering',
      level: 'UNDERGRADUATE',
      durationYears: 4,
      facultyId: fSci._id,
      departmentId: dCs._id,
      requiredCreditUnits: 120,
      minimumEntryRequirements: 'UACE with 2 Principal Passes including Mathematics'
    },
    {
      code: 'BIT',
      name: 'B.Sc. in Information Technology',
      level: 'UNDERGRADUATE',
      durationYears: 3,
      facultyId: fSci._id,
      departmentId: dIt._id,
      requiredCreditUnits: 96,
      minimumEntryRequirements: 'UACE with 2 Principal Passes'
    },
    {
      code: 'BBA',
      name: 'Bachelor of Business Administration',
      level: 'UNDERGRADUATE',
      durationYears: 3,
      facultyId: fBus._id,
      departmentId: dAcc._id,
      requiredCreditUnits: 96,
      minimumEntryRequirements: 'UACE with 2 Principal Passes including Economics/Commerce'
    },
    {
      code: 'BNS',
      name: 'Bachelor of Nursing Science',
      level: 'UNDERGRADUATE',
      durationYears: 4,
      facultyId: fEng._id,
      departmentId: dCiv._id,
      requiredCreditUnits: 132,
      minimumEntryRequirements: 'UACE with Principal Passes in Biology & Chemistry'
    }
  ]);

  // 5. Courses (including prerequisite chains!)
  const cs101 = await Course.create({
    code: 'CSC101',
    title: 'Introduction to Programming',
    creditUnits: 4,
    description: 'Foundations of problem solving and structured programming.',
    departmentId: dCs._id,
    programmeId: progBscCs._id,
    studyYear: 1,
    semesterNumber: 1,
    capacity: 60,
    lecturerId: lecturer1._id
  });

  const cs102 = await Course.create({
    code: 'CSC102',
    title: 'Discrete Mathematics for Computing',
    creditUnits: 3,
    description: 'Logic, sets, relations, combinatorics, and graph theory.',
    departmentId: dCs._id,
    programmeId: progBscCs._id,
    studyYear: 1,
    semesterNumber: 1,
    capacity: 60,
    lecturerId: lecturer1._id
  });

  const cs201 = await Course.create({
    code: 'CSC201',
    title: 'Data Structures & Algorithms',
    creditUnits: 4,
    description: 'Trees, graphs, hashing, sorting, and algorithm analysis.',
    departmentId: dCs._id,
    programmeId: progBscCs._id,
    studyYear: 2,
    semesterNumber: 1,
    capacity: 50,
    lecturerId: lecturer1._id,
    prerequisiteIds: [cs101._id]
  });

  const cs202 = await Course.create({
    code: 'CSC202',
    title: 'Database Management Systems',
    creditUnits: 4,
    description: 'Relational & NoSQL modeling, indexing, transactions, and security.',
    departmentId: dCs._id,
    programmeId: progBscCs._id,
    studyYear: 2,
    semesterNumber: 1,
    capacity: 50,
    lecturerId: lecturer1._id,
    prerequisiteIds: [cs101._id]
  });

  const it101 = await Course.create({
    code: 'ITS101',
    title: 'Enterprise Information Systems',
    creditUnits: 3,
    description: 'Digital workflows, ERP systems, and IT governance.',
    departmentId: dIt._id,
    programmeId: progBscIt._id,
    studyYear: 1,
    semesterNumber: 1,
    capacity: 50,
    lecturerId: lecturer1._id
  });

  const acc101 = await Course.create({
    code: 'ACC101',
    title: 'Financial Accounting Principles',
    creditUnits: 4,
    description: 'Double-entry accounting, financial statements, and auditing basics.',
    departmentId: dAcc._id,
    programmeId: progBba._id,
    studyYear: 1,
    semesterNumber: 1,
    capacity: 70,
    lecturerId: lecturer2._id
  });

  const acc201 = await Course.create({
    code: 'ACC201',
    title: 'Corporate Finance',
    creditUnits: 4,
    description: 'Capital budgeting, valuation, and risk management.',
    departmentId: dAcc._id,
    programmeId: progBba._id,
    studyYear: 2,
    semesterNumber: 1,
    capacity: 50,
    lecturerId: lecturer2._id,
    prerequisiteIds: [acc101._id]
  });

  await Course.create({
    code: 'CIV101',
    title: 'Engineering Mechanics & Statics',
    creditUnits: 4,
    description: 'Force systems, equilibrium, trusses, and structural analysis.',
    departmentId: dCiv._id,
    programmeId: progBEng._id,
    studyYear: 1,
    semesterNumber: 1,
    capacity: 45
  });

  // 6. Academic Years & Semesters
  const [ayPrev, ayCurr] = await AcademicYear.create([
    {
      label: '2025/2026',
      startDate: new Date('2025-09-01'),
      endDate: new Date('2026-06-30'),
      isCurrent: false
    },
    {
      label: '2026/2027',
      startDate: new Date('2026-09-01'),
      endDate: new Date('2027-06-30'),
      isCurrent: true
    }
  ]);

  const [semPrev1, semCurr1, semCurr2] = await Semester.create([
    {
      academicYearId: ayPrev._id,
      name: 'Semester 1 (2025/2026)',
      semesterNumber: 1,
      startDate: new Date('2025-09-01'),
      endDate: new Date('2026-01-15'),
      registrationDeadline: new Date('2025-09-30'),
      isCurrent: false,
      registrationOpen: false
    },
    {
      academicYearId: ayCurr._id,
      name: 'Semester 1 (2026/2027)',
      semesterNumber: 1,
      startDate: new Date('2026-09-01'),
      endDate: new Date('2027-01-20'),
      registrationDeadline: new Date('2027-01-15'),
      addDropDeadline: new Date('2027-01-10'),
      isCurrent: true,
      registrationOpen: true
    },
    {
      academicYearId: ayCurr._id,
      name: 'Semester 2 (2026/2027)',
      semesterNumber: 2,
      startDate: new Date('2027-02-01'),
      endDate: new Date('2027-06-25'),
      registrationDeadline: new Date('2027-02-28'),
      isCurrent: false,
      registrationOpen: false
    }
  ]);

  // 7. Fee Structures for 2026/2027 Semester 1 (UGX)
  await FeeStructure.create([
    {
      programmeId: progBscCs._id,
      academicYearId: ayCurr._id,
      semesterNumber: 1,
      tuitionFee: 1650000,
      registrationFee: 100000,
      technologyFee: 120000,
      libraryFee: 50000,
      examFee: 80000,
      otherFees: 0,
      totalAmount: 2000000,
      currency: 'UGX',
      description: 'B.Sc. Software Engineering Semester 1 Fees'
    },
    {
      programmeId: progBscIt._id,
      academicYearId: ayCurr._id,
      semesterNumber: 1,
      tuitionFee: 1450000,
      registrationFee: 100000,
      technologyFee: 100000,
      libraryFee: 50000,
      examFee: 80000,
      otherFees: 0,
      totalAmount: 1780000,
      currency: 'UGX'
    },
    {
      programmeId: progBba._id,
      academicYearId: ayCurr._id,
      semesterNumber: 1,
      tuitionFee: 1300000,
      registrationFee: 100000,
      technologyFee: 60000,
      libraryFee: 50000,
      examFee: 80000,
      otherFees: 0,
      totalAmount: 1590000,
      currency: 'UGX'
    },
    {
      programmeId: progBEng._id,
      academicYearId: ayCurr._id,
      semesterNumber: 1,
      tuitionFee: 1950000,
      registrationFee: 100000,
      technologyFee: 150000,
      libraryFee: 50000,
      examFee: 100000,
      otherFees: 0,
      totalAmount: 2350000,
      currency: 'UGX'
    }
  ]);

  // 8. Demo Students & Applicants
  const [studentUser1, studentUser2, studentUser3, applicantUser] = await User.create([
    {
      firstName: 'Amara',
      lastName: 'Osei',
      email: 'student@ssrms.edu',
      passwordHash,
      roleId: roleMap.get(ROLES.STUDENT),
      roleName: ROLES.STUDENT,
      phone: '+1-555-0201'
    },
    {
      firstName: 'Liam',
      lastName: 'Kowalski',
      email: 'liam.k@ssrms.edu',
      passwordHash,
      roleId: roleMap.get(ROLES.STUDENT),
      roleName: ROLES.STUDENT,
      phone: '+1-555-0202'
    },
    {
      firstName: 'Nadia',
      lastName: 'Patel',
      email: 'nadia.p@ssrms.edu',
      passwordHash,
      roleId: roleMap.get(ROLES.STUDENT),
      roleName: ROLES.STUDENT,
      phone: '+1-555-0203'
    },
    {
      firstName: 'Daniel',
      lastName: 'Moyo',
      email: 'applicant@ssrms.edu',
      passwordHash,
      roleId: roleMap.get(ROLES.STUDENT),
      roleName: ROLES.STUDENT,
      phone: '+1-555-0204'
    }
  ]);

  const [app1, app2, app3] = await Application.create([
    {
      applicationNumber: 'APP-2026-0001',
      userId: studentUser1._id,
      programmeId: progBscCs._id,
      intakeAcademicYearId: ayCurr._id,
      studyMode: 'FULL_TIME',
      personalInfo: {
        firstName: 'Amara',
        lastName: 'Osei',
        gender: 'FEMALE',
        dateOfBirth: new Date('2005-04-12'),
        nationality: 'Ghanaian',
        nationalIdNumber: 'NID-GH-88412'
      },
      contactInfo: {
        email: studentUser1.email,
        phone: '+1-555-0201',
        physicalAddress: '44 Maple Drive',
        city: 'Accra',
        country: 'Ghana'
      },
      emergencyContact: {
        fullName: 'Kwame Osei',
        relationship: 'Father',
        phone: '+1-555-9901'
      },
      academicHistory: [
        {
          institutionName: 'Wesley Girls High School',
          qualification: 'WASSCE Certificate',
          yearCompleted: 2024,
          gradeOrGpa: '6 A1s'
        }
      ],
      status: 'APPROVED',
      submittedAt: new Date('2026-08-01'),
      reviewedById: registrarUser._id,
      reviewedAt: new Date('2026-08-05'),
      generatedRegistrationNumber: 'REG-2026-0001'
    },
    {
      applicationNumber: 'APP-2026-0002',
      userId: studentUser2._id,
      programmeId: progBba._id,
      intakeAcademicYearId: ayCurr._id,
      studyMode: 'FULL_TIME',
      personalInfo: {
        firstName: 'Liam',
        lastName: 'Kowalski',
        gender: 'MALE',
        dateOfBirth: new Date('2004-09-21'),
        nationality: 'Polish',
        nationalIdNumber: 'NID-PL-44109'
      },
      contactInfo: {
        email: studentUser2.email,
        phone: '+1-555-0202',
        physicalAddress: '12 Riverfront Ave',
        city: 'Warsaw',
        country: 'Poland'
      },
      emergencyContact: {
        fullName: 'Anna Kowalski',
        relationship: 'Mother',
        phone: '+1-555-9902'
      },
      academicHistory: [
        {
          institutionName: 'Warsaw Lyceum',
          qualification: 'Matura Diploma',
          yearCompleted: 2024,
          gradeOrGpa: '91%'
        }
      ],
      status: 'APPROVED',
      submittedAt: new Date('2026-08-03'),
      reviewedById: registrarUser._id,
      reviewedAt: new Date('2026-08-07'),
      generatedRegistrationNumber: 'REG-2026-0002'
    },
    {
      applicationNumber: 'APP-2026-0003',
      userId: studentUser3._id,
      programmeId: progBscIt._id,
      intakeAcademicYearId: ayCurr._id,
      studyMode: 'FULL_TIME',
      personalInfo: {
        firstName: 'Nadia',
        lastName: 'Patel',
        gender: 'FEMALE',
        dateOfBirth: new Date('2005-11-02'),
        nationality: 'Kenyan',
        nationalIdNumber: 'NID-KE-77215'
      },
      contactInfo: {
        email: studentUser3.email,
        phone: '+1-555-0203',
        physicalAddress: '88 Valley Road',
        city: 'Nairobi',
        country: 'Kenya'
      },
      emergencyContact: {
        fullName: 'Raj Patel',
        relationship: 'Father',
        phone: '+1-555-9903'
      },
      academicHistory: [
        {
          institutionName: 'Aga Khan Academy',
          qualification: 'IB Diploma',
          yearCompleted: 2025,
          gradeOrGpa: '38/45'
        }
      ],
      status: 'APPROVED',
      submittedAt: new Date('2026-08-05'),
      reviewedById: registrarUser._id,
      reviewedAt: new Date('2026-08-09'),
      generatedRegistrationNumber: 'REG-2026-0003'
    },
    {
      applicationNumber: 'APP-2026-0004',
      userId: applicantUser._id,
      programmeId: progBEng._id,
      intakeAcademicYearId: ayCurr._id,
      studyMode: 'FULL_TIME',
      personalInfo: {
        firstName: 'Daniel',
        lastName: 'Moyo',
        gender: 'MALE',
        dateOfBirth: new Date('2006-02-17'),
        nationality: 'Zimbabwean',
        nationalIdNumber: 'NID-ZW-55290'
      },
      contactInfo: {
        email: applicantUser.email,
        phone: '+1-555-0204',
        physicalAddress: '19 Jacaranda Street',
        city: 'Harare',
        country: 'Zimbabwe'
      },
      emergencyContact: {
        fullName: 'Tendai Moyo',
        relationship: 'Mother',
        phone: '+1-555-9904'
      },
      academicHistory: [
        {
          institutionName: 'St. George College',
          qualification: 'A-Level Certificate',
          yearCompleted: 2025,
          gradeOrGpa: 'A* A A'
        }
      ],
      statementOfPurpose:
        'Passionate about sustainable infrastructure and smart civil engineering.',
      status: 'SUBMITTED',
      submittedAt: new Date()
    }
  ]);

  const [student1, student2, student3] = await Student.create([
    {
      userId: studentUser1._id,
      applicationId: app1._id,
      registrationNumber: 'REG-2026-0001',
      firstName: 'Amara',
      lastName: 'Osei',
      fullName: 'Amara Osei',
      gender: 'FEMALE',
      dateOfBirth: new Date('2005-04-12'),
      nationality: 'Ghanaian',
      nationalIdNumber: 'NID-GH-88412',
      email: studentUser1.email,
      phone: '+1-555-0201',
      physicalAddress: '44 Maple Drive, Accra, Ghana',
      emergencyContact: app1.emergencyContact,
      programmeId: progBscCs._id,
      facultyId: fSci._id,
      departmentId: dCs._id,
      yearOfStudy: 2,
      academicStatus: 'ACTIVE',
      admissionDate: new Date('2025-09-01'),
      completedCourseIds: [cs101._id, cs102._id]
    },
    {
      userId: studentUser2._id,
      applicationId: app2._id,
      registrationNumber: 'REG-2026-0002',
      firstName: 'Liam',
      lastName: 'Kowalski',
      fullName: 'Liam Kowalski',
      gender: 'MALE',
      dateOfBirth: new Date('2004-09-21'),
      nationality: 'Polish',
      nationalIdNumber: 'NID-PL-44109',
      email: studentUser2.email,
      phone: '+1-555-0202',
      physicalAddress: '12 Riverfront Ave, Warsaw, Poland',
      emergencyContact: app2.emergencyContact,
      programmeId: progBba._id,
      facultyId: fBus._id,
      departmentId: dAcc._id,
      yearOfStudy: 1,
      academicStatus: 'ACTIVE',
      admissionDate: new Date('2026-09-01'),
      completedCourseIds: []
    },
    {
      userId: studentUser3._id,
      applicationId: app3._id,
      registrationNumber: 'REG-2026-0003',
      firstName: 'Nadia',
      lastName: 'Patel',
      fullName: 'Nadia Patel',
      gender: 'FEMALE',
      dateOfBirth: new Date('2005-11-02'),
      nationality: 'Kenyan',
      nationalIdNumber: 'NID-KE-77215',
      email: studentUser3.email,
      phone: '+1-555-0203',
      physicalAddress: '88 Valley Road, Nairobi, Kenya',
      emergencyContact: app3.emergencyContact,
      programmeId: progBscIt._id,
      facultyId: fSci._id,
      departmentId: dIt._id,
      yearOfStudy: 1,
      academicStatus: 'ACTIVE',
      admissionDate: new Date('2026-09-01'),
      completedCourseIds: []
    }
  ]);

  // 9. Payments (UGX: verified for Amara & Liam, pending for Nadia)
  await Payment.create([
    {
      studentId: student1._id,
      academicYearId: ayCurr._id,
      semesterId: semCurr1._id,
      receiptNumber: 'RCP-2026-0001',
      amount: 2000000,
      currency: 'UGX',
      paymentMethod: 'BANK_DEPOSIT',
      referenceNumber: 'BNK-TXN-901234',
      status: 'VERIFIED',
      paymentDate: new Date('2026-09-02'),
      recordedById: financeUser._id,
      verifiedById: financeUser._id,
      verifiedAt: new Date('2026-09-02'),
      notes: 'Full tuition and fees cleared (UGX)'
    },
    {
      studentId: student2._id,
      academicYearId: ayCurr._id,
      semesterId: semCurr1._id,
      receiptNumber: 'RCP-2026-0002',
      amount: 950000,
      currency: 'UGX',
      paymentMethod: 'MOBILE_MONEY',
      referenceNumber: 'MM-TXN-558812',
      status: 'VERIFIED',
      paymentDate: new Date('2026-09-04'),
      recordedById: studentUser2._id,
      verifiedById: financeUser._id,
      verifiedAt: new Date('2026-09-05'),
      notes: 'Initial 60% MTN/Airtel Mobile Money installment verified'
    },
    {
      studentId: student3._id,
      academicYearId: ayCurr._id,
      semesterId: semCurr1._id,
      receiptNumber: 'RCP-2026-0003',
      amount: 1000000,
      currency: 'UGX',
      paymentMethod: 'BANK_DEPOSIT',
      referenceNumber: 'BNK-TXN-773311',
      status: 'PENDING',
      paymentDate: new Date(),
      recordedById: studentUser3._id,
      notes: 'Awaiting Finance bank reconciliation'
    }
  ]);

  // 10. Approved Semester Registrations & Course Enrollments
  const semReg1 = await SemesterRegistration.create({
    studentId: student1._id,
    academicYearId: ayCurr._id,
    semesterId: semCurr1._id,
    status: 'APPROVED',
    totalCredits: 8,
    feeCleared: true,
    confirmationNumber: 'CONF-2026-0001',
    submittedAt: new Date('2026-09-03'),
    approvedById: registrarUser._id,
    approvedAt: new Date('2026-09-04')
  });

  const semRegPrev = await SemesterRegistration.create({
    studentId: student1._id,
    academicYearId: ayPrev._id,
    semesterId: semPrev1._id,
    status: 'APPROVED',
    totalCredits: 7,
    feeCleared: true,
    confirmationNumber: 'CONF-2025-0001',
    submittedAt: new Date('2025-09-05'),
    approvedById: registrarUser._id,
    approvedAt: new Date('2025-09-06')
  });

  const semReg2 = await SemesterRegistration.create({
    studentId: student2._id,
    academicYearId: ayCurr._id,
    semesterId: semCurr1._id,
    status: 'PENDING_APPROVAL',
    totalCredits: 4,
    feeCleared: true,
    submittedAt: new Date('2026-09-06')
  });

  await CourseRegistration.create([
    {
      semesterRegistrationId: semRegPrev._id,
      studentId: student1._id,
      courseId: cs101._id,
      academicYearId: ayPrev._id,
      semesterId: semPrev1._id,
      status: 'COMPLETED',
      grade: 'A',
      passed: true
    },
    {
      semesterRegistrationId: semRegPrev._id,
      studentId: student1._id,
      courseId: cs102._id,
      academicYearId: ayPrev._id,
      semesterId: semPrev1._id,
      status: 'COMPLETED',
      grade: 'A-',
      passed: true
    },
    {
      semesterRegistrationId: semReg1._id,
      studentId: student1._id,
      courseId: cs201._id,
      academicYearId: ayCurr._id,
      semesterId: semCurr1._id,
      status: 'REGISTERED'
    },
    {
      semesterRegistrationId: semReg1._id,
      studentId: student1._id,
      courseId: cs202._id,
      academicYearId: ayCurr._id,
      semesterId: semCurr1._id,
      status: 'REGISTERED'
    },
    {
      semesterRegistrationId: semReg2._id,
      studentId: student2._id,
      courseId: acc101._id,
      academicYearId: ayCurr._id,
      semesterId: semCurr1._id,
      status: 'REGISTERED'
    }
  ]);

  // 11. Initialize atomic Counters above seeded sequences
  const year = new Date().getFullYear();
  await Counter.create([
    { key: `STUDENT_REG-${year}`, seq: 3 },
    { key: `APPLICATION-${year}`, seq: 4 },
    { key: `RECEIPT-${year}`, seq: 3 },
    { key: `CONFIRM-${year}`, seq: 1 }
  ]);

  // 12. Sample Notifications & Audit Logs
  await Notification.create([
    {
      recipientUserId: studentUser1._id,
      title: 'Semester 1 Registration Approved',
      message:
        'Your Semester 1 (2026/2027) registration (CONF-2026-0001) is approved. You may download your confirmation PDF.',
      type: 'REGISTRATION',
      link: '/registration'
    },
    {
      recipientUserId: studentUser3._id,
      title: 'Payment Awaiting Verification',
      message:
        'Your payment RCP-2026-0003 (USD 1000.00) is pending Finance verification.',
      type: 'FINANCE',
      link: '/finance'
    },
    {
      recipientUserId: registrarUser._id,
      title: 'New Admission Application Received',
      message: 'Daniel Moyo submitted application APP-2026-0004 for B.Eng. Civil Engineering.',
      type: 'APPLICATION',
      link: '/admissions'
    }
  ]);

  await AuditLog.create([
    {
      actorUserId: adminUser._id,
      actorEmail: adminUser.email,
      actorRole: ROLES.ADMIN,
      action: 'SYSTEM_SEEDED',
      entityType: 'System',
      description: 'Initialized SSRMS database with university academic and demo records'
    }
  ]);

  console.log('SSRMS database seeded successfully!');
  console.log('Demo credentials (password for all: Demo@2026!):');
  console.log('  Admin:     admin@ssrms.edu');
  console.log('  Registrar: registrar@ssrms.edu');
  console.log('  Finance:   finance@ssrms.edu');
  console.log('  Lecturer:  lecturer@ssrms.edu');
  console.log('  Student:   student@ssrms.edu (Admitted) / applicant@ssrms.edu (Pending Applicant)');
  await disconnectDB();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
