import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import {
  createSubject,
  deleteSubject,
  getSubjectById,
  listSubjects,
  updateSubject,
} from './subjects.service';
import {
  CreateSubjectSchema,
  ListSubjectsQuerySchema,
  UpdateSubjectInput,
} from './subjects.schemas';

export async function listSubjectsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const query = ListSubjectsQuerySchema.parse(req.query);
    const result = await listSubjects(req.user.id, query);
    sendSuccess(res, result.items, 200, result.meta);
  } catch (err) {
    next(err);
  }
}

export async function createSubjectHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const input = CreateSubjectSchema.parse(req.body);
    const created = await createSubject(req.user.id, input);
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function getSubjectHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const subject = await getSubjectById(req.user.id, String(req.params.id));
    sendSuccess(res, subject, 200);
  } catch (err) {
    next(err);
  }
}

export async function updateSubjectHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const updated = await updateSubject(
      req.user.id,
      String(req.params.id),
      req.body as UpdateSubjectInput,
    );
    sendSuccess(res, updated, 200);
  } catch (err) {
    next(err);
  }
}

export async function deleteSubjectHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await deleteSubject(req.user.id, String(req.params.id));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
