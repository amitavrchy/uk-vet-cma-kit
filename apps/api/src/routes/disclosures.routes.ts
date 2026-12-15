import { Router } from 'express';
import { Prisma } from '@prisma/client';
import {
  CARE_PLAN_FIELDS, PARASITICIDE_FIELDS, carePlanIssues, computeCarePlanSavings, mostCommonParasiticideIds, parasiticideIssues, parseCarePlan, parseParasiticide,
  selectParasiticidesForList, type CarePlanInfo,
} from '@cma/shared';
import { ah, assertValid, bodyObject, HttpError, pick } from '../lib/http';
import { auth, practiceForUser, practiceWithPerm } from '../lib/auth';
import { getPrisma } from '../lib/prisma';
import { actorFrom, recordAudit } from '../services/audit.service';
import { snapshot, toCarePlan, toParasiticide } from '../services/mappers';

/** Mounted at /api/practices/:id/parasiticides */
export const parasiticideRouter = Router({ mergeParams: true });

const PARA_FIELDS = PARASITICIDE_FIELDS as readonly string[];

parasiticideRouter.get('/', ah(async (req, res) => {
  const p = await practiceForUser(req, req.params.id);
  const rows = await getPrisma().parasiticide.findMany({ where: { practiceId: p.id }, orderBy: { productName: 'asc' } });
  const items = rows.map(toParasiticide);
  const common = new Set(mostCommonParasiticideIds(items.map((i) => ({ id: i.id!, unitsSold: i.unitsSoldLastFy }))));
  const published = new Set(selectParasiticidesForList(items).map((i) => i.id));
  res.json({ items: items.map((i) => ({ ...i, isMostCommon: common.has(i.id!), isPublished: published.has(i.id), missing: parasiticideIssues(i) })) });
}));

parasiticideRouter.post('/', ah(async (req, res) => {
  const a = auth(req);
  const p = await practiceWithPerm(req, req.params.id, 'practice:write');
  const { data, issues } = parseParasiticide(pick(bodyObject(req), PARA_FIELDS), false);
  assertValid(issues);
  const row = await getPrisma().$transaction(async (tx) => {
    const created = await tx.parasiticide.create({ data: { ...(data as Prisma.ParasiticideUncheckedCreateInput), practiceId: p.id } });
    await recordAudit(tx, actorFrom(a), { practiceId: p.id, entityType: 'Parasiticide', entityId: created.id, entityLabel: created.productName, action: 'create', before: null, after: snapshot(created, PARA_FIELDS), fields: [...PARA_FIELDS] });
    return created;
  });
  res.status(201).json({ item: toParasiticide(row) });
}));

parasiticideRouter.patch('/:pid', ah(async (req, res) => {
  const a = auth(req);
  const p = await practiceWithPerm(req, req.params.id, 'practice:write');
  const { data, issues } = parseParasiticide(pick(bodyObject(req), PARA_FIELDS), true);
  assertValid(issues);
  const row = await getPrisma().$transaction(async (tx) => {
    const before = await tx.parasiticide.findFirst({ where: { id: req.params.pid, practiceId: p.id } });
    if (!before) throw new HttpError(404, 'Parasiticide not found');
    const after = await tx.parasiticide.update({ where: { id: before.id }, data: data as Prisma.ParasiticideUncheckedUpdateInput });
    await recordAudit(tx, actorFrom(a), { practiceId: p.id, entityType: 'Parasiticide', entityId: after.id, entityLabel: after.productName, action: 'update', before: snapshot(before, PARA_FIELDS), after: snapshot(after, PARA_FIELDS), fields: Object.keys(data) });
    return after;
  });
  res.json({ item: toParasiticide(row) });
}));

parasiticideRouter.delete('/:pid', ah(async (req, res) => {
  const a = auth(req);
  const p = await practiceWithPerm(req, req.params.id, 'practice:write');
  await getPrisma().$transaction(async (tx) => {
    const before = await tx.parasiticide.findFirst({ where: { id: req.params.pid, practiceId: p.id } });
    if (!before) throw new HttpError(404, 'Parasiticide not found');
    await recordAudit(tx, actorFrom(a), { practiceId: p.id, entityType: 'Parasiticide', entityId: before.id, entityLabel: before.productName, action: 'delete', before: snapshot(before, PARA_FIELDS), after: null, fields: [...PARA_FIELDS] });
    await tx.parasiticide.delete({ where: { id: before.id } });
  });
  res.json({ ok: true });
}));

// ---------------------------------------------------------------------------------------------
/** Mounted at /api/practices/:id/care-plans */
export const carePlanRouter = Router({ mergeParams: true });

const PLAN_FIELDS = CARE_PLAN_FIELDS as readonly string[];
const planData = (d: Partial<CarePlanInfo>) => d as unknown as Prisma.CarePlanUncheckedUpdateInput;
const withAnalysis = (plan: CarePlanInfo) => ({ ...plan, missing: carePlanIssues(plan), savings: plan.savingsClaim === 'NONE' ? null : computeCarePlanSavings(plan) });

carePlanRouter.get('/', ah(async (req, res) => {
  const p = await practiceForUser(req, req.params.id);
  const rows = await getPrisma().carePlan.findMany({ where: { practiceId: p.id }, orderBy: { name: 'asc' } });
  res.json({ items: rows.map((r) => withAnalysis(toCarePlan(r))) });
}));

carePlanRouter.post('/', ah(async (req, res) => {
  const a = auth(req);
  const p = await practiceWithPerm(req, req.params.id, 'practice:write');
  const { data, issues } = parseCarePlan(pick(bodyObject(req), PLAN_FIELDS), false);
  assertValid(issues);
  const row = await getPrisma().$transaction(async (tx) => {
    const created = await tx.carePlan.create({ data: { ...(planData(data) as Prisma.CarePlanUncheckedCreateInput), practiceId: p.id } });
    await recordAudit(tx, actorFrom(a), { practiceId: p.id, entityType: 'CarePlan', entityId: created.id, entityLabel: created.name, action: 'create', before: null, after: snapshot(created, PLAN_FIELDS), fields: [...PLAN_FIELDS] });
    return created;
  });
  res.status(201).json({ item: withAnalysis(toCarePlan(row)) });
}));

carePlanRouter.patch('/:cid', ah(async (req, res) => {
  const a = auth(req);
  const p = await practiceWithPerm(req, req.params.id, 'practice:write');
  const { data, issues } = parseCarePlan(pick(bodyObject(req), PLAN_FIELDS), true);
  assertValid(issues);
  const row = await getPrisma().$transaction(async (tx) => {
    const before = await tx.carePlan.findFirst({ where: { id: req.params.cid, practiceId: p.id } });
    if (!before) throw new HttpError(404, 'Care plan not found');
    const after = await tx.carePlan.update({ where: { id: before.id }, data: planData(data) });
    await recordAudit(tx, actorFrom(a), { practiceId: p.id, entityType: 'CarePlan', entityId: after.id, entityLabel: after.name, action: 'update', before: snapshot(before, PLAN_FIELDS), after: snapshot(after, PLAN_FIELDS), fields: Object.keys(data) });
    return after;
  });
  res.json({ item: withAnalysis(toCarePlan(row)) });
}));

carePlanRouter.delete('/:cid', ah(async (req, res) => {
  const a = auth(req);
  const p = await practiceWithPerm(req, req.params.id, 'practice:write');
  await getPrisma().$transaction(async (tx) => {
    const before = await tx.carePlan.findFirst({ where: { id: req.params.cid, practiceId: p.id } });
    if (!before) throw new HttpError(404, 'Care plan not found');
    await recordAudit(tx, actorFrom(a), { practiceId: p.id, entityType: 'CarePlan', entityId: before.id, entityLabel: before.name, action: 'delete', before: snapshot(before, PLAN_FIELDS), after: null, fields: [...PLAN_FIELDS] });
    await tx.carePlan.delete({ where: { id: before.id } });
  });
  res.json({ ok: true });
}));
