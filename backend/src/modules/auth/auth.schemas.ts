import { z } from 'zod';

const PasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[0-9]/, 'Password must include a digit');

export const RegisterSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().toLowerCase().max(254),
    password: PasswordSchema,
    timezone: z.string().trim().min(1).max(64).default('UTC'),
  })
  .strict();

export const LoginSchema = z
  .object({
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(1).max(128),
    deviceId: z.string().trim().max(128).optional(),
  })
  .strict();

export const RefreshSchema = z
  .object({
    refreshToken: z.string().min(20).max(512),
  })
  .strict();

export const LogoutSchema = z
  .object({
    refreshToken: z.string().min(20).max(512).optional(),
    allDevices: z.boolean().default(false),
  })
  .strict();

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type RefreshInput = z.infer<typeof RefreshSchema>;
export type LogoutInput = z.infer<typeof LogoutSchema>;
