import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { isEmail, normaliseEmail, passwordIssues, Reader } from '@cma/shared';
import { ah, assertValid, bodyObject, HttpError } from '../lib/http';
import { getPrisma } from '../lib/prisma';
import { DUMMY_HASH, hashPassword, hashToken, verifyPassword } from '../lib/crypto';
import { SESSION_COOKIE, auth, clearSessionCookie, csrfGuard, parseCookies, requireAuth, startSession } from '../lib/auth';
import { recordAudit } from '../services/audit.service';
import { Prisma } from '@prisma/client';

export const authRouter = Router();
authRouter.use(csrfGuard);

/** Failed attempts only (successful logins don't count) — brute-force protection. */
const loginLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 10, skipSuccessfulRequests: true, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many attempts. Try again in 15 minutes.' } });
const signupLimiter = rateLimit({ windowMs: 60 * 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many sign-ups from this address. Try again later.' } });

export async function userPayload(userId: string) {
  const prisma = getPrisma();
  const u = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { organisation: true, practices: { select: { practiceId: true } } } });
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    practiceIds: u.practices.map((p) => p.practiceId),
    organisation: { id: u.organisation.id, legalName: u.organisation.legalName, subscriptionStatus: u.organisation.subscriptionStatus },
  };
}

authRouter.post('/register', signupLimiter, ah(async (req, res) => {
  const r = new Reader(bodyObject(req));
  const email = r.email('email');
  const name = r.str('name', { required: true, max: 100 });
  const orgName = r.str('organisationName', { required: true, max: 200 });
  const password = bodyObject(req).password;
  assertValid([...r.issues, ...(email ? [] : ['email is required']), ...passwordIssues(password, email ?? undefined)]);
  const prisma = getPrisma();
  const norm = normaliseEmail(email!);
  if (await prisma.user.findUnique({ where: { email: norm } })) throw new HttpError(409, 'An account with this email already exists');
  const passwordHash = await hashPassword(password as string);
  try {
    const user = await prisma.$transaction(async (tx) => {
      const org = await tx.organisation.create({ data: { legalName: orgName! } });
      const u = await tx.user.create({ data: { organisationId: org.id, email: norm, name: name!, passwordHash, role: 'OWNER' } });
      await recordAudit(tx, { organisationId: org.id, userId: u.id, actorEmail: u.email, source: 'ui' }, {
        practiceId: null, entityType: 'Organisation', entityId: org.id, entityLabel: org.legalName, action: 'create', before: null, after: { legalName: org.legalName, ownershipType: org.ownershipType },
      });
      return u;
    });
    await startSession(req, res, user.id);
    res.status(201).json({ user: await userPayload(user.id) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw new HttpError(409, 'An account with this email already exists');
    throw err;
  }
}));

authRouter.post('/login', loginLimiter, ah(async (req, res) => {
  const b = bodyObject(req);
  const email = typeof b.email === 'string' ? normaliseEmail(b.email) : '';
  const password = typeof b.password === 'string' ? b.password : '';
  const prisma = getPrisma();
  const user = email && isEmail(email) ? await prisma.user.findUnique({ where: { email } }) : null;
  // Always run one bcrypt comparison so unknown emails and wrong passwords take the same time.
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok || !user.isActive) throw new HttpError(401, 'Incorrect email or password');
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await startSession(req, res, user.id);
  res.json({ user: await userPayload(user.id) });
}));

authRouter.post('/logout', ah(async (req, res) => {
  const token = parseCookies(req.header('cookie'))[SESSION_COOKIE];
  if (token) await getPrisma().session.deleteMany({ where: { tokenHash: hashToken(token) } });
  clearSessionCookie(res);
  res.json({ ok: true });
}));

authRouter.get('/me', requireAuth, ah(async (req, res) => {
  res.json({ user: await userPayload(auth(req).userId) });
}));

authRouter.post('/password', requireAuth, loginLimiter, ah(async (req, res) => {
  const a = auth(req);
  const b = bodyObject(req);
  const prisma = getPrisma();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: a.userId } });
  if (typeof b.currentPassword !== 'string' || !(await verifyPassword(b.currentPassword, user.passwordHash))) throw new HttpError(400, 'Current password is incorrect');
  assertValid(passwordIssues(b.newPassword, user.email));
  const passwordHash = await hashPassword(b.newPassword as string);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
    // Sign out every other device.
    await tx.session.deleteMany({ where: { userId: user.id, id: { not: a.sessionId } } });
    await recordAudit(tx, { organisationId: a.organisationId, userId: a.userId, actorEmail: a.email, source: 'ui' }, {
      practiceId: null, entityType: 'User', entityId: user.id, entityLabel: user.email, action: 'password', before: null, after: {},
    });
  });
  res.json({ ok: true });
}));

// ---- Invite acceptance (public) ----
async function findOpenInvite(token: string) {
  const invite = await getPrisma().invite.findUnique({ where: { tokenHash: hashToken(token) }, include: { organisation: true } });
  if (!invite || invite.acceptedAt || invite.revokedAt || invite.expiresAt < new Date()) throw new HttpError(404, 'This invitation is invalid or has expired');
  return invite;
}

authRouter.get('/invite/:token', ah(async (req, res) => {
  const inv = await findOpenInvite(req.params.token);
  res.json({ email: inv.email, role: inv.role, organisationName: inv.organisation.legalName });
}));

authRouter.post('/invite/:token/accept', signupLimiter, ah(async (req, res) => {
  const inv = await findOpenInvite(req.params.token);
  const r = new Reader(bodyObject(req));
  const name = r.str('name', { required: true, max: 100 });
  assertValid([...r.issues, ...passwordIssues(bodyObject(req).password, inv.email)]);
  const prisma = getPrisma();
  if (await prisma.user.findUnique({ where: { email: inv.email } })) throw new HttpError(409, 'An account with this email already exists');
  const passwordHash = await hashPassword(bodyObject(req).password as string);
  const user = await prisma.$transaction(async (tx) => {
    // Only practices that still exist in the organisation.
    const practices = await tx.practice.findMany({ where: { id: { in: inv.practiceIds }, organisationId: inv.organisationId }, select: { id: true } });
    const claimed = await tx.invite.updateMany({ where: { id: inv.id, acceptedAt: null, revokedAt: null }, data: { acceptedAt: new Date() } });
    if (claimed.count !== 1) throw new HttpError(404, 'This invitation is invalid or has expired');
    const u = await tx.user.create({
      data: {
        organisationId: inv.organisationId, email: inv.email, name: name!, passwordHash, role: inv.role,
        practices: inv.role === 'OWNER' || inv.role === 'ADMIN' ? undefined : { create: practices.map((p) => ({ practiceId: p.id })) },
      },
    });
    await recordAudit(tx, { organisationId: inv.organisationId, userId: u.id, actorEmail: u.email, source: 'ui' }, {
      practiceId: null, entityType: 'User', entityId: u.id, entityLabel: u.email, action: 'accept', before: null, after: { email: u.email, role: u.role, practiceIds: practices.map((p) => p.id) },
    });
    return u;
  });
  await startSession(req, res, user.id);
  res.status(201).json({ user: await userPayload(user.id) });
}));
