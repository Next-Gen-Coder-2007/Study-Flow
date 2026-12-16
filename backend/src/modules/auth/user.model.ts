import mongoose, { Document, Model, Schema } from 'mongoose';

export type ThemePreference = 'light' | 'dark' | 'system';
export type StudyWindow = 'morning' | 'afternoon' | 'evening' | 'flexible';

export interface UserPreferences {
  dailyStudyGoalMinutes: number;
  pomodoroFocusMinutes: number;
  pomodoroBreakMinutes: number;
  preferredStudyWindow: StudyWindow;
  theme: ThemePreference;
}

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  timezone: string;
  avatarUrl: string | null;
  preferences: UserPreferences;
  googleCalendarConnected: boolean;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const UserPreferencesSchema = new Schema<UserPreferences>(
  {
    dailyStudyGoalMinutes: { type: Number, default: 120, min: 15, max: 720 },
    pomodoroFocusMinutes: { type: Number, default: 25, min: 10, max: 120 },
    pomodoroBreakMinutes: { type: Number, default: 5, min: 3, max: 45 },
    preferredStudyWindow: {
      type: String,
      enum: ['morning', 'afternoon', 'evening', 'flexible'],
      default: 'flexible',
    },
    theme: {
      type: String,
      enum: ['light', 'dark', 'system'],
      default: 'light',
    },
  },
  { _id: false },
);

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    passwordHash: { type: String, required: true, select: false },
    timezone: { type: String, default: 'UTC', maxlength: 64 },
    avatarUrl: { type: String, default: null },
    preferences: { type: UserPreferencesSchema, default: () => ({}) },
    googleCalendarConnected: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'users',
  },
);

UserSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null } },
);

export const UserModel: Model<IUser> =
  mongoose.models.User ?? mongoose.model<IUser>('User', UserSchema);
