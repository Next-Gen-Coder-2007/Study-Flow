import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { NotFoundError, UnauthorizedError } from '../../shared/errors/AppError';
import { sendSuccess } from '../../shared/http/response';
import { standardApiLimiter } from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { ObjectIdSchema } from '../../shared/validation/common';
import { requireAuth } from '../auth/auth.middleware';
import { FormulaModel } from './formula.model';

const FormulaParamsSchema = z.object({ id: ObjectIdSchema }).strict();

const CreateFormulaSchema = z
  .object({
    subjectId: ObjectIdSchema.nullable().optional(),
    topicId: ObjectIdSchema.nullable().optional(),
    title: z.string().trim().min(1).max(140),
    expression: z.string().trim().min(1).max(500),
    variables: z.string().max(500).default(''),
    notes: z.string().max(1000).default(''),
  })
  .strict();

export const formulasRouter = Router();
formulasRouter.use(requireAuth, standardApiLimiter);

formulasRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) throw new UnauthorizedError();
    const filter: Record<string, unknown> = {
      userId: req.user.id,
      deletedAt: null,
    };
    if (typeof req.query.subjectId === 'string') {
      filter.subjectId = req.query.subjectId;
    }
    const items = await FormulaModel.find(filter).sort({ createdAt: -1 }).limit(100);
    sendSuccess(
      res,
      items.map((f) => ({
        id: f._id.toString(),
        subjectId: f.subjectId ? f.subjectId.toString() : null,
        topicId: f.topicId ? f.topicId.toString() : null,
        title: f.title,
        expression: f.expression,
        variables: f.variables,
        notes: f.notes,
        createdAt: f.createdAt.toISOString(),
      })),
      200,
    );
  } catch (err) {
    next(err);
  }
});

formulasRouter.post(
  '/',
  validateRequest({ body: CreateFormulaSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const body = req.body as z.infer<typeof CreateFormulaSchema>;
      const created = await FormulaModel.create({
        userId: req.user.id,
        subjectId: body.subjectId ?? null,
        topicId: body.topicId ?? null,
        title: body.title,
        expression: body.expression,
        variables: body.variables,
        notes: body.notes,
      });
      sendSuccess(
        res,
        {
          id: created._id.toString(),
          title: created.title,
          expression: created.expression,
          variables: created.variables,
          notes: created.notes,
        },
        201,
      );
    } catch (err) {
      next(err);
    }
  },
);

formulasRouter.delete(
  '/:id',
  validateRequest({ params: FormulaParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const deleted = await FormulaModel.findOneAndUpdate(
        { _id: String(req.params.id), userId: req.user.id, deletedAt: null },
        { $set: { deletedAt: new Date() } },
      );
      if (!deleted) throw new NotFoundError('Formula not found');
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);
