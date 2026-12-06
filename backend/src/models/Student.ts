import mongoose, { Schema, Document, Types } from 'mongoose';

export type AcademicStatus = 'ACTIVE' | 'DEFERRED' | 'SUSPENDED' | 'GRADUATED' | 'WITHDRAWN';

export interface IStudent extends Document {
  userId: Types.ObjectId;
  applicationId?: Types.ObjectId;
  registrationNumber: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  fullName: string;
  gender: 'MALE' | 'FEMALE' | 'OTHER';
  dateOfBirth: Date;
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
  programmeId: Types.ObjectId;
  facultyId: Types.ObjectId;
  departmentId: Types.ObjectId;
  yearOfStudy: number;
  academicStatus: AcademicStatus;
  admissionDate: Date;
  photoDocumentId?: Types.ObjectId;
  completedCourseIds: Types.ObjectId[];
}

const StudentSchema = new Schema<IStudent>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    applicationId: { type: Schema.Types.ObjectId, ref: 'Application' },
    registrationNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
    },
    firstName: { type: String, required: true, trim: true },
    middleName: { type: String, trim: true },
    lastName: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    gender: { type: String, enum: ['MALE', 'FEMALE', 'OTHER'], required: true },
    dateOfBirth: { type: Date, required: true },
    nationality: { type: String, required: true, trim: true },
    nationalIdNumber: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    physicalAddress: { type: String, required: true, trim: true },
    emergencyContact: {
      fullName: { type: String, required: true, trim: true },
      relationship: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      email: { type: String, lowercase: true, trim: true }
    },
    programmeId: { type: Schema.Types.ObjectId, ref: 'Programme', required: true },
    facultyId: { type: Schema.Types.ObjectId, ref: 'Faculty', required: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    yearOfStudy: { type: Number, required: true, min: 1, max: 8, default: 1 },
    academicStatus: {
      type: String,
      enum: ['ACTIVE', 'DEFERRED', 'SUSPENDED', 'GRADUATED', 'WITHDRAWN'],
      default: 'ACTIVE'
    },
    admissionDate: { type: Date, required: true, default: Date.now },
    photoDocumentId: { type: Schema.Types.ObjectId, ref: 'StudentDocument' },
    completedCourseIds: [{ type: Schema.Types.ObjectId, ref: 'Course' }]
  },
  { timestamps: true }
);

StudentSchema.index({ programmeId: 1, yearOfStudy: 1, academicStatus: 1 });
StudentSchema.index({ facultyId: 1, departmentId: 1 });
StudentSchema.index({ fullName: 'text', registrationNumber: 'text', email: 'text' });

export const Student = mongoose.model<IStudent>('Student', StudentSchema);
