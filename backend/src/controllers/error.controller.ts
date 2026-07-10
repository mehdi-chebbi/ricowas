import type { Request, Response, NextFunction } from 'express';

export interface AppError {
  status?: number;
  message: string;
  details?: unknown[];
}

/**
 * Global error handler — always last middleware.
 */
export function errorHandler(
  err: AppError | Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  console.error(`[ERROR] ${err.message}`);
  if ('details' in err && err.details) {
    console.error('[DETAILS]', err.details);
  }

  const status = 'status' in err && typeof err.status === 'number' ? err.status : 500;
  const message = status === 500 ? 'Erreur interne du serveur' : err.message;

  res.status(status).json({
    error: message,
    ...(process.env.NODE_ENV !== 'production' && 'details' in err ? { details: err.details } : {}),
  });
}

/**
 * 404 handler for unmatched routes.
 */
export function notFound(_req: Request, res: Response): void {
  res.status(404).json({ error: 'Route non trouvée' });
}