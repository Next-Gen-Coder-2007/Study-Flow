import mongoose, { Document, Model, Schema } from 'mongoose';

export type SessionMode = 'pomodoro' | 'stopwatch' | 'custom' | 'open_focus';
export type SessionStatus = 'active' | 'paused' | 'completed' | 'cancelled';
export type SessionPhase = 'focus' | 'break';

export interface InterruptionEntry {
  occurredAt: Date;
  reason: string;
}

export interface IStudySession extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId | null;
  topicId: mongoose.Types.ObjectId | null;
  taskId: mongoose.Types.ObjectId | null;
  mode: SessionMode;
  status: SessionStatus;
  currentPhase: SessionPhase;
  targetFocusMinutes: number | null;
  targetBreakMinutes: number | null;
  startedAt: Date;
  phaseStartedAt: Date;
  pausedAt: Date | null;
  endedAt: Date | null;
  accumulatedFocusMs: number;
  accumulatedBreakMs: number;
  durationMinutes: number; // Actual focus minutes (authoritative)
  breakDurationMinutes: number;
  notes: string;
  interruptionsCount: number;
  interruptions: InterruptionEntry[];
  idempotencyKey: string;
  createdAt: Date;
  updatedAt: Date;
}

const InterruptionSchema = new Schema<InterruptionEntry>(
  {
    occurredAt: { type: Date, required: true, default: Date.now },
    reason: { type: String, default: 'distraction', trim: true, maxlength: 200 },
  },
  { _id: false },
);

const StudySessionSchema = new Schema<IStudySession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', default: null },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', default: null },
    taskId: { type: Schema.Types.ObjectId, ref: 'AcademicTask', default: null },
    mode: {
      type: String,
      enum: ['pomodoro', 'stopwatch', 'custom', 'open_focus'],
      default: 'pomodoro',
    },
    status: {
      type: String,
      enum: ['active', 'paused', 'completed', 'cancelled'],
      default: 'active',
    },
    currentPhase: {
      type: String,
      enum: ['focus', 'break'],
      default: 'focus',
    },
    targetFocusMinutes: { type: Number, default: 25, min: 1, max: 480 },
    targetBreakMinutes: { type: Number, default: 5, min: 1, max: 120 },
    startedAt: { type: Date, required: true },
    phaseStartedAt: { type: Date, required: true, default: Date.now },
    pausedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    accumulatedFocusMs: { type: Number, default: 0, min: 0 },
    accumulatedBreakMs: { type: Number, default: 0, min: 0 },
    durationMinutes: { type: Number, default: 0, min: 0, max: 960 },
    breakDurationMinutes: { type: Number, default: 0, min: 0, max: 480 },
    notes: { type: String, default: '', maxlength: 3000 },
    interruptionsCount: { type: Number, default: 0, min: 0 },
    interruptions: { type: [InterruptionSchema], default: [] },
    idempotencyKey: { type: String, required: true, maxlength: 128 },
  },
  {
    timestamps: true,
    collection: 'study_sessions',
  },
);

StudySessionSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });
// Enforce at most ONE active or paused session per user at the database level
StudySessionSchema.index(
  { userId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['active', 'paused'] } },
  },
);
StudySessionSchema.index({ userId: 1, startedAt: -1 });

export const StudySessionModel: Model<IStudySession> =
  mongoose.models.StudySession ??
  mongoose.model<IStudySession>('StudySession', StudySessionSchema);
