import { z } from 'zod';
import {
  IsoDateOnlySchema,
  ObjectIdSchema,
  PaginationQuerySchema,
} from '../../shared/validation/common';

export const GoalParamsSchema = z.object({ id: ObjectIdSchema }).strict();

export const ListGoalsQuerySchema = PaginationQuerySchema.extend({
  periodType: z.enum(['daily', 'weekly']).optional(),
  periodStart: IsoDateOnlySchema.optional(),
}).strict();

const SubjectObjectiveInputSchema = z
  .object({
    subjectId: ObjectIdSchema,
    objective: z.string().trim().min(1).max(200),
    targetMinutes: z.number().int().min(0).max(5000).default(60),
  })
  .strict();

export const UpsertGoalSchema = z
  .object({
    periodType: z.enum(['daily', 'weekly']),
    periodStart: IsoDateOnlySchema,
    studyDurationTargetMinutes: z.number().int().min(15).max(5000).default(120),
    taskCompletionTarget: z.number().int().min(0).max(100).default(3),
    selectedTopicIds: z.array(ObjectIdSchema).max(50).default([]),
    personalObjectives: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
    topicsToCompleteTarget: z.number().int().min(0).max(100).default(5),
    problemsToSolveTarget: z.number().int().min(0).max(1000).default(20),
    subjectObjectives: z.array(SubjectObjectiveInputSchema).max(20).default([]),
  })
  .strict();

export type ListGoalsQuery = z.infer<typeof ListGoalsQuerySchema>;
export type UpsertGoalInput = z.infer<typeof UpsertGoalSchema>;
