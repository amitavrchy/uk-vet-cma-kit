import { Router } from 'express';
import { ah } from '../lib/http';
import { loadPracticeBundle } from './compliance.routes';
import { renderPublicPriceListHtml } from '../services/widget.service';

/** Unauthenticated, cacheable public endpoints linked/embedded from the practice website. */
export const publicRouter = Router();

publicRouter.get('/:slug/prices', ah(async (req, res) => {
  const b = await loadPracticeBundle({ slug: req.params.slug });
  res.setHeader('Cache-Control', 'public, max-age=300');
  // Allow iframe embedding on the practice's own site. TODO: restrict frame-ancestors to the practice domain.
  res.type('html').send(renderPublicPriceListHtml(b.practice, b.ownership.legalName, b.prices, b.carePlans, b.lastUpdated));
}));

publicRouter.get('/:slug/prices.json', ah(async (req, res) => {
  const b = await loadPracticeBundle({ slug: req.params.slug });
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json({ practice: b.practice, ownership: b.ownership, prices: b.prices, carePlans: b.carePlans, lastUpdated: b.lastUpdated });
}));
