import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ValidationError } from '@cma/shared';

/** Wrap async handlers so rejected promises reach the Express error handler. */
export const ah =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: string[],
  ) {
    super(message);
  }
}

/** Throw a 400 with the validation issues, if any. */
export function assertValid(issues: string[]): void {
  if (issues.length) throw new HttpError(400, issues[0], issues);
}

export { ValidationError };

/** Pick only known, defined keys from a request body (prevents mass-assignment). */
export function pick<T extends Record<string, unknown>>(body: T, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of keys) if (body && body[k] !== undefined) out[k] = body[k];
  return out;
}

export function bodyObject(req: Request): Record<string, unknown> {
  const b = req.body;
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new HttpError(400, 'JSON object body required');
  return b as Record<string, unknown>;
}
