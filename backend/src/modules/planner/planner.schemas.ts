import { z } from 'zod';
import {
  IsoDateOnlySchema,
  ObjectIdSchema,
} from '../../shared/validation/common';

export const BlockParamsSchema = z.object({ id: ObjectIdSchema }).strict();

export const DailyPlannerQuerySchema = z
  .object({
    date: IsoDateOnlySchema.optional(),
  })
  .strict();

export const GenerateDailyPlanSchema = z
  .object({
    date: IsoDateOnlySchema,
  })
  .strict();

export const CreateBlockSchema = z
  .object({
    date: IsoDateOnlySchema,
    taskId: ObjectIdSchema.nullable().optional(),
    subjectId: ObjectIdSchema.nullable().optional(),
    topicId: ObjectIdSchema.nullable().optional(),
    title: z.string().trim().min(1).max(160),
    startTime: z.string().datetime({ offset: true }),
    endTime: z.string().datetime({ offset: true }),
  })
  .strict();

export const UpdateBlockSchema = z
  .object({
    date: IsoDateOnlySchema.optional(),
    title: z.string().trim().min(1).max(160).optional(),
    subjectId: ObjectIdSchema.nullable().optional(),
    startTime: z.string().datetime({ offset: true }).optional(),
    endTime: z.string().datetime({ offset: true }).optional(),
    orderIndex: z.number().int().min(0).max(500).optional(),
    status: z.enum(['scheduled', 'completed', 'skipped']).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one field must be provided',
  });

export const WeeklyPlannerQuerySchema = z
  .object({
    weekStart: IsoDateOnlySchema.optional(),
  })
  .strict();

export type CreateBlockInput = z.infer<typeof CreateBlockSchema>;
export type UpdateBlockInput = z.infer<typeof UpdateBlockSchema>;
