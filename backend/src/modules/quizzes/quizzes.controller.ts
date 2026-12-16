import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { UnauthorizedError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import { ObjectIdSchema } from '../../shared/validation/common';
import {
  checkPracticeQuestion,
  generateQuiz,
  getQuizAttemptResult,
  getQuizById,
  listQuizzes,
  startQuizAttempt,
  submitQuizAttempt,
} from './quizzes.service';

export const QuizParamsSchema = z.object({ id: ObjectIdSchema }).strict();

const QuestionTypeEnum = z.enum([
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
]);

export const GenerateQuizSchema = z
  .object({
    subjectId: ObjectIdSchema,
    topicIds: z.array(ObjectIdSchema).max(10).default([]),
    count: z.number().int().min(1).max(30).default(5),
    difficulty: z
      .enum(['easy', 'medium', 'hard', 'mixed', 'adaptive'])
      .default('mixed'),
    questionTypes: z
      .array(QuestionTypeEnum)
      .min(1)
      .default(['single_mcq', 'short_theory', 'numerical']),
    timed: z.boolean().default(false),
    timeLimitMinutes: z.number().int().min(1).max(180).nullable().optional(),
    mode: z
      .enum(['practice', 'examination', 'adaptive', 'revision'])
      .default('practice'),
    customInstructions: z.string().max(500).optional(),
  })
  .strict();

export const CheckQuestionSchema = z
  .object({
    questionId: z.string().min(1),
    selectedOptionIndices: z.array(z.number().int().min(0)).optional(),
    textAnswer: z.string().max(10000).optional(),
  })
  .strict();

export const SubmitAttemptSchema = z
  .object({
    timeTakenSeconds: z.number().int().min(0).max(20000).default(0),
    answers: z
      .array(
        z.object({
          questionId: z.string().min(1),
          selectedOptionIndices: z.array(z.number().int().min(0)).optional(),
          textAnswer: z.string().max(10000).optional(),
          skipped: z.boolean().optional(),
        }),
      )
      .default([]),
  })
  .strict();

export async function generateQuizHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const quiz = await generateQuiz(
      req.user.id,
      req.body as z.infer<typeof GenerateQuizSchema>,
    );
    sendSuccess(res, quiz, 201);
  } catch (err) {
    next(err);
  }
}

export async function listQuizzesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const subjectId =
      typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined;
    sendSuccess(res, await listQuizzes(req.user.id, subjectId), 200);
  } catch (err) {
    next(err);
  }
}

export async function getQuizHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    sendSuccess(res, await getQuizById(req.user.id, String(req.params.id)), 200);
  } catch (err) {
    next(err);
  }
}

export async function startAttemptHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const result = await startQuizAttempt(req.user.id, String(req.params.id));
    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
}

export async function checkPracticeQuestionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { questionId, ...ans } = req.body as z.infer<
      typeof CheckQuestionSchema
    >;
    const result = await checkPracticeQuestion(
      req.user.id,
      String(req.params.id),
      questionId,
      ans,
    );
    sendSuccess(res, result, 200);
  } catch (err) {
    next(err);
  }
}

export async function submitAttemptHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const result = await submitQuizAttempt(
      req.user.id,
      String(req.params.id),
      req.body as z.infer<typeof SubmitAttemptSchema>,
    );
    sendSuccess(res, result, 200);
  } catch (err) {
    next(err);
  }
}

export async function getAttemptResultHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const result = await getQuizAttemptResult(
      req.user.id,
      String(req.params.id),
    );
    sendSuccess(res, result, 200);
  } catch (err) {
    next(err);
  }
}
