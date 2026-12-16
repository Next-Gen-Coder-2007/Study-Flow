import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { UnauthorizedError, ValidationError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import { ObjectIdSchema } from '../../shared/validation/common';
import {
  createTextNote,
  deleteNote,
  listNotes,
  uploadPdfNote,
} from './notes.service';

export const NoteParamsSchema = z.object({ id: ObjectIdSchema }).strict();

export const ListNotesQuerySchema = z
  .object({
    subjectId: ObjectIdSchema.optional(),
  })
  .strict();

export const CreateTextNoteSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    content: z.string().trim().min(1).max(50000),
    subjectId: ObjectIdSchema.nullable().optional(),
    topicId: ObjectIdSchema.nullable().optional(),
  })
  .strict();

export async function listNotesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { subjectId } = ListNotesQuerySchema.parse(req.query);
    sendSuccess(res, await listNotes(req.user.id, subjectId), 200);
  } catch (err) {
    next(err);
  }
}

export async function createTextNoteHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const created = await createTextNote(
      req.user.id,
      req.body as z.infer<typeof CreateTextNoteSchema>,
    );
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function uploadPdfNoteHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const file = req.file;
    if (!file) {
      throw new ValidationError('PDF file is required');
    }
    if (file.mimetype !== 'application/pdf') {
      throw new ValidationError('Only application/pdf uploads are supported');
    }

    const bodySchema = z
      .object({
        title: z.string().trim().min(1).max(160).optional(),
        subjectId: ObjectIdSchema.optional(),
        topicId: ObjectIdSchema.optional(),
      })
      .parse(req.body ?? {});

    const created = await uploadPdfNote(req.user.id, {
      title: bodySchema.title ?? file.originalname,
      fileName: file.originalname,
      mimeType: file.mimetype,
      buffer: file.buffer,
      subjectId: bodySchema.subjectId ?? null,
      topicId: bodySchema.topicId ?? null,
    });
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
}

export async function deleteNoteHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await deleteNote(req.user.id, String(req.params.id));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
