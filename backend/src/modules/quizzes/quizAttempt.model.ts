import mongoose, { Document, Model, Schema } from 'mongoose';
import { QuestionType } from './quiz.model';

export interface EvaluatedAnswerRecord {
  questionId: string;
  type: QuestionType;
  topicId: string | null;
  topicName: string;
  difficulty: 'easy' | 'medium' | 'hard';
  selectedOptionIndices: number[];
  textAnswer: string;
  skipped: boolean;
  isCorrect: boolean;
  pointsEarned: number;
  maxPoints: number;
  feedback: string;
  missingPoints: string[];
  explanation: string;
  aiConfidence: number | null;
}

export interface IQuizAttempt extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  quizId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId;
  startedAt: Date;
  submittedAt: Date | null;
  timeTakenSeconds: number;
  status: 'in_progress' | 'submitted';
  totalScore: number;
  maxScore: number;
  accuracyPercent: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  answers: EvaluatedAnswerRecord[];
  recommendedNextSteps: string[];
  createdAt: Date;
  updatedAt: Date;
}

const EvaluatedAnswerSchema = new Schema<EvaluatedAnswerRecord>(
  {
    questionId: { type: String, required: true },
    type: { type: String, required: true },
    topicId: { type: String, default: null },
    topicName: { type: String, default: 'General' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
    selectedOptionIndices: { type: [Number], default: [] },
    textAnswer: { type: String, default: '' },
    skipped: { type: Boolean, default: false },
    isCorrect: { type: Boolean, default: false },
    pointsEarned: { type: Number, default: 0 },
    maxPoints: { type: Number, default: 1 },
    feedback: { type: String, default: '' },
    missingPoints: { type: [String], default: [] },
    explanation: { type: String, default: '' },
    aiConfidence: { type: Number, default: null },
  },
  { _id: false },
);

const QuizAttemptSchema = new Schema<IQuizAttempt>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    quizId: { type: Schema.Types.ObjectId, ref: 'Quiz', required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
    startedAt: { type: Date, required: true, default: Date.now },
    submittedAt: { type: Date, default: null },
    timeTakenSeconds: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['in_progress', 'submitted'],
      default: 'in_progress',
    },
    totalScore: { type: Number, default: 0 },
    maxScore: { type: Number, default: 0 },
    accuracyPercent: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    incorrectCount: { type: Number, default: 0 },
    skippedCount: { type: Number, default: 0 },
    answers: { type: [EvaluatedAnswerSchema], default: [] },
    recommendedNextSteps: { type: [String], default: [] },
  },
  {
    timestamps: true,
    collection: 'quiz_attempts',
  },
);

QuizAttemptSchema.index({ userId: 1, subjectId: 1, submittedAt: -1 });
QuizAttemptSchema.index({ userId: 1, quizId: 1, createdAt: -1 });

export const QuizAttemptModel: Model<IQuizAttempt> =
  mongoose.models.QuizAttempt ??
  mongoose.model<IQuizAttempt>('QuizAttempt', QuizAttemptSchema);
