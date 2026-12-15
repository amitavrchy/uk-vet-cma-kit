import { Router } from 'express';
import { Prisma } from '@prisma/client';
import {
  CSV_PRESETS, CSV_FIELDS, PRICE_COMPARE_FIELDS, diffPriceImport, entryDisplayName, exportPriceCsv, getScheduleService, guessMapping, normaliseEntry,
  parseCsv, parsePriceCsv, parsePriceEntryPatch, priceListIssues, priceListStats, sortEntries, type CsvColumnMapping, type PriceDiff, type PriceListEntry,
} from '@cma/shared';
import { ah, assertValid, bodyObject, HttpError } from '../lib/http';
import { auth, practiceForUser, practiceWithPerm } from '../lib/auth';
import { getPrisma } from '../lib/prisma';
import { actorFrom, recordAudit, type AuditActor } from '../services/audit.service';
import { snapshot, toPriceEntry } from '../services/mappers';

/** Mounted at /api/practices/:id/prices (mergeParams). */
export const priceRouter = Router({ mergeParams: true });

const AUDIT_FIELDS = [...PRICE_COMPARE_FIELDS, 'status'] as string[];
const snap = (e: PriceListEntry) => snapshot(normaliseEntry(e), AUDIT_FIELDS);

/** Columns written for an entry (normalised so the price columns of the unused mode are cleared). */
function columns(e: PriceListEntry) {
  const n = normaliseEntry(e);
  return {
    isStandardOption: n.isStandardOption, status: n.status, pricingMode: n.pricingMode, pricePence: n.pricePence,
    bandPrices: n.bandPrices as Prisma.InputJsonValue, oohPricePence: n.oohPricePence, oohBandPrices: n.oohBandPrices as Prisma.InputJsonValue,
    durationMinutes: n.durationMinutes, additionalAnimalPricePence: n.additionalAnimalPricePence, infoUrl: n.infoUrl,
    components: n.components as Prisma.InputJsonValue, thirdPartyName: n.thirdPartyName, thirdPartyUrl: n.thirdPartyUrl,
  };
}

const label = (e: { code: string; variant: string }) => entryDisplayName(e);

priceRouter.get('/', ah(async (req, res) => {
  const p = await practiceForUser(req, req.params.id);
  const rows = await getPrisma().priceItem.findMany({ where: { practiceId: p.id } });
  const entries = sortEntries(rows.map((r) => ({ id: r.id, ...toPriceEntry(r) })));
  res.json({ items: entries, issues: priceListIssues(entries), stats: priceListStats(entries) });
}));

/** Update one entry (by id, scoped to this practice). */
priceRouter.patch('/:itemId', ah(async (req, res) => {
  const a = auth(req);
  const p = await practiceWithPerm(req, req.params.id, 'practice:write');
  const { patch, issues } = parsePriceEntryPatch(bodyObject(req));
  assertValid(issues);
  const prisma = getPrisma();
  const out = await prisma.$transaction(async (tx) => {
    const row = await tx.priceItem.findFirst({ where: { id: req.params.itemId, practiceId: p.id } });
    if (!row) throw new HttpError(404, 'Price item not found');
    const before = toPriceEntry(row);
    if (row.variant === '' && patch.variant !== undefined && patch.variant !== '') throw new HttpError(400, 'The main Schedule 1 item cannot be renamed; add a variant instead');
    if (patch.variant !== undefined && patch.variant !== row.variant) {
      if (await tx.priceItem.findFirst({ where: { practiceId: p.id, code: row.code, variant: patch.variant } })) throw new HttpError(409, 'That variant already exists');
    }
    const after: PriceListEntry = { ...before, ...patch, code: row.code, variant: patch.variant ?? row.variant };
    const updated = await tx.priceItem.update({ where: { id: row.id }, data: { ...columns(after), variant: after.variant } });
    await recordAudit(tx, actorFrom(a), {
      practiceId: p.id, entityType: 'PriceItem', entityId: row.id, entityLabel: label(after), action: 'update', before: snap(before), after: snap(after), fields: AUDIT_FIELDS,
    });
    // Art 7(2)(b): only one standard option per item.
    if (patch.isStandardOption === true) {
      const others = await tx.priceItem.findMany({ where: { practiceId: p.id, code: row.code, id: { not: row.id }, isStandardOption: true } });
      for (const o of others) {
        await tx.priceItem.update({ where: { id: o.id }, data: { isStandardOption: false } });
        await recordAudit(tx, actorFrom(a), {
          practiceId: p.id, entityType: 'PriceItem', entityId: o.id, entityLabel: label(o), action: 'update', before: { isStandardOption: true }, after: { isStandardOption: false }, fields: ['isStandardOption'],
        });
      }
    }
    return updated;
  });
  res.json({ item: { id: out.id, ...toPriceEntry(out) } });
}));

/** Add a variant of a Schedule 1 item (Art 7(2)(b)). */
priceRouter.post('/', ah(async (req, res) => {
  const a = auth(req);
  const p = await practiceWithPerm(req, req.params.id, 'practice:write');
  const body = bodyObject(req);
  const code = typeof body.code === 'string' ? body.code : '';
  if (!getScheduleService(code)) throw new HttpError(400, 'code must be a Schedule 1 item code');
  const { patch, issues } = parsePriceEntryPatch(body);
  assertValid(issues);
  if (!patch.variant) throw new HttpError(400, 'variant label is required');
  const prisma = getPrisma();
  try {
    const row = await prisma.$transaction(async (tx) => {
      const base = await tx.priceItem.findFirst({ where: { practiceId: p.id, code, variant: '' } });
      const entry: PriceListEntry = { ...(base ? toPriceEntry(base) : { code, variant: '' } as PriceListEntry), ...patch, code, variant: patch.variant!, isStandardOption: patch.isStandardOption ?? false, status: patch.status ?? 'OFFERED', sortOrder: base?.sortOrder ?? 0 };
      const created = await tx.priceItem.create({ data: { practiceId: p.id, code, variant: entry.variant, sortOrder: entry.sortOrder ?? 0, ...columns(entry) } });
      await recordAudit(tx, actorFrom(a), { practiceId: p.id, entityType: 'PriceItem', entityId: created.id, entityLabel: label(entry), action: 'create', before: null, after: snap(entry), fields: AUDIT_FIELDS });
      return created;
    });
    res.status(201).json({ item: { id: row.id, ...toPriceEntry(row) } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw new HttpError(409, 'That variant already exists');
    throw err;
  }
}));

priceRouter.delete('/:itemId', ah(async (req, res) => {
  const a = auth(req);
  const p = await practiceWithPerm(req, req.params.id, 'practice:write');
  await getPrisma().$transaction(async (tx) => {
    const row = await tx.priceItem.findFirst({ where: { id: req.params.itemId, practiceId: p.id } });
    if (!row) throw new HttpError(404, 'Price item not found');
    if (row.variant === '') throw new HttpError(400, 'Schedule 1 items cannot be deleted — mark them Not offered instead');
    const before = toPriceEntry(row);
    await recordAudit(tx, actorFrom(a), { practiceId: p.id, entityType: 'PriceItem', entityId: row.id, entityLabel: label(before), action: 'delete', before: snap(before), after: null, fields: AUDIT_FIELDS });
    await tx.priceItem.delete({ where: { id: row.id } });
  });
  res.json({ ok: true });
}));

priceRouter.get('/export.csv', ah(async (req, res) => {
  const p = await practiceForUser(req, req.params.id);
  const rows = await getPrisma().priceItem.findMany({ where: { practiceId: p.id } });
  res.type('text/csv').set('Content-Disposition', `attachment; filename="${p.slug}-price-list.csv"`).send(exportPriceCsv(rows.map(toPriceEntry)));
}));

// ---------------------------------------------------------------------------------------------
// CSV import: preview (dry run) then apply. The server recomputes the diff on apply — it never
// trusts a client-supplied diff.
// ---------------------------------------------------------------------------------------------
function readImportBody(req: Parameters<typeof bodyObject>[0]) {
  const b = bodyObject(req);
  if (typeof b.csv !== 'string' || b.csv.length === 0) throw new HttpError(400, 'csv text is required');
  if (b.csv.length > 4_000_000) throw new HttpError(413, 'CSV too large');
  const preset = typeof b.preset === 'string' ? b.preset : 'generic';
  let mapping: CsvColumnMapping | undefined;
  if (b.mapping !== undefined) {
    if (!b.mapping || typeof b.mapping !== 'object' || Array.isArray(b.mapping)) throw new HttpError(400, 'mapping must be an object');
    const valid = new Set<string>(CSV_FIELDS.map((f) => f.field));
    mapping = {};
    for (const [k, v] of Object.entries(b.mapping)) {
      if (!valid.has(k)) throw new HttpError(400, `Unknown mapping field "${k}"`);
      if (typeof v === 'string' && v) (mapping as Record<string, string>)[k] = v;
    }
  }
  let codeMap: Record<string, string> | undefined;
  if (b.codeMap !== undefined) {
    if (!b.codeMap || typeof b.codeMap !== 'object' || Array.isArray(b.codeMap)) throw new HttpError(400, 'codeMap must be an object');
    codeMap = {};
    for (const [k, v] of Object.entries(b.codeMap)) {
      if (typeof v !== 'string' || !getScheduleService(v)) throw new HttpError(400, `codeMap["${k}"] must be a Schedule 1 code`);
      codeMap[k] = v;
    }
  }
  return { csv: b.csv, preset, mapping, codeMap, removeMissing: b.removeMissing === true };
}

async function planImport(practiceId: string, input: ReturnType<typeof readImportBody>) {
  const headers = parseCsv(input.csv)[0] ?? [];
  const mapping = input.mapping ?? guessMapping(headers, input.preset);
  const parsed = parsePriceCsv(input.csv, { mapping, codeMap: input.codeMap });
  const rows = await getPrisma().priceItem.findMany({ where: { practiceId } });
  const current = rows.map((r) => ({ id: r.id, ...toPriceEntry(r) }));
  const diff: PriceDiff = diffPriceImport(current, parsed.patches, { removeMissing: input.removeMissing });
  return { headers, mapping, parsed, diff, current };
}

priceRouter.get('/import/presets', (_req, res) => {
  res.json({
    presets: CSV_PRESETS.map((p) => ({ id: p.id, label: p.label, note: p.note })),
    fields: CSV_FIELDS,
    disclaimer: 'PMS presets are best-effort guesses at typical export headers and have not been validated against real exports. Always review the mapping and the diff preview before applying.',
  });
});

priceRouter.post('/import/preview', ah(async (req, res) => {
  const p = await practiceWithPerm(req, req.params.id, 'practice:write');
  const { headers, mapping, parsed, diff } = await planImport(p.id, readImportBody(req));
  res.json({
    headers, mapping, errors: parsed.errors, warnings: parsed.warnings, unmatched: parsed.unmatched, rowCount: parsed.rowCount,
    counts: diff.counts, rows: diff.rows.filter((r) => r.status !== 'unchanged' || diff.rows.length < 100),
    canApply: parsed.errors.length === 0 && diff.counts.added + diff.counts.changed + diff.counts.removed > 0,
  });
}));

priceRouter.post('/import/apply', ah(async (req, res) => {
  const a = auth(req);
  const p = await practiceWithPerm(req, req.params.id, 'practice:write');
  const input = readImportBody(req);
  const { parsed, diff } = await planImport(p.id, input);
  if (parsed.errors.length) throw new HttpError(400, 'Fix the CSV errors shown in the preview before importing', parsed.errors.map((e) => `Line ${e.line}: ${e.message}`));
  const actor: AuditActor = actorFrom(a, 'csv');
  const prisma = getPrisma();
  const counts = await prisma.$transaction(async (tx) => {
    // Re-read inside the transaction so concurrent edits are respected.
    const existing = await tx.priceItem.findMany({ where: { practiceId: p.id } });
    const byKey = new Map(existing.map((r) => [`${r.code}|${r.variant.toLowerCase()}`, r]));
    let written = 0;
    for (const row of diff.rows) {
      if (row.status === 'unchanged' || !row.after && row.status !== 'removed') continue;
      const key = `${row.code}|${row.variant.toLowerCase()}`;
      const cur = byKey.get(key);
      if (row.status === 'added' && row.after) {
        if (cur) continue;
        const created = await tx.priceItem.create({ data: { practiceId: p.id, code: row.code, variant: row.variant, sortOrder: 0, ...columns(row.after) } });
        await recordAudit(tx, actor, { practiceId: p.id, entityType: 'PriceItem', entityId: created.id, entityLabel: label(row.after), action: 'create', before: null, after: snap(row.after), fields: AUDIT_FIELDS });
        written++;
      } else if (row.status === 'changed' && row.after && cur) {
        const before = toPriceEntry(cur);
        await tx.priceItem.update({ where: { id: cur.id }, data: columns(row.after) });
        await recordAudit(tx, actor, { practiceId: p.id, entityType: 'PriceItem', entityId: cur.id, entityLabel: label(row.after), action: 'update', before: snap(before), after: snap(row.after), fields: AUDIT_FIELDS });
        written++;
      } else if (row.status === 'removed' && cur) {
        const before = toPriceEntry(cur);
        if (row.after) {
          await tx.priceItem.update({ where: { id: cur.id }, data: columns(row.after) });
          await recordAudit(tx, actor, { practiceId: p.id, entityType: 'PriceItem', entityId: cur.id, entityLabel: label(row.after), action: 'update', before: snap(before), after: snap(row.after), fields: AUDIT_FIELDS });
        } else {
          await recordAudit(tx, actor, { practiceId: p.id, entityType: 'PriceItem', entityId: cur.id, entityLabel: label(before), action: 'delete', before: snap(before), after: null, fields: AUDIT_FIELDS });
          await tx.priceItem.delete({ where: { id: cur.id } });
        }
        written++;
      }
    }
    // One summary row for the import itself.
    await tx.auditLog.create({
      data: {
        organisationId: a.organisationId, practiceId: p.id, userId: a.userId, actorEmail: a.email, entityType: 'Import', entityId: p.id, entityLabel: 'Price list CSV import',
        action: 'import', source: 'csv', changes: [{ field: 'summary', from: null, to: { ...diff.counts, written } }] as unknown as Prisma.InputJsonValue,
      },
    });
    return { ...diff.counts, written };
  });
  res.json({ ok: true, counts });
}));
