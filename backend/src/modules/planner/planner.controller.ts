import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import {
  createStudyBlock,
  deleteStudyBlock,
  generateAiDailyPlan,
  generateAiWeeklyPlan,
  generateDailyPlan,
  getDailyPlanner,
  getWeeklyPlanner,
  updateStudyBlock,
} from './planner.service';
import {
  CreateBlockInput,
  DailyPlannerQuerySchema,
  GenerateDailyPlanSchema,
  UpdateBlockInput,
  WeeklyPlannerQuerySchema,
} from './planner.schemas';

export async function getDailyPlannerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { date } = DailyPlannerQuerySchema.parse(req.query);
    const data = await getDailyPlanner(req.user.id, date);
    sendSuccess(res, data, 200);
  } catch (err) {
    next(err);
  }
}

export async function generateDailyPlanHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { date } = GenerateDailyPlanSchema.parse(req.body);
    const data = await generateDailyPlan(req.user.id, date);
    sendSuccess(res, data, 200);
  } catch (err) {
    next(err);
  }
}

export async function generateAiDailyPlanHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { date } = GenerateDailyPlanSchema.parse(req.body);
    const data = await generateAiDailyPlan(req.user.id, date);
    sendSuccess(res, data, 200);
  } catch (err) {
    next(err);
  }
}

export async function generateAiWeeklyPlanHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { weekStart } = WeeklyPlannerQuerySchema.parse(req.body ?? {});
    const data = await generateAiWeeklyPlan(req.user.id, weekStart);
    sendSuccess(res, data, 200);
  } catch (err) {
    next(err);
  }
}

export async function createBlockHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const created = await createStudyBlock(
      req.user.id,
      req.body as CreateBlockInput,
    );
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateBlockHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const updated = await updateStudyBlock(
      req.user.id,
      String(req.params.id),
      req.body as UpdateBlockInput,
    );
    sendSuccess(res, updated, 200);
  } catch (err) {
    next(err);
  }
}

export async function deleteBlockHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await deleteStudyBlock(req.user.id, String(req.params.id));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function getWeeklyPlannerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { weekStart } = WeeklyPlannerQuerySchema.parse(req.query);
    const data = await getWeeklyPlanner(req.user.id, weekStart);
    sendSuccess(res, data, 200);
  } catch (err) {
    next(err);
  }
}
