import { z } from 'zod';
import {
  IsoDateTimeNullableSchema,
  ObjectIdSchema,
  PaginationQuerySchema,
} from '../../shared/validation/common';

export const TaskParamsSchema = z.object({ id: ObjectIdSchema }).strict();

export const ListTasksQuerySchema = PaginationQuerySchema.extend({
  subjectId: ObjectIdSchema.optional(),
  topicId: ObjectIdSchema.optional(),
  status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  search: z.string().trim().max(100).optional(),
  sortBy: z
    .enum(['dueDate', 'scheduledDate', 'priority', 'createdAt', 'title'])
    .default('dueDate'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
}).strict();

export const CreateTaskSchema = z
  .object({
    subjectId: ObjectIdSchema,
    topicId: ObjectIdSchema.nullable().optional(),
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(1000).default(''),
    estimatedDurationMinutes: z.number().int().min(5).max(600).default(30),
    actualTimeSpentMinutes: z.number().int().min(0).max(2000).default(0),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
    dueDate: IsoDateTimeNullableSchema,
    scheduledDate: IsoDateTimeNullableSchema,
    status: z
      .enum(['pending', 'in_progress', 'completed', 'cancelled'])
      .default('pending'),
    notes: z.string().max(3000).default(''),
  })
  .strict();

export const UpdateTaskSchema = z
  .object({
    subjectId: ObjectIdSchema.optional(),
    topicId: ObjectIdSchema.nullable().optional(),
    title: z.string().trim().min(1).max(160).optional(),
    description: z.string().trim().max(1000).optional(),
    estimatedDurationMinutes: z.number().int().min(5).max(600).optional(),
    actualTimeSpentMinutes: z.number().int().min(0).max(2000).optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
    dueDate: IsoDateTimeNullableSchema,
    scheduledDate: IsoDateTimeNullableSchema,
    status: z
      .enum(['pending', 'in_progress', 'completed', 'cancelled'])
      .optional(),
    notes: z.string().max(3000).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one field must be provided',
  });

export type ListTasksQuery = z.infer<typeof ListTasksQuerySchema>;
export type CreateTaskInput = z.infer<typeof CreateTaskSchema>;
export type UpdateTaskInput = z.infer<typeof UpdateTaskSchema>;
