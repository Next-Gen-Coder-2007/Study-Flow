import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import {
  getUserProfile,
  softDeleteUserAccount,
  updateUserProfile,
} from './users.service';
import { DeleteMeInput, UpdateMeInput } from './users.schemas';

export async function getMeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const profile = await getUserProfile(req.user.id);
    sendSuccess(res, profile, 200);
  } catch (err) {
    next(err);
  }
}

export async function updateMeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const profile = await updateUserProfile(
      req.user.id,
      req.body as UpdateMeInput,
    );
    sendSuccess(res, profile, 200);
  } catch (err) {
    next(err);
  }
}

export async function deleteMeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await softDeleteUserAccount(req.user.id, req.body as DeleteMeInput);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
