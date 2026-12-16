import { Router } from 'express';
import {
  publicAuthLimiter,
  standardApiLimiter,
} from '../../shared/middleware/rateLimit';
import { validateRequest } from '../../shared/middleware/validate';
import { requireAuth } from './auth.middleware';
import {
  loginHandler,
  logoutHandler,
  refreshHandler,
  registerHandler,
} from './auth.controller';
import {
  LoginSchema,
  LogoutSchema,
  RefreshSchema,
  RegisterSchema,
} from './auth.schemas';

export const authRouter = Router();

authRouter.post(
  '/register',
  publicAuthLimiter,
  validateRequest({ body: RegisterSchema }),
  registerHandler,
);

authRouter.post(
  '/login',
  publicAuthLimiter,
  validateRequest({ body: LoginSchema }),
  loginHandler,
);

authRouter.post(
  '/refresh',
  publicAuthLimiter,
  validateRequest({ body: RefreshSchema }),
  refreshHandler,
);

authRouter.post(
  '/logout',
  requireAuth,
  standardApiLimiter,
  validateRequest({ body: LogoutSchema }),
  logoutHandler,
);
