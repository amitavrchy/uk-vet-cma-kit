import type { NextFunction, Request, Response } from 'express';
import { can, canAccessPractice, type AuthSubject, type Permission, type Role } from '@cma/shared';
import { config } from './config';
import { hashToken, newToken } from './crypto';
import { HttpError } from './http';
import { getPrisma } from './prisma';
import type { Practice } from '@prisma/client';

export const SESSION_COOKIE = 'cma_session';

export interface AuthContext extends AuthSubject {
  email: string;
  name: string;
  sessionId: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthContext;
  }
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (k && !(k in out)) out[k] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function setSessionCookie(res: Response, token: string, expires: Date) {
  res.cookie(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, path: '/', expires });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, path: '/' });
}

/** Create a session row and set the cookie. Returns nothing the client could read (httpOnly cookie). */
export async function startSession(req: Request, res: Response, userId: string): Promise<void> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + config.sessionTtlDays * 86_400_000);
  await getPrisma().session.create({
    data: { userId, tokenHash: hashToken(token), expiresAt, userAgent: req.header('user-agent')?.slice(0, 300) ?? null, ip: req.ip ?? null },
  });
  setSessionCookie(res, token, expiresAt);
}

/** Resolve the session cookie to an AuthContext (or null). Expired sessions are deleted. */
export async function resolveSession(req: Request): Promise<AuthContext | null> {
  const token = parseCookies(req.header('cookie'))[SESSION_COOKIE];
  if (!token) return null;
  const prisma = getPrisma();
  const s = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { include: { practices: { select: { practiceId: true } } } } },
  });
  if (!s) return null;
  if (s.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: s.id } }).catch(() => undefined);
    return null;
  }
  if (!s.user.isActive) return null;
  return {
    userId: s.user.id,
    organisationId: s.user.organisationId,
    role: s.user.role as Role,
    practiceIds: s.user.practices.map((p) => p.practiceId),
    email: s.user.email,
    name: s.user.name,
    sessionId: s.id,
  };
}

/** Browsers always send Origin on cross-site mutating requests: reject untrusted ones (CSRF defence for cookie auth). */
export function csrfGuard(req: Request, _res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.header('origin');
  if (origin && !config.corsOrigins.includes(origin.replace(/\/$/, ''))) return next(new HttpError(403, 'Origin not allowed'));
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  resolveSession(req)
    .then((a) => {
      if (!a) return next(new HttpError(401, 'Not signed in'));
      req.auth = a;
      next();
    })
    .catch(next);
}

export function requirePerm(permission: Permission) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(new HttpError(401, 'Not signed in'));
    if (!can(req.auth.role, permission)) return next(new HttpError(403, 'You do not have permission to do that'));
    next();
  };
}

export function auth(req: Request): AuthContext {
  if (!req.auth) throw new HttpError(401, 'Not signed in');
  return req.auth;
}

/**
 * Load a practice by id for the signed-in user. Returns 404 (not 403) for practices in other
 * organisations or outside the user's assignment, so existence is not revealed.
 */
export async function practiceForUser(req: Request, practiceId: string): Promise<Practice> {
  const a = auth(req);
  const practice = await getPrisma().practice.findUnique({ where: { id: practiceId } });
  if (!practice || !canAccessPractice(a, practice)) throw new HttpError(404, 'Practice not found');
  return practice;
}

/** Practice + permission check in one call. */
export async function practiceWithPerm(req: Request, practiceId: string, permission: Permission): Promise<Practice> {
  const a = auth(req);
  const practice = await practiceForUser(req, practiceId);
  if (!can(a.role, permission)) throw new HttpError(403, 'You do not have permission to do that');
  return practice;
}
