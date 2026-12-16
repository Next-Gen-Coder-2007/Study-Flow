import mongoose, { Document, Model, Schema } from 'mongoose';

export type CalendarConnectionStatus =
  | 'connected'
  | 'needs_reauth'
  | 'disconnected';

export interface ICalendarIntegration extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  provider: 'google';
  status: CalendarConnectionStatus;
  externalEmail: string | null;
  accessTokenEncrypted: string | null;
  refreshTokenEncrypted: string | null;
  tokenExpiresAt: Date | null;
  syncToken: string | null;
  lastSyncedAt: Date | null;
  lastError: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const CalendarIntegrationSchema = new Schema<ICalendarIntegration>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    provider: { type: String, enum: ['google'], default: 'google' },
    status: {
      type: String,
      enum: ['connected', 'needs_reauth', 'disconnected'],
      default: 'disconnected',
    },
    externalEmail: { type: String, default: null },
    accessTokenEncrypted: { type: String, default: null, select: false },
    refreshTokenEncrypted: { type: String, default: null, select: false },
    tokenExpiresAt: { type: Date, default: null },
    syncToken: { type: String, default: null, select: false },
    lastSyncedAt: { type: Date, default: null },
    lastError: { type: String, default: null, maxlength: 500 },
  },
  {
    timestamps: true,
    collection: 'calendar_integrations',
  },
);

CalendarIntegrationSchema.index({ userId: 1, provider: 1 }, { unique: true });

export const CalendarIntegrationModel: Model<ICalendarIntegration> =
  mongoose.models.CalendarIntegration ??
  mongoose.model<ICalendarIntegration>(
    'CalendarIntegration',
    CalendarIntegrationSchema,
  );
