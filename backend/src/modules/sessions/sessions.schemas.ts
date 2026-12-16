import { z } from 'zod';
import {
  ObjectIdSchema,
  PaginationQuerySchema,
} from '../../shared/validation/common';

export const SessionParamsSchema = z.object({ id: ObjectIdSchema }).strict();

export const ListSessionsQuerySchema = PaginationQuerySchema.extend({
  subjectId: ObjectIdSchema.optional(),
  status: z.enum(['active', 'paused', 'completed', 'cancelled']).optional(),
}).strict();

export const StartSessionSchema = z
  .object({
    mode: z
      .enum(['pomodoro', 'stopwatch', 'custom', 'open_focus'])
      .default('pomodoro'),
    subjectId: ObjectIdSchema.nullable().optional(),
    topicId: ObjectIdSchema.nullable().optional(),
    taskId: ObjectIdSchema.nullable().optional(),
    targetFocusMinutes: z.number().int().min(1).max(480).nullable().optional(),
    targetBreakMinutes: z.number().int().min(1).max(120).nullable().optional(),
    notes: z.string().max(3000).default(''),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const SwitchPhaseSchema = z
  .object({
    phase: z.enum(['focus', 'break']),
  })
  .strict();

export const InterruptSessionSchema = z
  .object({
    reason: z.string().trim().min(1).max(200).default('distraction'),
  })
  .strict();

export const FinishSessionSchema = z
  .object({
    notes: z.string().max(3000).optional(),
  })
  .strict();

export type ListSessionsQuery = z.infer<typeof ListSessionsQuerySchema>;
export type StartSessionInput = z.infer<typeof StartSessionSchema>;
export type FinishSessionInput = z.infer<typeof FinishSessionSchema>;
