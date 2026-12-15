import { Router } from 'express';
import { Prisma } from '@prisma/client';
import {
  MAX_PRACTICES_PER_BUSINESS, PRACTICE_FIELDS, buildTemplatePriceItems, evaluateChecklist, isOrgWideRole, parsePractice, slugify,
  smallBusinessDeadlines, daysUntil, practiceScope, type PracticeInfo,
} from '@cma/shared';
import { ah, assertValid, bodyObject, HttpError, pick } from '../lib/http';
import { auth, practiceForUser, practiceWithPerm, requirePerm } from '../lib/auth';
import { getPrisma } from '../lib/prisma';
import { actorFrom, recordAudit } from '../services/audit.service';
import { snapshot } from '../services/mappers';
import { hostedUrls, loadBundle } from '../services/bundle.service';

export const practicesRouter = Router();

const JSON_FIELDS = ['staffQualifications', 'pssAccreditations', 'oohProvider'] as const;

/** Convert validated PracticeInfo fields into Prisma input (JSON columns need explicit null handling). */
function toPrismaData(data: Partial<PracticeInfo>): Prisma.PracticeUncheckedUpdateInput {
  const out: Record<string, unknown> = { ...data };
  for (const f of JSON_FIELDS) if (f in out) out[f] = out[f] === null ? Prisma.DbNull : (out[f] as Prisma.InputJsonValue);
  return out as Prisma.PracticeUncheckedUpdateInput;
}

function snap(row: object) {
  return snapshot(row, PRACTICE_FIELDS);
}

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  const prisma = getPrisma();
  const root = slugify(base) || 'practice';
  for (let i = 0; i < 50; i++) {
    const cand = i === 0 ? root : `${root}-${i + 1}`;
    const hit = await prisma.practice.findUnique({ where: { slug: cand } });
    if (!hit || hit.id === excludeId) return cand;
  }
  throw new HttpError(409, 'Could not generate a unique slug');
}

/** Practices the caller may see (org-wide roles: all in org; others: assigned only). */
practicesRouter.get('/', ah(async (req, res) => {
  const a = auth(req);
  const scope = practiceScope(a);
  const rows = await getPrisma().practice.findMany({
    where: { organisationId: a.organisationId, ...(scope ? { id: { in: scope } } : {}) },
    orderBy: { name: 'asc' },
  });
  res.json({ practices: rows.map((p) => ({ id: p.id, slug: p.slug, name: p.name, town: p.town, postcode: p.postcode, isPublished: p.isPublished })), max: MAX_PRACTICES_PER_BUSINESS });
}));

practicesRouter.post('/', requirePerm('practice:create'), ah(async (req, res) => {
  const a = auth(req);
  const b = bodyObject(req);
  const { data, issues } = parsePractice(pick({ ...b, slug: b.slug ?? slugify(String(b.name ?? '')) }, PRACTICE_FIELDS));
  assertValid(issues);
  const prisma = getPrisma();
  const created = await prisma.$transaction(
    async (tx) => {
      const count = await tx.practice.count({ where: { organisationId: a.organisationId } });
      if (count >= MAX_PRACTICES_PER_BUSINESS) throw new HttpError(409, `A business can have at most ${MAX_PRACTICES_PER_BUSINESS} practices`);
      const slug = await uniqueSlug(data.slug ?? data.name ?? 'practice');
      const row = await tx.practice.create({
        data: { ...(toPrismaData(data) as Prisma.PracticeUncheckedCreateInput), slug, organisationId: a.organisationId, isPublished: false },
      });
      await tx.priceItem.createMany({
        data: buildTemplatePriceItems().map((i, n) => ({
          practiceId: row.id, code: i.code, variant: '', isStandardOption: true, status: i.status, pricingMode: i.pricingMode, sortOrder: n,
        })),
      });
      await recordAudit(tx, actorFrom(a), {
        practiceId: row.id, entityType: 'Practice', entityId: row.id, entityLabel: row.name, action: 'create', before: null, after: snap(row), fields: [...PRACTICE_FIELDS],
      });
      return row;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  res.status(201).json({ practice: created, urls: hostedUrls(created.slug) });
}));

practicesRouter.get('/:id', ah(async (req, res) => {
  const practice = await practiceForUser(req, req.params.id);
  res.json({ practice, urls: hostedUrls(practice.slug) });
}));

practicesRouter.put('/:id', ah(async (req, res) => {
  const a = auth(req);
  const existing = await practiceWithPerm(req, req.params.id, 'practice:write');
  const { data, issues } = parsePractice(pick(bodyObject(req), PRACTICE_FIELDS), true);
  assertValid(issues);
  const prisma = getPrisma();
  try {
    const row = await prisma.$transaction(async (tx) => {
      if (data.slug && data.slug !== existing.slug && (await tx.practice.findUnique({ where: { slug: data.slug } }))) throw new HttpError(409, 'That slug is already in use');
      const before = await tx.practice.findUniqueOrThrow({ where: { id: existing.id } });
      const after = await tx.practice.update({ where: { id: existing.id }, data: toPrismaData(data) });
      await recordAudit(tx, actorFrom(a), {
        practiceId: after.id, entityType: 'Practice', entityId: after.id, entityLabel: after.name, action: 'update', before: snap(before), after: snap(after), fields: Object.keys(data),
      });
      return after;
    });
    res.json({ practice: row, urls: hostedUrls(row.slug) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw new HttpError(409, 'That slug is already in use');
    throw err;
  }
}));

practicesRouter.delete('/:id', requirePerm('practice:delete'), ah(async (req, res) => {
  const a = auth(req);
  const existing = await practiceWithPerm(req, req.params.id, 'practice:delete');
  await getPrisma().$transaction(async (tx) => {
    await recordAudit(tx, actorFrom(a), { practiceId: null, entityType: 'Practice', entityId: existing.id, entityLabel: existing.name, action: 'delete', before: snap(existing), after: null, fields: [...PRACTICE_FIELDS] });
    await tx.practice.delete({ where: { id: existing.id } });
  });
  res.json({ ok: true });
}));

/** Per-practice compliance summary for the dashboard (only practices the caller may see). */
export const dashboardRouter = Router();
dashboardRouter.get('/', ah(async (req, res) => {
  const a = auth(req);
  const scope = practiceScope(a);
  const prisma = getPrisma();
  const practices = await prisma.practice.findMany({
    where: { organisationId: a.organisationId, ...(scope ? { id: { in: scope } } : {}) },
    orderBy: { name: 'asc' },
  });
  const summaries = [];
  for (const p of practices) {
    const { bundle } = await loadBundle({ id: p.id });
    const r = evaluateChecklist(bundle);
    summaries.push({ id: p.id, name: p.name, slug: p.slug, isPublished: p.isPublished, score: r.score, ready: r.ready, passed: r.passed, applicable: r.applicable, failing: r.items.filter((i) => i.status === 'fail').length });
  }
  const deadlines = smallBusinessDeadlines().map((d) => ({ ...d, daysRemaining: daysUntil(d.date) }));
  res.json({ practices: summaries, deadlines, orgWide: isOrgWideRole(a.role) });
}));
