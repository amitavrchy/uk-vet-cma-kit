import { Router } from 'express';
import { buildHeadSnippet, buildPracticeJsonLd, buildRcvsFeed } from '@cma/shared';
import { getPrisma } from '../lib/prisma';
import { ah, HttpError } from '../lib/http';
import { config } from '../lib/config';
import { toCarePlanInfo, toOwnershipInfo, toPracticeInfo, toPriceItemInput } from '../services/mappers';
import { buildEmbedSnippets } from '../services/widget.service';
import { renderReceptionPdf } from '../services/pdf.service';

/** Load everything needed to render a practice's disclosures. */
export async function loadPracticeBundle(where: { id: string } | { slug: string }) {
  const p = await getPrisma().practice.findUnique({
    where: where as never,
    include: {
      business: { include: { _count: { select: { practices: true } } } },
      priceItems: { orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }] },
      carePlans: true,
    },
  });
  if (!p) throw new HttpError(404, 'Practice not found');
  const lastUpdated = [p.updatedAt, p.business.updatedAt, ...p.priceItems.map((i) => i.updatedAt)].reduce((a, b) => (a > b ? a : b));
  return {
    raw: p,
    practice: toPracticeInfo(p),
    ownership: toOwnershipInfo(p.business),
    prices: p.priceItems.map(toPriceItemInput),
    carePlans: p.carePlans.map(toCarePlanInfo),
    lastUpdated,
  };
}

export const complianceRouter = Router();

/** JSON-LD + <head> snippet + homepage link / iframe embed code. */
complianceRouter.get('/practices/:id/website-snippets', ah(async (req, res) => {
  const b = await loadPracticeBundle({ id: req.params.id });
  const embed = buildEmbedSnippets(config.publicBaseUrl, b.practice.slug);
  res.json({
    jsonLd: buildPracticeJsonLd(b.practice, b.ownership, embed.pageUrl),
    headSnippet: buildHeadSnippet(b.practice, b.ownership, embed.pageUrl),
    ...embed,
  });
}));

complianceRouter.get('/practices/:id/reception.pdf', ah(async (req, res) => {
  const b = await loadPracticeBundle({ id: req.params.id });
  const pdf = await renderReceptionPdf(b.practice, b.ownership.legalName, b.prices, b.carePlans);
  res.type('application/pdf').setHeader('Content-Disposition', `inline; filename="${b.practice.slug}-price-list.pdf"`);
  res.send(pdf);
}));

complianceRouter.get('/practices/:id/rcvs-feed', ah(async (req, res) => {
  const b = await loadPracticeBundle({ id: req.params.id });
  res.json(buildRcvsFeed(b.practice, b.ownership, b.prices, b.carePlans));
}));

complianceRouter.get('/practices/:id/audit', ah(async (req, res) => {
  const take = Math.min(Number(req.query.limit ?? 100) || 100, 500);
  res.json(await getPrisma().auditLog.findMany({ where: { practiceId: req.params.id }, orderBy: { createdAt: 'desc' }, take }));
}));
