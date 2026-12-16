import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import {
  cancelSession,
  finishSession,
  getActiveSession,
  getSessionById,
  listSessions,
  pauseSession,
  recordInterruption,
  resumeSession,
  startSession,
  switchSessionPhase,
} from './sessions.service';
import {
  FinishSessionInput,
  ListSessionsQuerySchema,
  StartSessionInput,
} from './sessions.schemas';

export async function getActiveSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const session = await getActiveSession(req.user.id);
    sendSuccess(res, session, 200);
  } catch (err) {
    next(err);
  }
}

export async function listSessionsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const query = ListSessionsQuerySchema.parse(req.query);
    const result = await listSessions(req.user.id, query);
    sendSuccess(res, result.items, 200, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function getSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const session = await getSessionById(req.user.id, String(req.params.id));
    sendSuccess(res, session, 200);
  } catch (err) {
    next(err);
  }
}

export async function startSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const session = await startSession(req.user.id, req.body as StartSessionInput);
    sendSuccess(res, session, 201);
  } catch (err) {
    next(err);
  }
}

export async function pauseSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const session = await pauseSession(req.user.id, String(req.params.id));
    sendSuccess(res, session, 200);
  } catch (err) {
    next(err);
  }
}

export async function resumeSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const session = await resumeSession(req.user.id, String(req.params.id));
    sendSuccess(res, session, 200);
  } catch (err) {
    next(err);
  }
}

export async function switchPhaseHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { phase } = req.body as { phase: 'focus' | 'break' };
    const session = await switchSessionPhase(
      req.user.id,
      String(req.params.id),
      phase,
    );
    sendSuccess(res, session, 200);
  } catch (err) {
    next(err);
  }
}

export async function interruptSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { reason } = req.body as { reason: string };
    const session = await recordInterruption(
      req.user.id,
      String(req.params.id),
      reason,
    );
    sendSuccess(res, session, 200);
  } catch (err) {
    next(err);
  }
}

export async function finishSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const session = await finishSession(
      req.user.id,
      String(req.params.id),
      req.body as FinishSessionInput,
    );
    sendSuccess(res, session, 200);
  } catch (err) {
    next(err);
  }
}

export async function cancelSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const session = await cancelSession(req.user.id, String(req.params.id));
    sendSuccess(res, session, 200);
  } catch (err) {
    next(err);
  }
}
