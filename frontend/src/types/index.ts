export type RoleName = 'ADMIN' | 'REGISTRAR' | 'FINANCE' | 'LECTURER' | 'STUDENT';

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  roleName: RoleName;
  permissionCodes: string[];
  lastLoginAt?: string;
}

export interface Faculty {
  _id: string;
  code: string;
  name: string;
  deanName?: string;
  description?: string;
  isActive: boolean;
}

export interface Department {
  _id: string;
  code: string;
  name: string;
  facultyId: string | { _id: string; code: string; name: string };
  headName?: string;
  description?: string;
  isActive: boolean;
}

export interface Programme {
  _id: string;
  code: string;
  name: string;
  level: 'CERTIFICATE' | 'DIPLOMA' | 'UNDERGRADUATE' | 'POSTGRADUATE';
  durationYears: number;
  facultyId: string | { _id: string; code: string; name: string };
  departmentId: string | { _id: string; code: string; name: string };
  requiredCreditUnits: number;
  minimumEntryRequirements?: string;
  isActive: boolean;
}

export interface Course {
  _id: string;
  code: string;
  title: string;
  creditUnits: number;
  description?: string;
  departmentId: string | { _id: string; code: string; name: string };
  programmeId?: string | { _id: string; code: string; name: string };
  studyYear: number;
  semesterNumber: 1 | 2;
  capacity: number;
  lecturerId?: { _id: string; firstName: string; lastName: string; email?: string };
  prerequisiteIds: Array<{ _id: string; code: string; title: string }>;
  isElective: boolean;
  isActive: boolean;
  enrolledCount?: number;
  isFull?: boolean;
  prerequisitesMet?: boolean;
  missingPrerequisites?: Array<{ _id: string; code: string; title: string }>;
  isAlreadyRegistered?: boolean;
  currentEnrollmentCount?: number;
}

export interface AcademicYear {
  _id: string;
  label: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export interface Semester {
  _id: string;
  academicYearId: string | { _id: string; label: string; isCurrent?: boolean };
  name: string;
  semesterNumber: 1 | 2;
  startDate: string;
  endDate: string;
  registrationDeadline: string;
  addDropDeadline?: string;
  isCurrent: boolean;
  registrationOpen: boolean;
}

export interface StudentProfile {
  _id: string;
  userId: string;
  registrationNumber: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  fullName: string;
  gender: 'MALE' | 'FEMALE' | 'OTHER';
  dateOfBirth: string;
  nationality: string;
  nationalIdNumber: string;
  email: string;
  phone: string;
  physicalAddress: string;
  emergencyContact: {
    fullName: string;
    relationship: string;
    phone: string;
    email?: string;
  };
  programmeId: { _id: string; code: string; name: string; level?: string };
  facultyId: { _id: string; code: string; name: string };
  departmentId: { _id: string; code: string; name: string };
  yearOfStudy: number;
  academicStatus: 'ACTIVE' | 'DEFERRED' | 'SUSPENDED' | 'GRADUATED' | 'WITHDRAWN';
  admissionDate: string;
  completedCourseIds?: Array<{ _id: string; code: string; title: string }>;
}

export interface ApplicationRecord {
  _id: string;
  applicationNumber: string;
  userId: string;
  programmeId: { _id: string; code: string; name: string; level?: string };
  intakeAcademicYearId: { _id: string; label: string };
  studyMode: 'FULL_TIME' | 'PART_TIME' | 'EVENING' | 'DISTANCE';
  personalInfo: {
    firstName: string;
    middleName?: string;
    lastName: string;
    gender: 'MALE' | 'FEMALE' | 'OTHER';
    dateOfBirth: string;
    nationality: string;
    nationalIdNumber: string;
  };
  contactInfo: {
    email: string;
    phone: string;
    physicalAddress: string;
    city: string;
    country: string;
  };
  emergencyContact: {
    fullName: string;
    relationship: string;
    phone: string;
    email?: string;
  };
  academicHistory: Array<{
    institutionName: string;
    qualification: string;
    yearCompleted: number;
    gradeOrGpa: string;
  }>;
  statementOfPurpose?: string;
  status: 'DRAFT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED';
  submittedAt?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  generatedRegistrationNumber?: string;
  createdAt: string;
}

export interface FeeSummary {
  studentId: string;
  semesterId: string;
  currency: string;
  feeStructureFound: boolean;
  breakdown: {
    tuitionFee: number;
    registrationFee: number;
    technologyFee: number;
    libraryFee: number;
    examFee: number;
    otherFees: number;
  };
  totalBilled: number;
  verifiedPaid: number;
  pendingAmount: number;
  outstandingBalance: number;
  clearancePercentage: number;
  minRequiredClearancePercent: number;
  isCleared: boolean;
}

export interface PaymentRecord {
  _id: string;
  studentId: {
    _id: string;
    registrationNumber: string;
    fullName: string;
    email: string;
    programmeId?: { code: string; name: string };
  };
  semesterId: { _id: string; name: string; semesterNumber: number };
  academicYearId: { _id: string; label: string };
  receiptNumber: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  referenceNumber: string;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED';
  paymentDate: string;
  verifiedAt?: string;
  verifiedById?: { firstName: string; lastName: string };
  rejectionReason?: string;
  notes?: string;
}

export interface StudentDocumentRecord {
  _id: string;
  userId: string | { _id: string; firstName: string; lastName: string; email: string };
  studentId?: { _id: string; registrationNumber: string; fullName: string };
  documentType: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNotes?: string;
  createdAt: string;
}

export interface NotificationRecord {
  _id: string;
  title: string;
  message: string;
  type: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}
