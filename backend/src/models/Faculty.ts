import mongoose, { Schema, Document } from 'mongoose';

export interface IFaculty extends Document {
  code: string;
  name: string;
  deanName?: string;
  description?: string;
  isActive: boolean;
}

const FacultySchema = new Schema<IFaculty>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, unique: true, trim: true },
    deanName: { type: String, trim: true },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const Faculty = mongoose.model<IFaculty>('Faculty', FacultySchema);
