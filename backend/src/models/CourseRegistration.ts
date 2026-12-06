import mongoose, { Schema, Document, Types } from 'mongoose';

export type CourseRegistrationStatus = 'REGISTERED' | 'DROPPED' | 'COMPLETED';

export interface ICourseRegistration extends Document {
  semesterRegistrationId: Types.ObjectId;
  studentId: Types.ObjectId;
  courseId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  semesterId: Types.ObjectId;
  status: CourseRegistrationStatus;
  grade?: string;
  passed?: boolean;
  registeredAt: Date;
}

const CourseRegistrationSchema = new Schema<ICourseRegistration>(
  {
    semesterRegistrationId: {
      type: Schema.Types.ObjectId,
      ref: 'SemesterRegistration',
      required: true
    },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    academicYearId: {
      type: Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true
    },
    semesterId: { type: Schema.Types.ObjectId, ref: 'Semester', required: true },
    status: {
      type: String,
      enum: ['REGISTERED', 'DROPPED', 'COMPLETED'],
      default: 'REGISTERED'
    },
    grade: { type: String, trim: true },
    passed: { type: Boolean },
    registeredAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

CourseRegistrationSchema.index(
  { studentId: 1, courseId: 1, semesterId: 1 },
  { unique: true }
);
CourseRegistrationSchema.index({ courseId: 1, semesterId: 1, status: 1 });

export const CourseRegistration = mongoose.model<ICourseRegistration>(
  'CourseRegistration',
  CourseRegistrationSchema
);
