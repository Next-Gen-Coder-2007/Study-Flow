import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/http/response';
import { UnauthorizedError } from '../../shared/errors/AppError';
import {
  loginUser,
  logoutUser,
  refreshSession,
  registerUser,
} from './auth.service';
import {
  LoginInput,
  LogoutInput,
  RefreshInput,
  RegisterInput,
} from './auth.schemas';

export async function registerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await registerUser(req.body as RegisterInput);
    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
}

export async function loginHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await loginUser(req.body as LoginInput);
    sendSuccess(res, result, 200);
  } catch (err) {
    next(err);
  }
}

export async function refreshHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { refreshToken } = req.body as RefreshInput;
    const tokens = await refreshSession(refreshToken);
    sendSuccess(res, tokens, 200);
  } catch (err) {
    next(err);
  }
}

export async function logoutHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    await logoutUser(req.user.id, req.body as LogoutInput);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
