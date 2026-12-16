import { Router } from 'express';
import multer from 'multer';
import { standardApiLimiter } from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { requireAuth } from '../auth/auth.middleware';
import {
  createTextNoteHandler,
  CreateTextNoteSchema,
  deleteNoteHandler,
  listNotesHandler,
  ListNotesQuerySchema,
  NoteParamsSchema,
  uploadPdfNoteHandler,
} from './notes.controller';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

export const notesRouter = Router();

notesRouter.use(requireAuth, standardApiLimiter);

notesRouter.get(
  '/',
  validateRequest({ query: ListNotesQuerySchema }),
  listNotesHandler,
);
notesRouter.post(
  '/',
  validateRequest({ body: CreateTextNoteSchema }),
  createTextNoteHandler,
);
notesRouter.post(
  '/upload',
  upload.single('file'),
  uploadPdfNoteHandler,
);
notesRouter.delete(
  '/:id',
  validateRequest({ params: NoteParamsSchema }),
  deleteNoteHandler,
);
