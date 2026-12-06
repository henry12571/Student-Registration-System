import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ICourse extends Document {
  code: string;
  title: string;
  creditUnits: number;
  description?: string;
  departmentId: Types.ObjectId;
  programmeId?: Types.ObjectId;
  studyYear: number;
  semesterNumber: 1 | 2;
  capacity: number;
  lecturerId?: Types.ObjectId;
  prerequisiteIds: Types.ObjectId[];
  isElective: boolean;
  isActive: boolean;
}

const CourseSchema = new Schema<ICourse>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    creditUnits: { type: Number, required: true, min: 1, max: 12 },
    description: { type: String, trim: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    programmeId: { type: Schema.Types.ObjectId, ref: 'Programme' },
    studyYear: { type: Number, required: true, min: 1, max: 8, default: 1 },
    semesterNumber: { type: Number, enum: [1, 2], required: true, default: 1 },
    capacity: { type: Number, required: true, min: 1, default: 120 },
    lecturerId: { type: Schema.Types.ObjectId, ref: 'User' },
    prerequisiteIds: [{ type: Schema.Types.ObjectId, ref: 'Course' }],
    isElective: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

CourseSchema.index({ departmentId: 1, programmeId: 1, studyYear: 1, semesterNumber: 1 });
CourseSchema.index({ lecturerId: 1 });

export const Course = mongoose.model<ICourse>('Course', CourseSchema);
