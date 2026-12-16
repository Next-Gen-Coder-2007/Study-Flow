import { z } from 'zod';
import { QuizQuestion } from './quiz.model';

export const GeneratedQuestionSchema = z.object({
  questionId: z.string().min(1),
  type: z.enum([
    'single_mcq',
    'multi_mcq',
    'true_false',
    'fill_blank',
    'short_theory',
    'long_theory',
    'numerical',
    'equation',
    'derivation',
    'programming',
    'code_output',
    'debugging',
    'application',
    'case_study',
  ]),
  topicId: z.string().nullable().default(null),
  topicName: z.string().default('General'),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  prompt: z.string().min(5),
  hint: z.string().default(''),
  options: z.array(z.string()).default([]),
  correctOptionIndices: z.array(z.number().int().min(0)).default([]),
  expectedText: z.string().default(''),
  expectedValue: z.number().nullable().default(null),
  unit: z.string().default(''),
  tolerance: z.number().min(0).default(0.01),
  rubric: z
    .array(z.object({ criterion: z.string(), maxPoints: z.number().min(1) }))
    .default([]),
  starterCode: z.string().default(''),
  language: z.string().default('javascript'),
  testCases: z
    .array(
      z.object({
        input: z.string().default(''),
        expectedOutput: z.string(),
        isHidden: z.boolean().default(false),
      }),
    )
    .default([]),
  explanation: z.string().min(1),
  maxPoints: z.number().int().min(1).default(1),
});

export function validateGeneratedQuestions(rawQuestions: unknown[]): QuizQuestion[] {
  const valid: QuizQuestion[] = [];

  for (const item of rawQuestions) {
    const parsed = GeneratedQuestionSchema.safeParse(item);
    if (!parsed.success) continue;
    const q = parsed.data;

    if (q.type === 'single_mcq' || q.type === 'true_false') {
      if (q.options.length < 2) continue;
      if (q.correctOptionIndices.length !== 1) continue;
      const idx = q.correctOptionIndices[0]!;
      if (idx < 0 || idx >= q.options.length) continue;
    } else if (q.type === 'multi_mcq') {
      if (q.options.length < 2) continue;
      if (q.correctOptionIndices.length === 0) continue;
      if (q.correctOptionIndices.some((i) => i < 0 || i >= q.options.length)) continue;
    } else if (q.type === 'numerical') {
      if (q.expectedValue === null || !Number.isFinite(q.expectedValue)) continue;
    } else if (q.type === 'programming' || q.type === 'debugging') {
      if (q.testCases.length === 0) continue;
    }

    valid.push(q);
  }

  return valid;
}
