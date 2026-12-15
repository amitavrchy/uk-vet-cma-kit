import { Router } from 'express';
import { OWNERSHIP_FIELDS, ownershipIssues, parseOwnership } from '@cma/shared';
import { ah, assertValid, bodyObject, pick } from '../lib/http';
import { auth, requirePerm } from '../lib/auth';
import { getPrisma } from '../lib/prisma';
import { actorFrom, recordAudit } from '../services/audit.service';
import { snapshot, toOwnership } from '../services/mappers';

export const orgRouter = Router();

orgRouter.get('/', ah(async (req, res) => {
  const a = auth(req);
  const prisma = getPrisma();
  const [org, count] = await Promise.all([
    prisma.organisation.findUniqueOrThrow({ where: { id: a.organisationId } }),
    prisma.practice.count({ where: { organisationId: a.organisationId } }),
  ]);
  const ownership = toOwnership(org, count);
  res.json({ id: org.id, ...ownership, missing: ownershipIssues(ownership), subscriptionStatus: org.subscriptionStatus });
}));

/** Ownership info (Art 5). Scoped to the caller's own organisation only. */
orgRouter.put('/', requirePerm('org:write'), ah(async (req, res) => {
  const a = auth(req);
  const { data, issues } = parseOwnership(pick(bodyObject(req), OWNERSHIP_FIELDS));
  assertValid(issues);
  const prisma = getPrisma();
  const updated = await prisma.$transaction(async (tx) => {
    const before = await tx.organisation.findUniqueOrThrow({ where: { id: a.organisationId } });
    const after = await tx.organisation.update({ where: { id: a.organisationId }, data });
    await recordAudit(tx, actorFrom(a), {
      practiceId: null, entityType: 'Organisation', entityId: after.id, entityLabel: after.legalName, action: 'update',
      before: snapshot(before, OWNERSHIP_FIELDS), after: snapshot(after, OWNERSHIP_FIELDS), fields: [...OWNERSHIP_FIELDS],
    });
    return after;
  });
  res.json({ id: updated.id, ...toOwnership(updated) });
}));
