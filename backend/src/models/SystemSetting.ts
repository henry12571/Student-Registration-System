import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ISystemSetting extends Document {
  key: string;
  value: unknown;
  category: string;
  description: string;
  updatedById?: Types.ObjectId;
}

const SystemSettingSchema = new Schema<ISystemSetting>(
  {
    key: { type: String, required: true, unique: true, trim: true },
    value: { type: Schema.Types.Mixed, required: true },
    category: { type: String, required: true, trim: true, default: 'GENERAL' },
    description: { type: String, required: true, trim: true },
    updatedById: { type: Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

export const SystemSetting = mongoose.model<ISystemSetting>(
  'SystemSetting',
  SystemSettingSchema
);
