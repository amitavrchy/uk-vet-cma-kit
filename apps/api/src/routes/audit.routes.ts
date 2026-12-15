import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { AUDIT_ENTITY_TYPES, auditLogToCsvRows, practiceScope, toCsv, type AuditRow } from '@cma/shared';
import { ah, HttpError } from '../lib/http';
import { auth, requirePerm } from '../lib/auth';
import { getPrisma } from '../lib/prisma';

export const auditRouter = Router();
auditRouter.use(requirePerm('audit:read'));

const str = (v: unknown, max = 100): string | undefined => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : undefined);
const date = (v: unknown): Date | undefined => {
  const s = str(v, 40);
  if (!s) return undefined;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `Invalid date "${s}"`);
  return d;
};

/** Org-wide roles see the whole org log; practice-scoped roles only rows for their practices. */
function whereFor(req: Parameters<typeof auth>[0]): Prisma.AuditLogWhereInput {
  const a = auth(req);
  const q = req.query;
  const scope = practiceScope(a);
  const practiceId = str(q.practiceId);
  if (practiceId && scope && !scope.includes(practiceId)) throw new HttpError(404, 'Practice not found');
  const from = date(q.from);
  const to = date(q.to);
  return {
    organisationId: a.organisationId,
    ...(scope ? { practiceId: practiceId ?? { in: scope } } : practiceId ? { practiceId } : {}),
    ...(str(q.entityType) && (AUDIT_ENTITY_TYPES as readonly string[]).includes(str(q.entityType)!) ? { entityType: str(q.entityType) } : {}),
    ...(str(q.action) ? { action: str(q.action) } : {}),
    ...(str(q.source) ? { source: str(q.source) } : {}),
    ...(str(q.actor) ? { actorEmail: { contains: str(q.actor), mode: 'insensitive' as const } } : {}),
    ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
  };
}

async function fetchRows(req: Parameters<typeof auth>[0], take: number, cursor?: string) {
  const rows = await getPrisma().auditLog.findMany({
    where: whereFor(req), orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: take + 1, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), include: { practice: { select: { name: true } } },
  });
  return { rows: rows.slice(0, take), next: rows.length > take ? rows[take - 1].id : null };
}

const toRow = (r: Awaited<ReturnType<typeof fetchRows>>['rows'][number]): AuditRow => ({
  id: r.id, createdAt: r.createdAt, organisationId: r.organisationId, practiceId: r.practiceId, practiceName: r.practice?.name ?? null, entityType: r.entityType, entityId: r.entityId,
  entityLabel: r.entityLabel, action: r.action, source: r.source, actorEmail: r.actorEmail, changes: r.changes,
});

auditRouter.get('/', ah(async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
  const { rows, next } = await fetchRows(req, limit, str(req.query.cursor, 40));
  res.json({ items: rows.map(toRow), nextCursor: next });
}));

auditRouter.get('/export.csv', ah(async (req, res) => {
  const { rows } = await fetchRows(req, 10_000);
  res.type('text/csv').set('Content-Disposition', 'attachment; filename="change-log.csv"').send(toCsv(auditLogToCsvRows(rows.map(toRow))));
}));
