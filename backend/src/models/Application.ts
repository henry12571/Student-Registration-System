import mongoose, { Schema, Document, Types } from 'mongoose';

export type ApplicationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED';

export interface IApplication extends Document {
  applicationNumber: string;
  userId: Types.ObjectId;
  programmeId: Types.ObjectId;
  intakeAcademicYearId: Types.ObjectId;
  studyMode: 'FULL_TIME' | 'PART_TIME' | 'EVENING' | 'DISTANCE';
  personalInfo: {
    firstName: string;
    middleName?: string;
    lastName: string;
    gender: 'MALE' | 'FEMALE' | 'OTHER';
    dateOfBirth: Date;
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
  status: ApplicationStatus;
  submittedAt?: Date;
  reviewedById?: Types.ObjectId;
  reviewedAt?: Date;
  reviewNotes?: string;
  generatedRegistrationNumber?: string;
}

const ApplicationSchema = new Schema<IApplication>(
  {
    applicationNumber: { type: String, required: true, unique: true, trim: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    programmeId: { type: Schema.Types.ObjectId, ref: 'Programme', required: true },
    intakeAcademicYearId: {
      type: Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true
    },
    studyMode: {
      type: String,
      enum: ['FULL_TIME', 'PART_TIME', 'EVENING', 'DISTANCE'],
      default: 'FULL_TIME'
    },
    personalInfo: {
      firstName: { type: String, required: true, trim: true },
      middleName: { type: String, trim: true },
      lastName: { type: String, required: true, trim: true },
      gender: { type: String, enum: ['MALE', 'FEMALE', 'OTHER'], required: true },
      dateOfBirth: { type: Date, required: true },
      nationality: { type: String, required: true, trim: true },
      nationalIdNumber: { type: String, required: true, trim: true }
    },
    contactInfo: {
      email: { type: String, required: true, lowercase: true, trim: true },
      phone: { type: String, required: true, trim: true },
      physicalAddress: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      country: { type: String, required: true, trim: true }
    },
    emergencyContact: {
      fullName: { type: String, required: true, trim: true },
      relationship: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      email: { type: String, lowercase: true, trim: true }
    },
    academicHistory: [
      {
        institutionName: { type: String, required: true, trim: true },
        qualification: { type: String, required: true, trim: true },
        yearCompleted: { type: Number, required: true },
        gradeOrGpa: { type: String, required: true, trim: true }
      }
    ],
    statementOfPurpose: { type: String, trim: true },
    status: {
      type: String,
      enum: ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'],
      default: 'DRAFT'
    },
    submittedAt: { type: Date },
    reviewedById: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    reviewNotes: { type: String, trim: true },
    generatedRegistrationNumber: { type: String, trim: true }
  },
  { timestamps: true }
);

ApplicationSchema.index({ userId: 1, status: 1 });
ApplicationSchema.index({ status: 1, submittedAt: -1 });
ApplicationSchema.index({ 'personalInfo.nationalIdNumber': 1, intakeAcademicYearId: 1 });

export const Application = mongoose.model<IApplication>('Application', ApplicationSchema);
