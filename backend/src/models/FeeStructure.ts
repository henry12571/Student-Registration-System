import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IFeeStructure extends Document {
  programmeId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  semesterNumber: 1 | 2;
  tuitionFee: number;
  registrationFee: number;
  technologyFee: number;
  libraryFee: number;
  examFee: number;
  otherFees: number;
  totalAmount: number;
  currency: string;
  description?: string;
}

const FeeStructureSchema = new Schema<IFeeStructure>(
  {
    programmeId: { type: Schema.Types.ObjectId, ref: 'Programme', required: true },
    academicYearId: {
      type: Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true
    },
    semesterNumber: { type: Number, enum: [1, 2], required: true },
    tuitionFee: { type: Number, required: true, min: 0 },
    registrationFee: { type: Number, required: true, min: 0, default: 0 },
    technologyFee: { type: Number, required: true, min: 0, default: 0 },
    libraryFee: { type: Number, required: true, min: 0, default: 0 },
    examFee: { type: Number, required: true, min: 0, default: 0 },
    otherFees: { type: Number, required: true, min: 0, default: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'UGX', uppercase: true },
    description: { type: String, trim: true }
  },
  { timestamps: true }
);

FeeStructureSchema.index(
  { programmeId: 1, academicYearId: 1, semesterNumber: 1 },
  { unique: true }
);

export const FeeStructure = mongoose.model<IFeeStructure>(
  'FeeStructure',
  FeeStructureSchema
);
