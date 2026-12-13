import { NextFunction, Request, Response } from 'express';
import { AuthService, TokenPayload } from './authService';
import { forbidden, HttpError, unauthorized } from './errors';

declare module 'express-serve-static-core' {
  interface Request { auth?: TokenPayload }
}

/** Requires a valid Bearer token and attaches its payload to req.auth. */
export const requireAuth = (auth: AuthService) => (req: Request, _res: Response, next: NextFunction) => {
  const header = req.header('Authorization') ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(unauthorized());
  try {
    req.auth = auth.verify(token);
    next();
  } catch (e) {
    next(e);
  }
};

export const requireAdmin = (req: Request, _res: Response, next: NextFunction) =>
  req.auth?.role === 'admin' ? next() : next(forbidden('Admin access required'));

/** Central error handler: HttpErrors keep their status, everything else is a 500. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
}
