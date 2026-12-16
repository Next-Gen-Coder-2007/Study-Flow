import mongoose, { Document, Model, Schema } from 'mongoose';

export type StudyBlockStatus = 'scheduled' | 'completed' | 'skipped';

export interface IStudyBlock extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  date: string; // YYYY-MM-DD
  taskId: mongoose.Types.ObjectId | null;
  subjectId: mongoose.Types.ObjectId | null;
  topicId: mongoose.Types.ObjectId | null;
  title: string;
  startTime: Date;
  endTime: Date;
  estimatedMinutes: number;
  orderIndex: number;
  status: StudyBlockStatus;
  source: 'manual' | 'deterministic_engine' | 'ai_engine';
  createdAt: Date;
  updatedAt: Date;
}

const StudyBlockSchema = new Schema<IStudyBlock>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    taskId: { type: Schema.Types.ObjectId, ref: 'AcademicTask', default: null },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', default: null },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', default: null },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    estimatedMinutes: { type: Number, required: true, min: 5, max: 480 },
    orderIndex: { type: Number, required: true, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['scheduled', 'completed', 'skipped'],
      default: 'scheduled',
    },
    source: {
      type: String,
      enum: ['manual', 'deterministic_engine', 'ai_engine'],
      default: 'manual',
    },
  },
  {
    timestamps: true,
    collection: 'study_blocks',
  },
);

StudyBlockSchema.index({ userId: 1, date: 1, orderIndex: 1 });
StudyBlockSchema.index({ userId: 1, startTime: 1, endTime: 1 });

export const StudyBlockModel: Model<IStudyBlock> =
  mongoose.models.StudyBlock ??
  mongoose.model<IStudyBlock>('StudyBlock', StudyBlockSchema);
