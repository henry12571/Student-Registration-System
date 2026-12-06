import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ISemester extends Document {
  academicYearId: Types.ObjectId;
  name: string;
  semesterNumber: 1 | 2;
  startDate: Date;
  endDate: Date;
  registrationDeadline: Date;
  addDropDeadline?: Date;
  isCurrent: boolean;
  registrationOpen: boolean;
}

const SemesterSchema = new Schema<ISemester>(
  {
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
    name: { type: String, required: true, trim: true },
    semesterNumber: { type: Number, enum: [1, 2], required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    registrationDeadline: { type: Date, required: true },
    addDropDeadline: { type: Date },
    isCurrent: { type: Boolean, default: false },
    registrationOpen: { type: Boolean, default: false }
  },
  { timestamps: true }
);

SemesterSchema.index({ academicYearId: 1, semesterNumber: 1 }, { unique: true });
SemesterSchema.index({ isCurrent: 1, registrationOpen: 1 });

export const Semester = mongoose.model<ISemester>('Semester', SemesterSchema);
