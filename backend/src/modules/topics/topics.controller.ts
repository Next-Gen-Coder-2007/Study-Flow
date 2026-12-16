import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import {
  addTopicRevision,
  createTopic,
  deleteTopic,
  getTopicById,
  listTopics,
  updateTopic,
} from './topics.service';
import {
  AddRevisionInput,
  CreateTopicSchema,
  ListTopicsQuerySchema,
  UpdateTopicInput,
} from './topics.schemas';

export async function listTopicsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const query = ListTopicsQuerySchema.parse(req.query);
    const result = await listTopics(req.user.id, query);
    sendSuccess(res, result.items, 200, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function createTopicHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const input = CreateTopicSchema.parse(req.body);
    const created = await createTopic(req.user.id, input);
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function getTopicHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const topic = await getTopicById(req.user.id, String(req.params.id));
    sendSuccess(res, topic, 200);
  } catch (err) {
    next(err);
  }
}

export async function updateTopicHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const updated = await updateTopic(
      req.user.id,
      String(req.params.id),
      req.body as UpdateTopicInput,
    );
    sendSuccess(res, updated, 200);
  } catch (err) {
    next(err);
  }
}

export async function addTopicRevisionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const updated = await addTopicRevision(
      req.user.id,
      String(req.params.id),
      req.body as AddRevisionInput,
    );
    sendSuccess(res, updated, 201);
  } catch (err) {
    next(err);
  }
}

export async function deleteTopicHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await deleteTopic(req.user.id, String(req.params.id));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
