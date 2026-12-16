import mongoose, { Document, Model, Schema } from 'mongoose';

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

export interface SrsState {
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  lapses: number;
  dueAt: Date;
}

export interface IFlashcard extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId | null;
  topicId: mongoose.Types.ObjectId | null;
  front: string;
  back: string;
  srsState: SrsState;
  isArchived: boolean;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IFlashcardReview extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  flashcardId: mongoose.Types.ObjectId;
  rating: SrsRating;
  reviewedAt: Date;
  idempotencyKey: string;
}

const SrsStateSchema = new Schema<SrsState>(
  {
    intervalDays: { type: Number, default: 0, min: 0, max: 365 },
    easeFactor: { type: Number, default: 2.5, min: 1.3 },
    repetitions: { type: Number, default: 0, min: 0 },
    lapses: { type: Number, default: 0, min: 0 },
    dueAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const FlashcardSchema = new Schema<IFlashcard>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', default: null },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', default: null },
    front: { type: String, required: true, trim: true, maxlength: 1000 },
    back: { type: String, required: true, trim: true, maxlength: 2000 },
    srsState: { type: SrsStateSchema, default: () => ({ dueAt: new Date() }) },
    isArchived: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'flashcards' },
);

FlashcardSchema.index({
  userId: 1,
  isArchived: 1,
  deletedAt: 1,
  'srsState.dueAt': 1,
});

const FlashcardReviewSchema = new Schema<IFlashcardReview>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    flashcardId: { type: Schema.Types.ObjectId, ref: 'Flashcard', required: true },
    rating: { type: String, enum: ['again', 'hard', 'good', 'easy'], required: true },
    reviewedAt: { type: Date, required: true, default: Date.now },
    idempotencyKey: { type: String, required: true, maxlength: 128 },
  },
  { timestamps: true, collection: 'flashcard_reviews' },
);

FlashcardReviewSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });
FlashcardReviewSchema.index({ userId: 1, reviewedAt: -1 });

export const FlashcardModel: Model<IFlashcard> =
  mongoose.models.Flashcard ??
  mongoose.model<IFlashcard>('Flashcard', FlashcardSchema);

export const FlashcardReviewModel: Model<IFlashcardReview> =
  mongoose.models.FlashcardReview ??
  mongoose.model<IFlashcardReview>('FlashcardReview', FlashcardReviewSchema);

/**
 * Pure SM-2 spaced repetition scheduler.
 */
export function computeNextSrsState(
  current: SrsState,
  rating: SrsRating,
  now = new Date(),
): SrsState {
  const qualityMap: Record<SrsRating, number> = {
    again: 1,
    hard: 3,
    good: 4,
    easy: 5,
  };
  const q = qualityMap[rating];
  let { intervalDays, easeFactor, repetitions, lapses } = current;

  if (q < 3) {
    repetitions = 0;
    lapses += 1;
    intervalDays = 1;
  } else {
    if (repetitions === 0) intervalDays = 1;
    else if (repetitions === 1) intervalDays = 6;
    else intervalDays = Math.round(intervalDays * easeFactor);
    repetitions += 1;
  }

  easeFactor = Math.max(
    1.3,
    Math.round((easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))) * 100) /
      100,
  );
  intervalDays = Math.min(365, Math.max(1, intervalDays));

  const dueAt = new Date(now.getTime() + intervalDays * 24 * 3600 * 1000);
  return { intervalDays, easeFactor, repetitions, lapses, dueAt };
}
