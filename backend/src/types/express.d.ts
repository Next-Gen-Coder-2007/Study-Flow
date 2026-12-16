export interface AuthenticatedUser {
  id: string;
  role: 'student';
}

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      user?: AuthenticatedUser;
    }
  }
}
