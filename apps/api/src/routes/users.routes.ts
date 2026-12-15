import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { ROLES, Reader, assignableRoles, isOrgWideRole, normaliseEmail, type Role } from '@cma/shared';
import { ah, assertValid, bodyObject, HttpError } from '../lib/http';
import { auth, requirePerm } from '../lib/auth';
import { config } from '../lib/config';
import { hashToken, newToken } from '../lib/crypto';
import { getPrisma } from '../lib/prisma';
import { actorFrom, recordAudit } from '../services/audit.service';

export const usersRouter = Router();
usersRouter.use(requirePerm('users:manage'));

const INVITE_TTL_DAYS = 7;
const userRow = (u: { id: string; email: string; name: string; role: Role; isActive: boolean; lastLoginAt: Date | null; createdAt: Date; practices: { practiceId: string }[] }) => ({
  id: u.id, email: u.email, name: u.name, role: u.role, isActive: u.isActive, lastLoginAt: u.lastLoginAt, createdAt: u.createdAt, practiceIds: u.practices.map((p) => p.practiceId),
});

function readRole(r: Reader, caller: Role, required = true): Role | undefined {
  const role = r.oneOf('role', ROLES);
  if (role === undefined || role === null) {
    if (required) r.issues.push('role is required');
    return undefined;
  }
  if (!assignableRoles(caller).includes(role)) throw new HttpError(403, `You cannot assign the ${role} role`);
  return role;
}

/** Practice ids must all belong to the caller's organisation. */
async function validPracticeIds(orgId: string, ids: unknown): Promise<string[]> {
  if (ids === undefined || ids === null) return [];
  if (!Array.isArray(ids) || ids.some((x) => typeof x !== 'string') || ids.length > 14) throw new HttpError(400, 'practiceIds must be a list of practice ids');
  const unique = [...new Set(ids as string[])];
  const found = await getPrisma().practice.count({ where: { id: { in: unique }, organisationId: orgId } });
  if (found !== unique.length) throw new HttpError(400, 'Unknown practice in practiceIds');
  return unique;
}

usersRouter.get('/', ah(async (req, res) => {
  const a = auth(req);
  const prisma = getPrisma();
  const [users, invites] = await Promise.all([
    prisma.user.findMany({ where: { organisationId: a.organisationId }, include: { practices: { select: { practiceId: true } } }, orderBy: { createdAt: 'asc' } }),
    prisma.invite.findMany({ where: { organisationId: a.organisationId, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } }),
  ]);
  res.json({
    users: users.map((u) => userRow(u as never)),
    invites: invites.map((i) => ({ id: i.id, email: i.email, role: i.role, practiceIds: i.practiceIds, expiresAt: i.expiresAt, createdAt: i.createdAt })),
    assignableRoles: assignableRoles(a.role),
  });
}));

/** Create an invite. No email provider: the accept link is returned so the inviter can send it. */
usersRouter.post('/invites', ah(async (req, res) => {
  const a = auth(req);
  const r = new Reader(bodyObject(req));
  const email = r.email('email');
  const role = readRole(r, a.role);
  assertValid([...r.issues, ...(email ? [] : ['email is required'])]);
  const practiceIds = role && !isOrgWideRole(role) ? await validPracticeIds(a.organisationId, bodyObject(req).practiceIds) : [];
  if (role && !isOrgWideRole(role) && practiceIds.length === 0) throw new HttpError(400, 'Choose at least one practice for this role');
  const norm = normaliseEmail(email!);
  const prisma = getPrisma();
  if (await prisma.user.findUnique({ where: { email: norm } })) throw new HttpError(409, 'A user with this email already exists');
  const token = newToken();
  const invite = await prisma.$transaction(async (tx) => {
    // Replace any open invite for the same email.
    await tx.invite.updateMany({ where: { organisationId: a.organisationId, email: norm, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
    const inv = await tx.invite.create({
      data: { organisationId: a.organisationId, email: norm, role: role!, practiceIds, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 86_400_000), invitedById: a.userId },
    });
    await recordAudit(tx, actorFrom(a), { practiceId: null, entityType: 'Invite', entityId: inv.id, entityLabel: norm, action: 'invite', before: null, after: { email: norm, role, practiceIds } });
    return inv;
  });
  res.status(201).json({
    invite: { id: invite.id, email: invite.email, role: invite.role, practiceIds, expiresAt: invite.expiresAt },
    acceptUrl: `${config.webBaseUrl}/accept-invite?token=${token}`,
    emailSent: false,
    note: 'No email provider is configured: send this link to the invitee yourself. It is shown only once.',
  });
}));

usersRouter.delete('/invites/:id', ah(async (req, res) => {
  const a = auth(req);
  await getPrisma().$transaction(async (tx) => {
    const inv = await tx.invite.findFirst({ where: { id: req.params.id, organisationId: a.organisationId, acceptedAt: null, revokedAt: null } });
    if (!inv) throw new HttpError(404, 'Invite not found');
    await tx.invite.update({ where: { id: inv.id }, data: { revokedAt: new Date() } });
    await recordAudit(tx, actorFrom(a), { practiceId: null, entityType: 'Invite', entityId: inv.id, entityLabel: inv.email, action: 'delete', before: { email: inv.email, role: inv.role }, after: null });
  });
  res.json({ ok: true });
}));

/** Change role / practice assignment / active flag. Cannot demote the last OWNER or yourself. */
usersRouter.patch('/:id', ah(async (req, res) => {
  const a = auth(req);
  const body = bodyObject(req);
  const r = new Reader(body);
  const name = r.str('name', { max: 100 });
  const isActive = r.bool('isActive');
  const role = body.role !== undefined ? readRole(r, a.role, false) : undefined;
  assertValid(r.issues);
  const prisma = getPrisma();
  const updated = await prisma.$transaction(
    async (tx) => {
      const target = await tx.user.findFirst({ where: { id: req.params.id, organisationId: a.organisationId }, include: { practices: { select: { practiceId: true } } } });
      if (!target) throw new HttpError(404, 'User not found');
      if (!assignableRoles(a.role).includes(target.role)) throw new HttpError(403, `You cannot modify a ${target.role}`);
      if (target.id === a.userId && (role !== undefined || isActive === false)) throw new HttpError(400, 'You cannot change your own role or deactivate yourself');
      const newRole = role ?? target.role;
      if (target.role === 'OWNER' && (newRole !== 'OWNER' || isActive === false)) {
        const owners = await tx.user.count({ where: { organisationId: a.organisationId, role: 'OWNER', isActive: true } });
        if (owners <= 1) throw new HttpError(400, 'The organisation must keep at least one active owner');
      }
      let practiceIds = target.practices.map((p) => p.practiceId);
      if (body.practiceIds !== undefined) practiceIds = await validPracticeIds(a.organisationId, body.practiceIds);
      if (isOrgWideRole(newRole)) practiceIds = [];
      else if (practiceIds.length === 0) throw new HttpError(400, 'Choose at least one practice for this role');
      const data: Prisma.UserUpdateInput = { ...(name ? { name } : {}), ...(isActive !== undefined ? { isActive } : {}), role: newRole };
      await tx.userPractice.deleteMany({ where: { userId: target.id } });
      if (practiceIds.length) await tx.userPractice.createMany({ data: practiceIds.map((practiceId) => ({ userId: target.id, practiceId })) });
      const after = await tx.user.update({ where: { id: target.id }, data, include: { practices: { select: { practiceId: true } } } });
      if (isActive === false || newRole !== target.role) await tx.session.deleteMany({ where: { userId: target.id } });
      await recordAudit(tx, actorFrom(a), {
        practiceId: null, entityType: 'User', entityId: target.id, entityLabel: target.email, action: 'update',
        before: { name: target.name, role: target.role, isActive: target.isActive, practiceIds: target.practices.map((p) => p.practiceId).sort() },
        after: { name: after.name, role: after.role, isActive: after.isActive, practiceIds: after.practices.map((p) => p.practiceId).sort() },
      });
      return after;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  res.json({ user: userRow(updated as never) });
}));
