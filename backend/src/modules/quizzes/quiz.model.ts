import mongoose, { Document, Model, Schema } from 'mongoose';

export type QuestionType =
  | 'single_mcq'
  | 'multi_mcq'
  | 'true_false'
  | 'fill_blank'
  | 'short_theory'
  | 'long_theory'
  | 'numerical'
  | 'equation'
  | 'derivation'
  | 'programming'
  | 'code_output'
  | 'debugging'
  | 'application'
  | 'case_study';

export type QuizDifficulty = 'easy' | 'medium' | 'hard' | 'mixed' | 'adaptive';
export type QuizMode = 'practice' | 'examination' | 'adaptive' | 'revision';

export interface RubricCriterion {
  criterion: string;
  maxPoints: number;
}

export interface CodeTestCase {
  input: string;
  expectedOutput: string;
  isHidden: boolean;
}

export interface QuizQuestion {
  questionId: string;
  type: QuestionType;
  topicId: string | null;
  topicName: string;
  difficulty: 'easy' | 'medium' | 'hard';
  prompt: string;
  hint: string;
  options: string[];
  correctOptionIndices: number[];
  expectedText: string;
  expectedValue: number | null;
  unit: string;
  tolerance: number;
  rubric: RubricCriterion[];
  starterCode: string;
  language: string;
  testCases: CodeTestCase[];
  explanation: string;
  maxPoints: number;
}

export interface IQuiz extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId;
  topicIds: mongoose.Types.ObjectId[];
  title: string;
  mode: QuizMode;
  difficulty: QuizDifficulty;
  timed: boolean;
  timeLimitMinutes: number | null;
  customInstructions: string;
  questions: QuizQuestion[];
  createdAt: Date;
  updatedAt: Date;
}

const RubricSchema = new Schema<RubricCriterion>(
  {
    criterion: { type: String, required: true },
    maxPoints: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const TestCaseSchema = new Schema<CodeTestCase>(
  {
    input: { type: String, default: '' },
    expectedOutput: { type: String, required: true },
    isHidden: { type: Boolean, default: false },
  },
  { _id: false },
);

const QuizQuestionSchema = new Schema<QuizQuestion>(
  {
    questionId: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'single_mcq',
        'multi_mcq',
        'true_false',
        'fill_blank',
        'short_theory',
        'long_theory',
        'numerical',
        'equation',
        'derivation',
        'programming',
        'code_output',
        'debugging',
        'application',
        'case_study',
      ],
      required: true,
    },
    topicId: { type: String, default: null },
    topicName: { type: String, default: 'General' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
    prompt: { type: String, required: true },
    hint: { type: String, default: '' },
    options: { type: [String], default: [] },
    correctOptionIndices: { type: [Number], default: [] },
    expectedText: { type: String, default: '' },
    expectedValue: { type: Number, default: null },
    unit: { type: String, default: '' },
    tolerance: { type: Number, default: 0.01 },
    rubric: { type: [RubricSchema], default: [] },
    starterCode: { type: String, default: '' },
    language: { type: String, default: 'javascript' },
    testCases: { type: [TestCaseSchema], default: [] },
    explanation: { type: String, default: '' },
    maxPoints: { type: Number, default: 1, min: 1 },
  },
  { _id: false },
);

const QuizSchema = new Schema<IQuiz>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
    topicIds: [{ type: Schema.Types.ObjectId, ref: 'Topic' }],
    title: { type: String, required: true, trim: true, maxlength: 160 },
    mode: {
      type: String,
      enum: ['practice', 'examination', 'adaptive', 'revision'],
      default: 'practice',
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard', 'mixed', 'adaptive'],
      default: 'mixed',
    },
    timed: { type: Boolean, default: false },
    timeLimitMinutes: { type: Number, default: null },
    customInstructions: { type: String, default: '', maxlength: 500 },
    questions: { type: [QuizQuestionSchema], required: true },
  },
  {
    timestamps: true,
    collection: 'quizzes',
  },
);

QuizSchema.index({ userId: 1, subjectId: 1, createdAt: -1 });

export const QuizModel: Model<IQuiz> =
  mongoose.models.Quiz ?? mongoose.model<IQuiz>('Quiz', QuizSchema);
