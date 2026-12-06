import mongoose, { Schema, Document, Types } from 'mongoose';

export type StudyLevel = 'CERTIFICATE' | 'DIPLOMA' | 'UNDERGRADUATE' | 'POSTGRADUATE';

export interface IProgramme extends Document {
  code: string;
  name: string;
  level: StudyLevel;
  durationYears: number;
  facultyId: Types.ObjectId;
  departmentId: Types.ObjectId;
  requiredCreditUnits: number;
  minimumEntryRequirements?: string;
  description?: string;
  isActive: boolean;
}

const ProgrammeSchema = new Schema<IProgramme>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    level: {
      type: String,
      enum: ['CERTIFICATE', 'DIPLOMA', 'UNDERGRADUATE', 'POSTGRADUATE'],
      required: true,
      default: 'UNDERGRADUATE'
    },
    durationYears: { type: Number, required: true, min: 1, max: 8 },
    facultyId: { type: Schema.Types.ObjectId, ref: 'Faculty', required: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    requiredCreditUnits: { type: Number, required: true, min: 10, default: 120 },
    minimumEntryRequirements: { type: String, trim: true },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

ProgrammeSchema.index({ facultyId: 1, departmentId: 1 });

export const Programme = mongoose.model<IProgramme>('Programme', ProgrammeSchema);
