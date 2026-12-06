import mongoose, { Schema, Document, Types } from 'mongoose';

export type DocumentType =
  | 'PASSPORT_PHOTO'
  | 'ACADEMIC_CERTIFICATE'
  | 'NATIONAL_ID'
  | 'TRANSCRIPT'
  | 'OTHER';

export type DocumentReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface IStudentDocument extends Document {
  userId: Types.ObjectId;
  studentId?: Types.ObjectId;
  applicationId?: Types.ObjectId;
  documentType: DocumentType;
  originalName: string;
  storedFilename: string;
  mimeType: string;
  sizeBytes: number;
  sha256Checksum: string;
  status: DocumentReviewStatus;
  reviewedById?: Types.ObjectId;
  reviewedAt?: Date;
  reviewNotes?: string;
}

const StudentDocumentSchema = new Schema<IStudentDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'Student' },
    applicationId: { type: Schema.Types.ObjectId, ref: 'Application' },
    documentType: {
      type: String,
      enum: [
        'PASSPORT_PHOTO',
        'ACADEMIC_CERTIFICATE',
        'NATIONAL_ID',
        'TRANSCRIPT',
        'OTHER'
      ],
      required: true
    },
    originalName: { type: String, required: true, trim: true },
    storedFilename: { type: String, required: true, unique: true, trim: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    sha256Checksum: { type: String, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING'
    },
    reviewedById: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    reviewNotes: { type: String, trim: true }
  },
  { timestamps: true }
);

StudentDocumentSchema.index({ userId: 1, documentType: 1 });
StudentDocumentSchema.index({ studentId: 1, status: 1 });
StudentDocumentSchema.index({ applicationId: 1 });

export const StudentDocument = mongoose.model<IStudentDocument>(
  'StudentDocument',
  StudentDocumentSchema
);
