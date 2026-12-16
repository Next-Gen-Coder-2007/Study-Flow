import { z } from 'zod';

export type ThemePreference = 'light' | 'dark' | 'system';
export type StudyWindow = 'morning' | 'afternoon' | 'evening' | 'flexible';

export interface UserPreferences {
  dailyStudyGoalMinutes: number;
  pomodoroFocusMinutes: number;
  pomodoroBreakMinutes: number;
  preferredStudyWindow: StudyWindow;
  theme: ThemePreference;
}

export interface UserProfileDTO {
  id: string;
  name: string;
  email: string;
  timezone: string;
  avatarUrl: string | null;
  preferences: UserPreferences;
  googleCalendarConnected: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokensDTO {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResultDTO {
  user: UserProfileDTO;
  tokens: AuthTokensDTO;
}

export const LoginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const RegisterFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Include at least one uppercase letter')
    .regex(/[a-z]/, 'Include at least one lowercase letter')
    .regex(/[0-9]/, 'Include at least one digit'),
});
