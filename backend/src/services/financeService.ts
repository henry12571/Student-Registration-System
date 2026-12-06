import { Types } from 'mongoose';
import {
  FeeStructure,
  Payment,
  Semester,
  Student
} from '../models';
import { getSystemConfig } from './settingService';

export interface StudentSemesterFeeSummary {
  studentId: string;
  semesterId: string;
  academicYearId: string;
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

export async function getStudentSemesterFeeSummary(
  studentId: string | Types.ObjectId,
  semesterId: string | Types.ObjectId
): Promise<StudentSemesterFeeSummary> {
  const [student, semester, config] = await Promise.all([
    Student.findById(studentId).lean(),
    Semester.findById(semesterId).lean(),
    getSystemConfig()
  ]);

  if (!student || !semester) {
    throw new Error('Student or semester not found for fee calculation');
  }

  const feeStructure = await FeeStructure.findOne({
    programmeId: student.programmeId,
    academicYearId: semester.academicYearId,
    semesterNumber: semester.semesterNumber
  }).lean();

  const payments = await Payment.find({
    studentId: student._id,
    semesterId: semester._id
  }).lean();

  const verifiedPaid = payments
    .filter((p) => p.status === 'VERIFIED')
    .reduce((sum, p) => sum + p.amount, 0);

  const pendingAmount = payments
    .filter((p) => p.status === 'PENDING')
    .reduce((sum, p) => sum + p.amount, 0);

  const totalBilled = feeStructure ? feeStructure.totalAmount : 0;
  const outstandingBalance = Math.max(0, totalBilled - verifiedPaid);
  const clearancePercentage =
    totalBilled > 0 ? Math.min(100, Math.round((verifiedPaid / totalBilled) * 1000) / 10) : 100;
  const isCleared =
    totalBilled === 0 || clearancePercentage >= config.minFeeClearancePercent;

  return {
    studentId: String(student._id),
    semesterId: String(semester._id),
    academicYearId: String(semester.academicYearId),
    currency: feeStructure?.currency || 'USD',
    feeStructureFound: Boolean(feeStructure),
    breakdown: {
      tuitionFee: feeStructure?.tuitionFee || 0,
      registrationFee: feeStructure?.registrationFee || 0,
      technologyFee: feeStructure?.technologyFee || 0,
      libraryFee: feeStructure?.libraryFee || 0,
      examFee: feeStructure?.examFee || 0,
      otherFees: feeStructure?.otherFees || 0
    },
    totalBilled,
    verifiedPaid,
    pendingAmount,
    outstandingBalance,
    clearancePercentage,
    minRequiredClearancePercent: config.minFeeClearancePercent,
    isCleared
  };
}
