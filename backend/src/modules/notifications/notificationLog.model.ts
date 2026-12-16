import mongoose, { Document, Model, Schema } from 'mongoose';
import { NotificationType } from './notificationPreference.model';

export type NotificationStatus =
  | 'scheduled'
  | 'sent'
  | 'suppressed_quiet_hours'
  | 'suppressed_preference'
  | 'failed';

export interface INotificationLog extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  dataRoute: string | null;
  status: NotificationStatus;
  scheduledFor: Date;
  deliveredAt: Date | null;
  readAt: Date | null;
  idempotencyKey: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IDeviceToken extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  expoPushToken: string;
  platform: 'ios' | 'android' | 'web';
  createdAt: Date;
  updatedAt: Date;
}

const NotificationLogSchema = new Schema<INotificationLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: [
        'study_reminder',
        'deadline_reminder',
        'missed_session',
        'daily_goal_reminder',
        'revision_reminder',
        'weekly_review',
        'timer_completion',
        'calendar_conflict',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    body: { type: String, required: true, trim: true, maxlength: 500 },
    dataRoute: { type: String, default: null, maxlength: 200 },
    status: {
      type: String,
      enum: [
        'scheduled',
        'sent',
        'suppressed_quiet_hours',
        'suppressed_preference',
        'failed',
      ],
      default: 'scheduled',
    },
    scheduledFor: { type: Date, required: true, default: Date.now },
    deliveredAt: { type: Date, default: null },
    readAt: { type: Date, default: null },
    idempotencyKey: { type: String, required: true, maxlength: 128 },
  },
  {
    timestamps: true,
    collection: 'notification_logs',
  },
);

NotificationLogSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });
NotificationLogSchema.index({ userId: 1, createdAt: -1 });
NotificationLogSchema.index({ status: 1, scheduledFor: 1 });

const DeviceTokenSchema = new Schema<IDeviceToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    expoPushToken: { type: String, required: true, maxlength: 256 },
    platform: { type: String, enum: ['ios', 'android', 'web'], default: 'android' },
  },
  {
    timestamps: true,
    collection: 'device_tokens',
  },
);

DeviceTokenSchema.index({ userId: 1, expoPushToken: 1 }, { unique: true });

export const NotificationLogModel: Model<INotificationLog> =
  mongoose.models.NotificationLog ??
  mongoose.model<INotificationLog>('NotificationLog', NotificationLogSchema);

export const DeviceTokenModel: Model<IDeviceToken> =
  mongoose.models.DeviceToken ??
  mongoose.model<IDeviceToken>('DeviceToken', DeviceTokenSchema);
