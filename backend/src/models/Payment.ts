import mongoose, { Schema, Document, Types } from 'mongoose';

export type PaymentMethod =
  | 'BANK_DEPOSIT'
  | 'MOBILE_MONEY'
  | 'CARD_GATEWAY_STUB'
  | 'CASH'
  | 'SCHOLARSHIP';

export type PaymentStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface IPayment extends Document {
  studentId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  semesterId: Types.ObjectId;
  receiptNumber: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  referenceNumber: string;
  status: PaymentStatus;
  paymentDate: Date;
  recordedById: Types.ObjectId;
  verifiedById?: Types.ObjectId;
  verifiedAt?: Date;
  rejectionReason?: string;
  notes?: string;
  gatewayPayload?: Record<string, unknown>;
}

const PaymentSchema = new Schema<IPayment>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    academicYearId: {
      type: Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true
    },
    semesterId: { type: Schema.Types.ObjectId, ref: 'Semester', required: true },
    receiptNumber: { type: String, required: true, unique: true, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, required: true, default: 'UGX', uppercase: true },
    paymentMethod: {
      type: String,
      enum: ['BANK_DEPOSIT', 'MOBILE_MONEY', 'CARD_GATEWAY_STUB', 'CASH', 'SCHOLARSHIP'],
      required: true
    },
    referenceNumber: { type: String, required: true, unique: true, trim: true },
    status: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'REJECTED'],
      default: 'PENDING'
    },
    paymentDate: { type: Date, required: true, default: Date.now },
    recordedById: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    verifiedById: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    rejectionReason: { type: String, trim: true },
    notes: { type: String, trim: true },
    gatewayPayload: { type: Schema.Types.Mixed }
  },
  { timestamps: true }
);

PaymentSchema.index({ studentId: 1, semesterId: 1, status: 1 });
PaymentSchema.index({ status: 1, createdAt: -1 });

export const Payment = mongoose.model<IPayment>('Payment', PaymentSchema);
