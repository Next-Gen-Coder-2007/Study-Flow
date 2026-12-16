import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { loadEnv } from '../../config/env';
import { UnauthorizedError } from '../../shared/errors/AppError';

interface JwtPayload {
  sub?: string;
  role?: string;
}

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const authHeader = req.header('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new UnauthorizedError('Missing or malformed Authorization header'));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next(new UnauthorizedError('Missing bearer token'));
    return;
  }

  try {
    const env = loadEnv();
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
    }) as JwtPayload;
    if (!decoded.sub) {
      next(new UnauthorizedError('Invalid token subject'));
      return;
    }
    req.user = {
      id: decoded.sub,
      role: 'student',
    };
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      next(new UnauthorizedError('Access token expired'));
      return;
    }
    next(new UnauthorizedError('Invalid access token'));
  }
}
