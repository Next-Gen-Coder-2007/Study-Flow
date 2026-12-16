import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import { deleteGoal, listGoals, upsertGoal } from './goals.service';
import {
  ListGoalsQuerySchema,
  UpsertGoalInput,
} from './goals.schemas';

export async function listGoalsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const query = ListGoalsQuerySchema.parse(req.query);
    const result = await listGoals(req.user.id, query);
    sendSuccess(res, result.items, 200, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function upsertGoalHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const goal = await upsertGoal(req.user.id, req.body as UpsertGoalInput);
    sendSuccess(res, goal, 200);
  } catch (err) {
    next(err);
  }
}

export async function deleteGoalHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await deleteGoal(req.user.id, String(req.params.id));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
