import mongoose, { Schema, Document } from 'mongoose';

export interface IAcademicYear extends Document {
  label: string;
  startDate: Date;
  endDate: Date;
  isCurrent: boolean;
}

const AcademicYearSchema = new Schema<IAcademicYear>(
  {
    label: { type: String, required: true, unique: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isCurrent: { type: Boolean, default: false }
  },
  { timestamps: true }
);

AcademicYearSchema.index({ isCurrent: 1 });

export const AcademicYear = mongoose.model<IAcademicYear>(
  'AcademicYear',
  AcademicYearSchema
);
