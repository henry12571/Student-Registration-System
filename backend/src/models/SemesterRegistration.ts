import mongoose, { Schema, Document, Types } from 'mongoose';

export type SemesterRegistrationStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED';

export interface ISemesterRegistration extends Document {
  studentId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  semesterId: Types.ObjectId;
  status: SemesterRegistrationStatus;
  totalCredits: number;
  feeCleared: boolean;
  confirmationNumber?: string;
  submittedAt: Date;
  approvedById?: Types.ObjectId;
  approvedAt?: Date;
  rejectionReason?: string;
}

const SemesterRegistrationSchema = new Schema<ISemesterRegistration>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    academicYearId: {
      type: Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true
    },
    semesterId: { type: Schema.Types.ObjectId, ref: 'Semester', required: true },
    status: {
      type: String,
      enum: ['PENDING_APPROVAL', 'APPROVED', 'REJECTED'],
      default: 'PENDING_APPROVAL'
    },
    totalCredits: { type: Number, required: true, default: 0 },
    feeCleared: { type: Boolean, required: true, default: false },
    confirmationNumber: { type: String, trim: true, sparse: true, unique: true },
    submittedAt: { type: Date, default: Date.now },
    approvedById: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    rejectionReason: { type: String, trim: true }
  },
  { timestamps: true }
);

SemesterRegistrationSchema.index({ studentId: 1, semesterId: 1 }, { unique: true });
SemesterRegistrationSchema.index({ semesterId: 1, status: 1 });

export const SemesterRegistration = mongoose.model<ISemesterRegistration>(
  'SemesterRegistration',
  SemesterRegistrationSchema
);
