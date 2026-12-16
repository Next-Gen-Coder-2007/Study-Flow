import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IWeeklyReport extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  weekStartDate: string; // YYYY-MM-DD
  studyMinutes: number;
  completedTasksCount: number;
  subjectsCovered: string[];
  averageQuizAccuracy: number;
  strongTopics: string[];
  weakTopics: string[];
  improvementTrend: string;
  headline: string;
  insights: string[];
  nextWeekPriorities: string[];
  createdAt: Date;
  updatedAt: Date;
}

const WeeklyReportSchema = new Schema<IWeeklyReport>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    weekStartDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    studyMinutes: { type: Number, default: 0 },
    completedTasksCount: { type: Number, default: 0 },
    subjectsCovered: { type: [String], default: [] },
    averageQuizAccuracy: { type: Number, default: 0 },
    strongTopics: { type: [String], default: [] },
    weakTopics: { type: [String], default: [] },
    improvementTrend: { type: String, default: '' },
    headline: { type: String, default: '' },
    insights: { type: [String], default: [] },
    nextWeekPriorities: { type: [String], default: [] },
  },
  { timestamps: true, collection: 'weekly_reports' },
);

WeeklyReportSchema.index({ userId: 1, weekStartDate: -1 }, { unique: true });

export const WeeklyReportModel: Model<IWeeklyReport> =
  mongoose.models.WeeklyReport ??
  mongoose.model<IWeeklyReport>('WeeklyReport', WeeklyReportSchema);
