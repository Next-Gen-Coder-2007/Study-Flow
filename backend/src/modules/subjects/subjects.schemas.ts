import { z } from 'zod';
import {
  IsoDateTimeNullableSchema,
  ObjectIdSchema,
  PaginationQuerySchema,
} from '../../shared/validation/common';

export const SubjectParamsSchema = z.object({ id: ObjectIdSchema }).strict();

export const ListSubjectsQuerySchema = PaginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(60).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  sortBy: z
    .enum(['name', 'priority', 'targetCompletionDate', 'createdAt'])
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
}).strict();

export const CreateSubjectSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(500).default(''),
    color: z.string().trim().max(20).default('#4F46E5'),
    icon: z.string().trim().max(40).default('book-open'),
    category: z.string().trim().min(1).max(60).default('General'),
    targetCompletionDate: IsoDateTimeNullableSchema,
    priority: z.enum(['low', 'medium', 'high']).default('medium'),
  })
  .strict();

export const UpdateSubjectSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(500).optional(),
    color: z.string().trim().max(20).optional(),
    icon: z.string().trim().max(40).optional(),
    category: z.string().trim().min(1).max(60).optional(),
    targetCompletionDate: IsoDateTimeNullableSchema,
    priority: z.enum(['low', 'medium', 'high']).optional(),
    isArchived: z.boolean().optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one field must be provided',
  });

export type ListSubjectsQuery = z.infer<typeof ListSubjectsQuerySchema>;
export type CreateSubjectInput = z.infer<typeof CreateSubjectSchema>;
export type UpdateSubjectInput = z.infer<typeof UpdateSubjectSchema>;
