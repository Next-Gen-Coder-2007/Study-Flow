import { z } from 'zod';

function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const UpdateMeSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine(isValidTimeZone, 'Invalid IANA timezone')
      .optional(),
    preferences: z
      .object({
        dailyStudyGoalMinutes: z.number().int().min(15).max(720).optional(),
        pomodoroFocusMinutes: z.number().int().min(10).max(120).optional(),
        pomodoroBreakMinutes: z.number().int().min(3).max(45).optional(),
        preferredStudyWindow: z
          .enum(['morning', 'afternoon', 'evening', 'flexible'])
          .optional(),
        theme: z.enum(['system', 'light', 'dark']).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const DeleteMeSchema = z
  .object({
    confirmEmail: z.string().trim().email().toLowerCase(),
  })
  .strict();

export type UpdateMeInput = z.infer<typeof UpdateMeSchema>;
export type DeleteMeInput = z.infer<typeof DeleteMeSchema>;
