import mongoose, { Document, Model, Schema } from 'mongoose';

export type CalendarEventOrigin = 'external_personal' | 'studyflow_created';

export interface ICalendarEvent extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  externalEventId: string;
  origin: CalendarEventOrigin;
  title: string;
  description: string;
  startTime: Date;
  endTime: Date;
  isAllDay: boolean;
  studyBlockId: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const CalendarEventSchema = new Schema<ICalendarEvent>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    externalEventId: { type: String, required: true, maxlength: 256 },
    origin: {
      type: String,
      enum: ['external_personal', 'studyflow_created'],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 250 },
    description: { type: String, default: '', maxlength: 2000 },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    isAllDay: { type: Boolean, default: false },
    studyBlockId: { type: Schema.Types.ObjectId, ref: 'StudyBlock', default: null },
  },
  {
    timestamps: true,
    collection: 'calendar_events_cache',
  },
);

CalendarEventSchema.index({ userId: 1, externalEventId: 1 }, { unique: true });
CalendarEventSchema.index({ userId: 1, startTime: 1, endTime: 1 });

export const CalendarEventModel: Model<ICalendarEvent> =
  mongoose.models.CalendarEvent ??
  mongoose.model<ICalendarEvent>('CalendarEvent', CalendarEventSchema);
