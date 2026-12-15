import { Router, type Response } from 'express';
import cors from 'cors';
import { ah, HttpError } from '../lib/http';
import { loadBundle, publicBase } from '../services/bundle.service';
import { ALL_SECTIONS, renderFragment, renderPublicPage, widgetScript, type PublicSection } from '../services/render.service';
import type { Practice } from '@prisma/client';

/** Unauthenticated endpoints linked/embedded from the practice website. Only PUBLISHED practices. */
export const publicRouter = Router();
publicRouter.use(cors({ origin: '*', methods: ['GET'] }));

async function published(slug: string) {
  const r = await loadBundle({ slug });
  if (!r.practice.isPublished) throw new HttpError(404, 'Not found'); // same response as unknown slug
  return r;
}

/** Content-Security-Policy for hosted pages: no scripts at all; framing limited to the practice's own site. */
function frameAncestors(p: Practice): string {
  try {
    if (p.websiteUrl) {
      const u = new URL(p.websiteUrl);
      const host = u.host.replace(/^www\./, '');
      return `'self' ${u.protocol}//${host} ${u.protocol}//www.${host}`;
    }
  } catch {
    /* fall through */
  }
  return '*';
}

function sendHtml(res: Response, p: Practice, html: string) {
  res.removeHeader('X-Frame-Options');
  res.set({
    'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; base-uri 'none'; form-action 'none'; frame-ancestors ${frameAncestors(p)}`,
    'Cache-Control': 'public, max-age=300',
    'Cross-Origin-Resource-Policy': 'cross-origin',
  });
  res.type('html').send(html);
}

for (const section of ALL_SECTIONS) {
  publicRouter.get(`/:slug/${section}`, ah(async (req, res) => {
    const { practice, bundle } = await published(req.params.slug);
    const url = `${publicBase(practice.slug)}/${section}`;
    sendHtml(res, practice, renderPublicPage(bundle, section as PublicSection, { canonicalUrl: url, embed: req.query.embed === '1' }));
  }));
}

publicRouter.get('/:slug/fragment', ah(async (req, res) => {
  const { practice, bundle } = await published(req.params.slug);
  const wanted = typeof req.query.sections === 'string' ? req.query.sections.split(',').filter((s): s is PublicSection => (ALL_SECTIONS as string[]).includes(s)) : ALL_SECTIONS;
  res.set({ 'Cache-Control': 'public, max-age=300', 'Cross-Origin-Resource-Policy': 'cross-origin' });
  res.type('html').send(renderFragment(bundle, wanted.length ? wanted : ALL_SECTIONS));
  void practice;
}));

publicRouter.get('/:slug/widget.js', ah(async (req, res) => {
  const { practice } = await published(req.params.slug);
  res.set({ 'Cache-Control': 'public, max-age=300', 'Cross-Origin-Resource-Policy': 'cross-origin', 'X-Content-Type-Options': 'nosniff' });
  res.type('application/javascript').send(widgetScript(`${publicBase(practice.slug)}/fragment`));
}));

publicRouter.get('/:slug/prices.json', ah(async (req, res) => {
  const { bundle } = await published(req.params.slug);
  res.set({ 'Cache-Control': 'public, max-age=300', 'Cross-Origin-Resource-Policy': 'cross-origin' });
  // Public disclosures only: parasiticide sales volumes are internal.
  res.json({ ...bundle, parasiticides: bundle.parasiticides.map((p) => ({ ...p, unitsSoldLastFy: undefined })) });
}));
