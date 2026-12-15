import { Router } from 'express';
import {
  buildHeadSnippet, buildOwnershipBannerHtml, buildRcvsExport, daysUntil, escapeHtml, evaluateChecklist, rcvsExportToCsv, smallBusinessDeadlines, SOURCES,
} from '@cma/shared';
import { ah } from '../lib/http';
import { practiceForUser } from '../lib/auth';
import { hostedUrls, loadBundle, publishedUrls } from '../services/bundle.service';
import { renderReceptionPdf } from '../services/pdf.service';

/** Mounted at /api/practices/:id */
export const complianceRouter = Router({ mergeParams: true });

complianceRouter.get('/compliance', ah(async (req, res) => {
  const p = await practiceForUser(req, req.params.id);
  const { bundle } = await loadBundle({ id: p.id });
  const checklist = evaluateChecklist(bundle);
  const deadlines = smallBusinessDeadlines().map((d) => ({ ...d, daysRemaining: daysUntil(d.date) }));
  res.json({ checklist, deadlines, sources: SOURCES });
}));

complianceRouter.get('/rcvs.json', ah(async (req, res) => {
  const p = await practiceForUser(req, req.params.id);
  const { bundle } = await loadBundle({ id: p.id });
  res.set('Content-Disposition', `attachment; filename="${p.slug}-rcvs-find-a-vet.json"`).json(buildRcvsExport(bundle, { urls: publishedUrls(p) }));
}));

complianceRouter.get('/rcvs.csv', ah(async (req, res) => {
  const p = await practiceForUser(req, req.params.id);
  const { bundle } = await loadBundle({ id: p.id });
  res.type('text/csv').set('Content-Disposition', `attachment; filename="${p.slug}-rcvs-find-a-vet.csv"`).send(rcvsExportToCsv(buildRcvsExport(bundle, { urls: publishedUrls(p) })));
}));

complianceRouter.get('/reception.pdf', ah(async (req, res) => {
  const p = await practiceForUser(req, req.params.id);
  const { bundle } = await loadBundle({ id: p.id });
  const pdf = await renderReceptionPdf(bundle);
  res.type('application/pdf').set('Content-Disposition', `inline; filename="${p.slug}-reception-prices.pdf"`).send(pdf);
}));

/** Copy-paste snippets for the practice website. */
complianceRouter.get('/website', ah(async (req, res) => {
  const p = await practiceForUser(req, req.params.id);
  const { bundle } = await loadBundle({ id: p.id });
  const urls = hostedUrls(p.slug);
  res.json({
    urls,
    published: p.isPublished,
    headSnippet: buildHeadSnippet(bundle.practice, bundle.ownership, urls.priceList),
    ownershipBannerHtml: buildOwnershipBannerHtml(bundle.practice, bundle.ownership),
    homepageLinkHtml: `<a href="${escapeHtml(urls.priceList)}">Prices</a>`,
    scriptEmbed: `<div data-cma-prices></div>\n<script async src="${escapeHtml(urls.widgetScript)}"></script>`,
    iframeEmbed: `<iframe src="${escapeHtml(urls.priceList)}?embed=1" title="Prices" style="width:100%;min-height:900px;border:0" loading="lazy"></iframe>`,
  });
}));
