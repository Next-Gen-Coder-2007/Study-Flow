import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { NotFoundError, UnauthorizedError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import { standardApiLimiter } from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { ObjectIdSchema } from '../../shared/validation/common';
import { requireAuth } from '../auth/auth.middleware';
import {
  computeNextSrsState,
  FlashcardModel,
  FlashcardReviewModel,
} from './flashcard.model';

const CardParamsSchema = z.object({ id: ObjectIdSchema }).strict();

const CreateFlashcardSchema = z
  .object({
    subjectId: ObjectIdSchema.nullable().optional(),
    topicId: ObjectIdSchema.nullable().optional(),
    front: z.string().trim().min(1).max(1000),
    back: z.string().trim().min(1).max(2000),
  })
  .strict();

const ReviewFlashcardSchema = z
  .object({
    rating: z.enum(['again', 'hard', 'good', 'easy']),
    idempotencyKey: z.string().trim().min(4).max(128),
  })
  .strict();

export const flashcardsRouter = Router();
flashcardsRouter.use(requireAuth, standardApiLimiter);

flashcardsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) throw new UnauthorizedError();
    const items = await FlashcardModel.find({
      userId: req.user.id,
      deletedAt: null,
      isArchived: false,
    })
      .sort({ 'srsState.dueAt': 1 })
      .limit(100);
    sendSuccess(
      res,
      items.map((c) => ({
        id: c._id.toString(),
        subjectId: c.subjectId ? c.subjectId.toString() : null,
        topicId: c.topicId ? c.topicId.toString() : null,
        front: c.front,
        back: c.back,
        srsState: {
          intervalDays: c.srsState.intervalDays,
          easeFactor: c.srsState.easeFactor,
          repetitions: c.srsState.repetitions,
          lapses: c.srsState.lapses,
          dueAt: c.srsState.dueAt.toISOString(),
        },
      })),
      200,
    );
  } catch (err) {
    next(err);
  }
});

flashcardsRouter.get('/due', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) throw new UnauthorizedError();
    const now = new Date();
    const items = await FlashcardModel.find({
      userId: req.user.id,
      isArchived: false,
      deletedAt: null,
      'srsState.dueAt': { $lte: now },
    })
      .sort({ 'srsState.dueAt': 1 })
      .limit(50);
    sendSuccess(
      res,
      items.map((c) => ({
        id: c._id.toString(),
        subjectId: c.subjectId ? c.subjectId.toString() : null,
        topicId: c.topicId ? c.topicId.toString() : null,
        front: c.front,
        back: c.back,
        srsState: {
          intervalDays: c.srsState.intervalDays,
          easeFactor: c.srsState.easeFactor,
          repetitions: c.srsState.repetitions,
          lapses: c.srsState.lapses,
          dueAt: c.srsState.dueAt.toISOString(),
        },
      })),
      200,
    );
  } catch (err) {
    next(err);
  }
});

flashcardsRouter.post(
  '/',
  validateRequest({ body: CreateFlashcardSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const body = req.body as z.infer<typeof CreateFlashcardSchema>;
      const created = await FlashcardModel.create({
        userId: req.user.id,
        subjectId: body.subjectId ?? null,
        topicId: body.topicId ?? null,
        front: body.front,
        back: body.back,
      });
      sendSuccess(
        res,
        {
          id: created._id.toString(),
          front: created.front,
          back: created.back,
          srsState: {
            ...created.srsState,
            dueAt: created.srsState.dueAt.toISOString(),
          },
        },
        201,
      );
    } catch (err) {
      next(err);
    }
  },
);

flashcardsRouter.post(
  '/:id/review',
  validateRequest({ params: CardParamsSchema, body: ReviewFlashcardSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const body = req.body as z.infer<typeof ReviewFlashcardSchema>;
      const card = await FlashcardModel.findOne({
        _id: String(req.params.id),
        userId: req.user.id,
        deletedAt: null,
      });
      if (!card) throw new NotFoundError('Flashcard not found');

      const existingReview = await FlashcardReviewModel.findOne({
        userId: req.user.id,
        idempotencyKey: body.idempotencyKey,
      }).lean();

      if (!existingReview) {
        const nextState = computeNextSrsState(card.srsState, body.rating);
        card.srsState = nextState;
        await card.save();
        await FlashcardReviewModel.create({
          userId: req.user.id,
          flashcardId: card._id,
          rating: body.rating,
          reviewedAt: new Date(),
          idempotencyKey: body.idempotencyKey,
        });
      }

      sendSuccess(
        res,
        {
          id: card._id.toString(),
          srsState: {
            intervalDays: card.srsState.intervalDays,
            easeFactor: card.srsState.easeFactor,
            repetitions: card.srsState.repetitions,
            lapses: card.srsState.lapses,
            dueAt: card.srsState.dueAt.toISOString(),
          },
        },
        200,
      );
    } catch (err) {
      next(err);
    }
  },
);

flashcardsRouter.delete(
  '/:id',
  validateRequest({ params: CardParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const deleted = await FlashcardModel.findOneAndUpdate(
        { _id: String(req.params.id), userId: req.user.id, deletedAt: null },
        { $set: { deletedAt: new Date() } },
      );
      if (!deleted) throw new NotFoundError('Flashcard not found');
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);
