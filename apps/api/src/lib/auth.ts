import type { NextFunction, Request, Response } from 'express';
import { config } from './config';

/**
 * Placeholder admin guard: `Authorization: Bearer <ADMIN_API_TOKEN>`.
 * If ADMIN_API_TOKEN is unset, the guard is open (local dev only).
 * TODO(auth): replace with real multi-tenant auth (users ↔ Business), and scope every query by businessId.
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!config.adminToken) return next();
  if (req.header('authorization') === `Bearer ${config.adminToken}`) return next();
  res.status(401).json({ error: 'Unauthorized' });
}
