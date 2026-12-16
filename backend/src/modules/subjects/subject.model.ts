import mongoose, { Document, Model, Schema } from 'mongoose';

export type SubjectPriority = 'low' | 'medium' | 'high';

export interface ISubject extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  description: string;
  color: string;
  icon: string;
  category: string;
  targetCompletionDate: Date | null;
  priority: SubjectPriority;
  isArchived: boolean;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const SubjectSchema = new Schema<ISubject>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    color: { type: String, default: '#4F46E5', maxlength: 20 },
    icon: { type: String, default: 'book-open', maxlength: 40 },
    category: { type: String, default: 'General', trim: true, maxlength: 60 },
    targetCompletionDate: { type: Date, default: null },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    isArchived: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'subjects',
  },
);

SubjectSchema.index({ userId: 1, isArchived: 1, deletedAt: 1, name: 1 });
SubjectSchema.index({ userId: 1, category: 1, deletedAt: 1 });

export const SubjectModel: Model<ISubject> =
  mongoose.models.Subject ?? mongoose.model<ISubject>('Subject', SubjectSchema);
