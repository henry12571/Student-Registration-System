import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IDepartment extends Document {
  code: string;
  name: string;
  facultyId: Types.ObjectId;
  headName?: string;
  description?: string;
  isActive: boolean;
}

const DepartmentSchema = new Schema<IDepartment>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    facultyId: { type: Schema.Types.ObjectId, ref: 'Faculty', required: true },
    headName: { type: String, trim: true },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

DepartmentSchema.index({ facultyId: 1, name: 1 }, { unique: true });

export const Department = mongoose.model<IDepartment>('Department', DepartmentSchema);
