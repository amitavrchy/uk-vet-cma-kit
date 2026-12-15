import { Router } from 'express';
import { buildTemplatePriceItems, STANDARD_SERVICES } from '@cma/shared';
import { getPrisma } from '../lib/prisma';
import { ah, HttpError } from '../lib/http';
import { pick, recordAudit } from '../services/audit.service';

export const MAX_PRACTICES_PER_BUSINESS = 14;

const OWNERSHIP_FIELDS = ['legalName', 'companyNumber', 'isPartOfGroup', 'groupName', 'ultimateOwner', 'connectedBusinesses'] as const;
export const PRACTICE_FIELDS = [
  'slug', 'name', 'websiteUrl', 'phone', 'email', 'addressLine1', 'addressLine2', 'town', 'postcode',
  'rcvsPracticeId', 'speciesTreated', 'outOfHoursProvider',
] as const;

export const businessRouter = Router();

businessRouter.get('/template/services', (_req, res) => {
  res.json(STANDARD_SERVICES);
});

businessRouter.get('/businesses', ah(async (_req, res) => {
  res.json(await getPrisma().business.findMany({ include: { practices: true } }));
}));

businessRouter.post('/businesses', ah(async (req, res) => {
  const data = pick(req.body, OWNERSHIP_FIELDS);
  if (!data.legalName) throw new HttpError(400, 'legalName is required');
  const business = await getPrisma().$transaction(async (tx) => {
    const b = await tx.business.create({ data: data as never });
    await recordAudit(tx, { practiceId: null, entityType: 'Business', entityId: b.id, action: 'create', before: null, after: data, source: 'ui' });
    return b;
  });
  res.status(201).json(business);
}));

/** Ownership info update — audited, since ownership is a CMA-disclosed field. */
businessRouter.put('/businesses/:id/ownership', ah(async (req, res) => {
  const data = pick(req.body, OWNERSHIP_FIELDS);
  const prisma = getPrisma();
  const updated = await prisma.$transaction(async (tx) => {
    const before = await tx.business.findUnique({ where: { id: req.params.id }, include: { practices: { select: { id: true } } } });
    if (!before) throw new HttpError(404, 'Business not found');
    const after = await tx.business.update({ where: { id: before.id }, data });
    // Ownership affects every practice's disclosures, so log against each practice.
    for (const p of before.practices) {
      await recordAudit(tx, { practiceId: p.id, entityType: 'Business', entityId: before.id, action: 'update', before: before as never, after: data, source: 'ui' });
    }
    return after;
  });
  res.json(updated);
}));

/** Create a practice under a business, pre-populated with the 36-service template. */
businessRouter.post('/businesses/:id/practices', ah(async (req, res) => {
  const data = pick(req.body, PRACTICE_FIELDS);
  for (const f of ['slug', 'name', 'addressLine1', 'town', 'postcode']) {
    if (!data[f]) throw new HttpError(400, `${f} is required`);
  }
  const prisma = getPrisma();
  const practice = await prisma.$transaction(async (tx) => {
    const count = await tx.practice.count({ where: { businessId: req.params.id } });
    if (count >= MAX_PRACTICES_PER_BUSINESS) {
      throw new HttpError(400, `This plan supports groups of up to ${MAX_PRACTICES_PER_BUSINESS} practices`);
    }
    const p = await tx.practice.create({ data: { ...data, businessId: req.params.id } as never });
    await tx.priceItem.createMany({
      data: buildTemplatePriceItems().map((i, sortOrder) => ({ ...i, practiceId: p.id, sortOrder })),
    });
    await recordAudit(tx, { practiceId: p.id, entityType: 'Practice', entityId: p.id, action: 'create', before: null, after: data, source: 'ui' });
    return p;
  });
  res.status(201).json(practice);
}));

businessRouter.get('/practices', ah(async (_req, res) => {
  res.json(await getPrisma().practice.findMany({ orderBy: { name: 'asc' } }));
}));

businessRouter.get('/practices/:id', ah(async (req, res) => {
  const p = await getPrisma().practice.findUnique({ where: { id: req.params.id }, include: { business: true } });
  if (!p) throw new HttpError(404, 'Practice not found');
  res.json(p);
}));

businessRouter.put('/practices/:id', ah(async (req, res) => {
  const data = pick(req.body, PRACTICE_FIELDS);
  const updated = await getPrisma().$transaction(async (tx) => {
    const before = await tx.practice.findUnique({ where: { id: req.params.id } });
    if (!before) throw new HttpError(404, 'Practice not found');
    const after = await tx.practice.update({ where: { id: before.id }, data });
    await recordAudit(tx, { practiceId: before.id, entityType: 'Practice', entityId: before.id, action: 'update', before: before as never, after: data, source: 'ui' });
    return after;
  });
  res.json(updated);
}));
