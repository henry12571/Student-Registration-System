import mongoose, { Schema, Document, Types } from 'mongoose';

export type NotificationType =
  | 'APPLICATION'
  | 'REGISTRATION'
  | 'FINANCE'
  | 'DOCUMENT'
  | 'DEADLINE'
  | 'ANNOUNCEMENT'
  | 'SYSTEM';

export interface INotification extends Document {
  recipientUserId: Types.ObjectId;
  title: string;
  message: string;
  type: NotificationType;
  link?: string;
  isRead: boolean;
  readAt?: Date;
  createdById?: Types.ObjectId;
}

const NotificationSchema = new Schema<INotification>(
  {
    recipientUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: [
        'APPLICATION',
        'REGISTRATION',
        'FINANCE',
        'DOCUMENT',
        'DEADLINE',
        'ANNOUNCEMENT',
        'SYSTEM'
      ],
      default: 'SYSTEM'
    },
    link: { type: String, trim: true },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
    createdById: { type: Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

NotificationSchema.index({ recipientUserId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>(
  'Notification',
  NotificationSchema
);
