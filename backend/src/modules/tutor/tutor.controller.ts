import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { UnauthorizedError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import { ObjectIdSchema } from '../../shared/validation/common';
import {
  createConversation,
  listConversationMessages,
  listConversations,
  sendTutorMessage,
} from './tutor.service';

export const ConversationParamsSchema = z.object({ id: ObjectIdSchema }).strict();

const TutorModeEnum = z.enum([
  'beginner',
  'intermediate',
  'advanced',
  'exam_prep',
  'interview_prep',
  'socratic',
]);

export const CreateConversationSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    subjectId: ObjectIdSchema.nullable().optional(),
    topicId: ObjectIdSchema.nullable().optional(),
    mode: TutorModeEnum.default('intermediate'),
  })
  .strict();

export const SendTutorMessageSchema = z
  .object({
    question: z.string().trim().min(1).max(4000),
    mode: TutorModeEnum.optional(),
  })
  .strict();

export async function createConversationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const created = await createConversation(
      req.user.id,
      req.body as z.infer<typeof CreateConversationSchema>,
    );
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function listConversationsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    sendSuccess(res, await listConversations(req.user.id), 200);
  } catch (err) {
    next(err);
  }
}

export async function listConversationMessagesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const data = await listConversationMessages(
      req.user.id,
      String(req.params.id),
    );
    sendSuccess(res, data, 200);
  } catch (err) {
    next(err);
  }
}

export async function sendTutorMessageHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const result = await sendTutorMessage(
      req.user.id,
      String(req.params.id),
      req.body as z.infer<typeof SendTutorMessageSchema>,
    );

    const wantsStream =
      req.query.stream === 'true' ||
      req.header('accept')?.includes('text/event-stream');

    if (wantsStream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.write(`event: delta\ndata: ${JSON.stringify({ text: result.assistantMessage.content })}\n\n`);
      res.write(`event: done\ndata: ${JSON.stringify(result)}\n\n`);
      res.end();
      return;
    }

    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
}
