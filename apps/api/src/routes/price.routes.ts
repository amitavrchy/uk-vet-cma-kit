import { Router } from 'express';
import { exportPriceCsv, importPriceCsv, MAPPING_PRESETS, type CsvColumnMapping } from '@cma/shared';
import { getPrisma } from '../lib/prisma';
import { ah, HttpError } from '../lib/http';
import { pick, recordAudit } from '../services/audit.service';
import { toPriceItemInput } from '../services/mappers';

const PRICE_FIELDS = ['code', 'name', 'category', 'priceType', 'pricePence', 'maxPricePence', 'qualifier', 'description', 'sortOrder'] as const;
const CARE_PLAN_FIELDS = ['name', 'species', 'monthlyPricePence', 'annualPricePence', 'inclusions', 'termsUrl'] as const;

export const priceRouter = Router();

// ---- Price list editor (standard + parasiticide + other) ----

priceRouter.get('/practices/:id/prices', ah(async (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  res.json(await getPrisma().priceItem.findMany({
    where: { practiceId: req.params.id, ...(category ? { category: category as never } : {}) },
    orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }],
  }));
}));

priceRouter.post('/practices/:id/prices', ah(async (req, res) => {
  const data = pick(req.body, PRICE_FIELDS);
  if (!data.code || !data.name || !data.category) throw new HttpError(400, 'code, name and category are required');
  const item = await getPrisma().$transaction(async (tx) => {
    const created = await tx.priceItem.create({ data: { ...data, practiceId: req.params.id } as never });
    await recordAudit(tx, { practiceId: req.params.id, entityType: 'PriceItem', entityId: created.id, action: 'create', before: null, after: data, source: 'ui' });
    return created;
  });
  res.status(201).json(item);
}));

priceRouter.put('/practices/:id/prices/:itemId', ah(async (req, res) => {
  const data = pick(req.body, PRICE_FIELDS);
  const item = await getPrisma().$transaction(async (tx) => {
    const before = await tx.priceItem.findFirst({ where: { id: req.params.itemId, practiceId: req.params.id } });
    if (!before) throw new HttpError(404, 'Price item not found');
    const after = await tx.priceItem.update({ where: { id: before.id }, data });
    await recordAudit(tx, { practiceId: req.params.id, entityType: 'PriceItem', entityId: before.id, action: 'update', before: before as never, after: data, source: 'ui' });
    return after;
  });
  res.json(item);
}));

priceRouter.delete('/practices/:id/prices/:itemId', ah(async (req, res) => {
  await getPrisma().$transaction(async (tx) => {
    const before = await tx.priceItem.findFirst({ where: { id: req.params.itemId, practiceId: req.params.id } });
    if (!before) throw new HttpError(404, 'Price item not found');
    await tx.priceItem.delete({ where: { id: before.id } });
    await recordAudit(tx, { practiceId: req.params.id, entityType: 'PriceItem', entityId: before.id, action: 'delete', before: before as never, after: {}, source: 'ui' });
  });
  res.status(204).end();
}));

// ---- CSV import / export (PMS interchange) ----

priceRouter.get('/csv/presets', (_req, res) => {
  res.json(MAPPING_PRESETS);
});

/**
 * Body: { csv: string, mapping?: CsvColumnMapping, preset?: string, dryRun?: boolean }
 * Upserts by (practiceId, code). Every changed row is audited with source "csv".
 */
priceRouter.post('/practices/:id/prices/import', ah(async (req, res) => {
  const { csv, preset, dryRun } = req.body ?? {};
  if (typeof csv !== 'string') throw new HttpError(400, 'csv (string) is required');
  const mapping: CsvColumnMapping = req.body.mapping ?? MAPPING_PRESETS[preset ?? 'generic'];
  if (!mapping) throw new HttpError(400, `Unknown preset "${preset}"`);

  const { items, errors } = importPriceCsv(csv, mapping);
  if (dryRun || errors.length) return res.status(errors.length ? 422 : 200).json({ items, errors, applied: false });

  const practiceId = req.params.id;
  let changed = 0;
  await getPrisma().$transaction(async (tx) => {
    for (const item of items) {
      const before = await tx.priceItem.findUnique({ where: { practiceId_code: { practiceId, code: item.code } } });
      const saved = before
        ? await tx.priceItem.update({ where: { id: before.id }, data: item })
        : await tx.priceItem.create({ data: { ...item, practiceId } });
      const changes = await recordAudit(tx, {
        practiceId, entityType: 'PriceItem', entityId: saved.id, action: before ? 'update' : 'create',
        before: before as never, after: item as never, source: 'csv',
      });
      if (changes.length) changed++;
    }
  });
  res.json({ items, errors, applied: true, changed });
}));

priceRouter.get('/practices/:id/prices/export.csv', ah(async (req, res) => {
  const items = await getPrisma().priceItem.findMany({ where: { practiceId: req.params.id }, orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }] });
  res.type('text/csv').attachment('price-list.csv').send(exportPriceCsv(items.map(toPriceItemInput)));
}));

// ---- Pet care plans ----

priceRouter.get('/practices/:id/care-plans', ah(async (req, res) => {
  res.json(await getPrisma().carePlan.findMany({ where: { practiceId: req.params.id } }));
}));

priceRouter.post('/practices/:id/care-plans', ah(async (req, res) => {
  const data = pick(req.body, CARE_PLAN_FIELDS);
  if (!data.name || typeof data.monthlyPricePence !== 'number') throw new HttpError(400, 'name and monthlyPricePence are required');
  const plan = await getPrisma().$transaction(async (tx) => {
    const created = await tx.carePlan.create({ data: { ...data, practiceId: req.params.id } as never });
    await recordAudit(tx, { practiceId: req.params.id, entityType: 'CarePlan', entityId: created.id, action: 'create', before: null, after: data, source: 'ui' });
    return created;
  });
  res.status(201).json(plan);
}));
// TODO: PUT/DELETE care plans (same audited pattern as price items).
