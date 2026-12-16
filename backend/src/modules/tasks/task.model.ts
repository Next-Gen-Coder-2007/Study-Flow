import mongoose, { Document, Model, Schema } from 'mongoose';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';

export interface IAcademicTask extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId;
  topicId: mongoose.Types.ObjectId | null;
  title: string;
  description: string;
  estimatedDurationMinutes: number;
  actualTimeSpentMinutes: number;
  priority: TaskPriority;
  dueDate: Date | null;
  scheduledDate: Date | null;
  status: TaskStatus;
  completedAt: Date | null;
  notes: string;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const AcademicTaskSchema = new Schema<IAcademicTask>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', default: null },
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 160 },
    description: { type: String, default: '', trim: true, maxlength: 1000 },
    estimatedDurationMinutes: { type: Number, default: 30, min: 5, max: 600 },
    actualTimeSpentMinutes: { type: Number, default: 0, min: 0, max: 2000 },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    dueDate: { type: Date, default: null },
    scheduledDate: { type: Date, default: null },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'cancelled'],
      default: 'pending',
    },
    completedAt: { type: Date, default: null },
    notes: { type: String, default: '', maxlength: 3000 },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'academic_tasks',
  },
);

AcademicTaskSchema.index({ userId: 1, status: 1, deletedAt: 1, dueDate: 1 });
AcademicTaskSchema.index({ userId: 1, subjectId: 1, deletedAt: 1 });
AcademicTaskSchema.index({ userId: 1, topicId: 1, deletedAt: 1 });

export const AcademicTaskModel: Model<IAcademicTask> =
  mongoose.models.AcademicTask ??
  mongoose.model<IAcademicTask>('AcademicTask', AcademicTaskSchema);
