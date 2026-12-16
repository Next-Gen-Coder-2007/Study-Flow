import mongoose, { Document, Model, Schema } from 'mongoose';

export type NotificationType =
  | 'study_reminder'
  | 'deadline_reminder'
  | 'missed_session'
  | 'daily_goal_reminder'
  | 'revision_reminder'
  | 'weekly_review'
  | 'timer_completion'
  | 'calendar_conflict';

export interface INotificationPreference extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  pushEnabled: boolean;
  emailEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string; // HH:mm
  quietHoursEnd: string; // HH:mm
  enabledTypes: Record<NotificationType, boolean>;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationPreferenceSchema = new Schema<INotificationPreference>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    pushEnabled: { type: Boolean, default: true },
    emailEnabled: { type: Boolean, default: true },
    quietHoursEnabled: { type: Boolean, default: false },
    quietHoursStart: { type: String, default: '22:00', match: /^\d{2}:\d{2}$/ },
    quietHoursEnd: { type: String, default: '07:00', match: /^\d{2}:\d{2}$/ },
    enabledTypes: {
      study_reminder: { type: Boolean, default: true },
      deadline_reminder: { type: Boolean, default: true },
      missed_session: { type: Boolean, default: true },
      daily_goal_reminder: { type: Boolean, default: true },
      revision_reminder: { type: Boolean, default: true },
      weekly_review: { type: Boolean, default: true },
      timer_completion: { type: Boolean, default: true },
      calendar_conflict: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true,
    collection: 'notification_preferences',
  },
);

NotificationPreferenceSchema.index({ userId: 1 }, { unique: true });

export const NotificationPreferenceModel: Model<INotificationPreference> =
  mongoose.models.NotificationPreference ??
  mongoose.model<INotificationPreference>(
    'NotificationPreference',
    NotificationPreferenceSchema,
  );
