import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { UnauthorizedError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import { IsoDateOnlySchema } from '../../shared/validation/common';
import { getDashboardSummary } from './dashboard.service';

export const DashboardQuerySchema = z
  .object({
    date: IsoDateOnlySchema.optional(),
  })
  .strict();

export async function getDashboardSummaryHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { date } = DashboardQuerySchema.parse(req.query);
    const summary = await getDashboardSummary(req.user.id, date);
    sendSuccess(res, summary, 200);
  } catch (err) {
    next(err);
  }
}
