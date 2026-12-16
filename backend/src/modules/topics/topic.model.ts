import mongoose, { Document, Model, Schema } from 'mongoose';

export type TopicDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type TopicStatus =
  | 'not_started'
  | 'learning'
  | 'needs_revision'
  | 'mastered';

export interface RevisionEntry {
  revisedAt: Date;
  summary: string;
}

export interface ITopic extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId;
  name: string;
  description: string;
  difficulty: TopicDifficulty;
  estimatedDurationMinutes: number;
  status: TopicStatus;
  masteryLevel: number;
  notes: string;
  revisionHistory: RevisionEntry[];
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const RevisionEntrySchema = new Schema<RevisionEntry>(
  {
    revisedAt: { type: Date, required: true, default: Date.now },
    summary: { type: String, required: true, trim: true, maxlength: 300 },
  },
  { _id: false },
);

const TopicSchema = new Schema<ITopic>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 600 },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'intermediate',
    },
    estimatedDurationMinutes: { type: Number, default: 45, min: 5, max: 1200 },
    status: {
      type: String,
      enum: ['not_started', 'learning', 'needs_revision', 'mastered'],
      default: 'not_started',
    },
    masteryLevel: { type: Number, default: 0, min: 0, max: 100 },
    notes: { type: String, default: '', maxlength: 5000 },
    revisionHistory: { type: [RevisionEntrySchema], default: [] },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'topics',
  },
);

TopicSchema.index({ userId: 1, subjectId: 1, deletedAt: 1, createdAt: 1 });
TopicSchema.index({ userId: 1, status: 1, deletedAt: 1 });

export const TopicModel: Model<ITopic> =
  mongoose.models.Topic ?? mongoose.model<ITopic>('Topic', TopicSchema);
