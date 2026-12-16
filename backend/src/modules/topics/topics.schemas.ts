import { z } from 'zod';
import {
  ObjectIdSchema,
  PaginationQuerySchema,
} from '../../shared/validation/common';

export const TopicParamsSchema = z.object({ id: ObjectIdSchema }).strict();

export const ListTopicsQuerySchema = PaginationQuerySchema.extend({
  subjectId: ObjectIdSchema.optional(),
  search: z.string().trim().max(100).optional(),
  status: z
    .enum(['not_started', 'learning', 'needs_revision', 'mastered'])
    .optional(),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  sortBy: z
    .enum(['name', 'masteryLevel', 'estimatedDurationMinutes', 'createdAt'])
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
}).strict();

export const CreateTopicSchema = z
  .object({
    subjectId: ObjectIdSchema,
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(600).default(''),
    difficulty: z
      .enum(['beginner', 'intermediate', 'advanced'])
      .default('intermediate'),
    estimatedDurationMinutes: z.number().int().min(5).max(1200).default(45),
    status: z
      .enum(['not_started', 'learning', 'needs_revision', 'mastered'])
      .default('not_started'),
    masteryLevel: z.number().min(0).max(100).default(0),
    notes: z.string().max(5000).default(''),
  })
  .strict();

export const UpdateTopicSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(600).optional(),
    difficulty: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
    estimatedDurationMinutes: z.number().int().min(5).max(1200).optional(),
    status: z
      .enum(['not_started', 'learning', 'needs_revision', 'mastered'])
      .optional(),
    masteryLevel: z.number().min(0).max(100).optional(),
    notes: z.string().max(5000).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one field must be provided',
  });

export const AddRevisionSchema = z
  .object({
    summary: z.string().trim().min(1).max(300),
    revisedAt: z.string().datetime({ offset: true }).optional(),
  })
  .strict();

export type ListTopicsQuery = z.infer<typeof ListTopicsQuerySchema>;
export type CreateTopicInput = z.infer<typeof CreateTopicSchema>;
export type UpdateTopicInput = z.infer<typeof UpdateTopicSchema>;
export type AddRevisionInput = z.infer<typeof AddRevisionSchema>;
