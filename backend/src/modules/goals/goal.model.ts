import mongoose, { Document, Model, Schema } from 'mongoose';

export type GoalPeriodType = 'daily' | 'weekly';

export interface SubjectObjective {
  subjectId: mongoose.Types.ObjectId;
  objective: string;
  targetMinutes: number;
}

export interface IStudyGoal extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  periodType: GoalPeriodType;
  periodStart: string; // YYYY-MM-DD
  studyDurationTargetMinutes: number;
  taskCompletionTarget: number;
  selectedTopicIds: mongoose.Types.ObjectId[];
  personalObjectives: string[];
  topicsToCompleteTarget: number;
  problemsToSolveTarget: number;
  subjectObjectives: SubjectObjective[];
  createdAt: Date;
  updatedAt: Date;
}

const SubjectObjectiveSchema = new Schema<SubjectObjective>(
  {
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
    objective: { type: String, required: true, trim: true, maxlength: 200 },
    targetMinutes: { type: Number, default: 60, min: 0, max: 5000 },
  },
  { _id: false },
);

const StudyGoalSchema = new Schema<IStudyGoal>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    periodType: { type: String, enum: ['daily', 'weekly'], required: true },
    periodStart: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    studyDurationTargetMinutes: { type: Number, default: 120, min: 15, max: 5000 },
    taskCompletionTarget: { type: Number, default: 3, min: 0, max: 100 },
    selectedTopicIds: [{ type: Schema.Types.ObjectId, ref: 'Topic' }],
    personalObjectives: { type: [String], default: [] },
    topicsToCompleteTarget: { type: Number, default: 5, min: 0, max: 100 },
    problemsToSolveTarget: { type: Number, default: 20, min: 0, max: 1000 },
    subjectObjectives: { type: [SubjectObjectiveSchema], default: [] },
  },
  {
    timestamps: true,
    collection: 'study_goals',
  },
);

StudyGoalSchema.index(
  { userId: 1, periodType: 1, periodStart: -1 },
  { unique: true },
);

export const StudyGoalModel: Model<IStudyGoal> =
  mongoose.models.StudyGoal ??
  mongoose.model<IStudyGoal>('StudyGoal', StudyGoalSchema);
