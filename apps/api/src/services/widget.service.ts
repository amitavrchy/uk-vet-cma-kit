import { formatPence, type PracticeInfo, type PriceItemInput, type CarePlanInfo } from '@cma/shared';

const esc = (s: string | null | undefined) =>
  (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function formatPriceItem(i: PriceItemInput): string {
  if (i.pricePence === null) return 'Price on request';
  if (i.priceType === 'FROM') return `from ${formatPence(i.pricePence)}`;
  if (i.priceType === 'RANGE' && i.maxPricePence != null) return `${formatPence(i.pricePence)} – ${formatPence(i.maxPricePence)}`;
  return formatPence(i.pricePence);
}

function table(title: string, items: PriceItemInput[]): string {
  if (items.length === 0) return '';
  const rows = items
    .map((i) => `<tr><td>${esc(i.name)}${i.qualifier ? ` <small>(${esc(i.qualifier)})</small>` : ''}</td><td class="p">${esc(formatPriceItem(i))}</td></tr>`)
    .join('');
  return `<h2>${esc(title)}</h2><table><tbody>${rows}</tbody></table>`;
}

/**
 * Public, standalone price-list page. Practices link to this from their homepage
 * (CMA: price list ≤ 1 click from homepage) or embed it via the iframe widget.
 */
export function renderPublicPriceListHtml(
  practice: PracticeInfo,
  ownerLegalName: string,
  items: PriceItemInput[],
  carePlans: CarePlanInfo[],
  lastUpdated: Date | null,
): string {
  const plans = carePlans.length
    ? `<h2>Pet care plans</h2><ul>${carePlans
        .map((c) => `<li><strong>${esc(c.name)}</strong> — ${esc(formatPence(c.monthlyPricePence))}/month${c.inclusions.length ? `: ${esc(c.inclusions.join(', '))}` : ''}</li>`)
        .join('')}</ul>`
    : '';
  return `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(practice.name)} — Price list</title>
<style>body{font-family:system-ui,sans-serif;max-width:760px;margin:1rem auto;padding:0 1rem;color:#1a1a1a}table{width:100%;border-collapse:collapse}td{padding:.4rem;border-bottom:1px solid #eee}td.p{text-align:right;white-space:nowrap}small{color:#666}footer{margin-top:2rem;font-size:.85rem;color:#555}</style>
</head><body>
<h1>${esc(practice.name)} — Price list</h1>
<p>All prices include VAT. ${esc(practice.name)} is owned by ${esc(ownerLegalName)}.</p>
${table('Standard services', items.filter((i) => i.category === 'STANDARD'))}
${table('Parasiticides (flea, tick & worm treatments)', items.filter((i) => i.category === 'PARASITICIDE'))}
${table('Other services', items.filter((i) => i.category === 'OTHER'))}
${plans}
<footer>Last updated: ${lastUpdated ? lastUpdated.toISOString().slice(0, 10) : 'n/a'}</footer>
</body></html>`;
}

/** Copy-paste snippets for the practice website. */
export function buildEmbedSnippets(baseUrl: string, slug: string) {
  const pageUrl = `${baseUrl}/public/${encodeURIComponent(slug)}/prices`;
  return {
    pageUrl,
    homepageLink: `<a href="${pageUrl}">Our prices</a>`,
    iframe: `<iframe src="${pageUrl}" title="Price list" style="width:100%;min-height:800px;border:0" loading="lazy"></iframe>`,
  };
}
