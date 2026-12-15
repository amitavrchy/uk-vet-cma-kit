import {
  PRICE_BANDS, SOURCES, STATEMENTS, SURGICAL_COMPONENTS, annualPrice, buildOwnershipMetaTags, buildPracticeJsonLd, computeCarePlanSavings,
  entryPriceCells, escapeHtml as e, formatAddress, formatPence, groupPriceList, ownershipDisplayName, ownershipStatement, parasiticideTotalPence,
  safeJsonForScript, selectParasiticidesForList, usesSpeciesBands, type CarePlanInfo, type PracticeBundle, type PriceListEntry,
} from '@cma/shared';

/**
 * Public HTML rendering (hosted page, widget fragment). EVERY dynamic value goes through escapeHtml
 * (`e`); URLs are additionally restricted to http(s) by `safeUrl`.
 */
export type PublicSection = 'prices' | 'parasiticides' | 'care-plans' | 'practice-information';
export const ALL_SECTIONS: PublicSection[] = ['prices', 'parasiticides', 'care-plans', 'practice-information'];

const safeUrl = (u: string | null | undefined): string | null => (u && /^https?:\/\//i.test(u) ? u : null);
const link = (url: string | null | undefined, text: string) => {
  const u = safeUrl(url);
  return u ? `<a href="${e(u)}" rel="noopener noreferrer" target="_blank">${e(text)}</a>` : e(text);
};

export const PUBLIC_CSS = `
.cmaw{font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1d2b2b;max-width:980px;margin:0 auto}
.cmaw h2{font-size:1.4rem;margin:2rem 0 .5rem;border-bottom:2px solid #0b6e6e;padding-bottom:.25rem}
.cmaw h3{font-size:1.1rem;margin:1.4rem 0 .4rem;color:#0b4f4f}
.cmaw table{border-collapse:collapse;width:100%;margin:.4rem 0 1rem}
.cmaw th,.cmaw td{text-align:left;vertical-align:top;border-bottom:1px solid #dfe7e7;padding:.45rem .5rem}
.cmaw th{background:#f2f7f7;font-size:.85rem}
.cmaw td.price{white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums}
.cmaw .note{background:#f7fafa;border-left:4px solid #0b6e6e;padding:.6rem .8rem;margin:.8rem 0;font-size:.92rem}
.cmaw .muted{color:#5a6b6b;font-size:.88rem}
.cmaw .tag{display:inline-block;font-size:.72rem;background:#e3f1f1;color:#0b4f4f;border-radius:4px;padding:0 .35rem;margin-left:.3rem}
.cmaw ul.comp{list-style:none;padding:0;margin:.2rem 0 0;font-size:.85rem}
.cmaw .band{display:flex;justify-content:space-between;gap:1rem}
.cmaw .plan{border:1px solid #cfdcdc;border-radius:8px;padding:1rem;margin:1rem 0}
.cmaw .saving{display:grid;grid-template-columns:1fr 1fr;gap:1rem}
.cmaw .saving>div{border:2px solid #0b6e6e;border-radius:8px;padding:.7rem}
.cmaw a{color:#0b5c9e}
@media(max-width:640px){.cmaw .saving{grid-template-columns:1fr}.cmaw th,.cmaw td{padding:.35rem .25rem}}
`;

function priceCell(en: PriceListEntry, bandsInUse: boolean): string {
  if (en.status === 'REFERRED') return `<span class="muted">Not offered — referred to a third party${en.thirdPartyName ? ` (${link(en.thirdPartyUrl, en.thirdPartyName)})` : ''}</span>`;
  if (en.status === 'NOT_OFFERED') return '<span class="muted">Not offered</span>';
  if (en.pricingMode === 'SINGLE') {
    const ooh = en.oohPricePence !== null ? `<div class="muted">Out of hours: ${e(formatPence(en.oohPricePence))}</div>` : '';
    return `${e(formatPence(en.pricePence))}${ooh}`;
  }
  const cells = entryPriceCells(en).filter((c) => c.pricePence !== null);
  if (cells.length === 0) return '<span class="muted">Not offered</span>';
  void bandsInUse;
  return cells
    .map((c) => `<div class="band"><span>${e(c.label)}</span><span>${e(formatPence(c.pricePence))}${c.oohPricePence !== null ? ` <span class="muted">(out of hours ${e(formatPence(c.oohPricePence))})</span>` : ''}</span></div>`)
    .join('');
}

function details(en: PriceListEntry, marker: string, b: PracticeBundle): string {
  const out: string[] = [];
  if (en.status === 'OFFERED') {
    if (en.durationMinutes) out.push(`Standard appointment: ${en.durationMinutes} minutes`);
    if (en.additionalAnimalPricePence !== null) out.push(`Each additional animal on the same certificate: ${e(formatPence(en.additionalAnimalPricePence))}`);
    if (en.infoUrl) out.push(link(en.infoUrl, 'What is included in our pet care plans'));
    if (marker === '*') {
      out.push(
        `<ul class="comp">${SURGICAL_COMPONENTS.map((c) => `<li>${en.components[c.key] ? '&#9745;' : '&#9744;'} ${e(c.label)}</li>`).join('')}</ul>`,
      );
    }
    if (marker === '**') {
      const outsourcedOoh = en.code === 'OOH_CONSULTATION' ? b.practice.oohProvider : null;
      const name = en.thirdPartyName || outsourcedOoh?.tradingName;
      if (name) out.push(`Provided by ${link(en.thirdPartyUrl || outsourcedOoh?.website, name)}`);
    }
  }
  return out.map((x) => `<div>${x}</div>`).join('');
}

export function renderPriceListSection(b: PracticeBundle): string {
  const sections = groupPriceList(b.prices);
  const bands = usesSpeciesBands(b.prices);
  const upd = b.lastUpdated ? `<p class="muted">Last updated ${e(b.lastUpdated.slice(0, 10))}.</p>` : '';
  const std = new Map<string, number>();
  for (const en of b.prices) if (en.status === 'OFFERED') std.set(en.code, (std.get(en.code) ?? 0) + 1);
  const body = sections
    .map(({ category, rows }) => {
      const tr = rows
        .map(({ service, entry }) => {
          const multi = (std.get(entry.code) ?? 0) > 1;
          const label = `${e(service.name)}${service.marker ? e(service.marker) : ''}${entry.variant ? ` — ${e(entry.variant)}` : ''}`;
          const stdTag = multi && entry.status === 'OFFERED' && entry.isStandardOption ? '<span class="tag">Standard option</span>' : '';
          return `<tr><td>${label}${stdTag}${details(entry, service.marker, b)}</td><td class="price">${priceCell(entry, bands)}</td></tr>`;
        })
        .join('');
      return `<h3>${category.number}. ${e(category.name)}${category.note ? ` <span class="muted">(${e(category.note)})</span>` : ''}</h3><table><thead><tr><th>Service</th><th style="text-align:right">Price (inc. VAT)</th></tr></thead><tbody>${tr}</tbody></table>`;
    })
    .join('');
  return `<section id="price-list"><h2>Price list — ${e(b.practice.name)}</h2>
<p>${e(STATEMENTS.vat)} ${e(STATEMENTS.notOffered)}</p>
<div class="note">${e(STATEMENTS.typicalCase)}</div>
<p class="muted">* ${e(STATEMENTS.checkboxes)} ** Where provided by a third party, the provider is named and linked.</p>
${b.practice.isMobile && b.practice.mobilePriceFactors ? `<div class="note"><strong>Mobile service:</strong> ${e(b.practice.mobilePriceFactors)}</div>` : ''}
${body}${upd}</section>`;
}

export function renderParasiticidesSection(b: PracticeBundle): string {
  const list = selectParasiticidesForList(b.parasiticides);
  const rows = list
    .map(
      (p) => `<tr><td><strong>${e(p.productName)}</strong><div class="muted">Brand: ${e(p.brandName)}${p.isOwnBrand ? ' <span class="tag">Own Brand Medicine</span>' : ''}</div></td>
<td>${e(p.activeIngredients.join(', '))}</td><td>${e(p.amount)}</td><td>${e(p.strength)}</td>
<td class="price">${e(formatPence(p.pricePence))}<div class="muted">VAT ${e(formatPence(p.vatPence))}</div></td>
<td>${p.additionalChargesPence ? `${e(formatPence(p.additionalChargesPence))}${p.additionalChargesDescription ? ` (${e(p.additionalChargesDescription)})` : ''}<div class="muted">Total ${e(formatPence(parasiticideTotalPence(p)))}</div>` : 'None'}</td></tr>`,
    )
    .join('');
  return `<section id="parasiticides"><h2>Parasiticide prices — ${e(b.practice.name)}</h2>
<div class="note"><strong>${e(STATEMENTS.parasiticideAdvice)}</strong></div>
<p>${e(STATEMENTS.vmdRegister)} <a href="${e(SOURCES.vmdRegister.url)}" rel="noopener noreferrer" target="_blank">VMD Register of Online Retailers</a>.</p>
${list.length ? `<table><thead><tr><th>Product (authorised name / brand)</th><th>Active ingredient(s)</th><th>Amount</th><th>Strength / dosage size</th><th style="text-align:right">Price inc. VAT</th><th>Additional charges to purchase</th></tr></thead><tbody>${rows}</tbody></table><p class="muted">This list shows our most commonly sold parasiticides. All prices include VAT.</p>` : '<p>No parasiticide prices have been published yet.</p>'}
</section>`;
}

function renderPlan(plan: CarePlanInfo): string {
  const annual = annualPrice(plan);
  const items = plan.items
    .map(
      (i) => `<tr><td>${e(i.name)}${i.oneOffInLifetime ? '<span class="tag">once in a pet\'s lifetime</span>' : ''}</td>
<td>${i.unlimited ? 'Unlimited' : e(i.accessCount ?? '—')}</td><td>${e(i.timeframe || '—')}</td>
<td class="price">${i.isParasiticide ? 'See parasiticide prices' : i.standalonePricePence !== null ? e(i.standalonePriceNote || formatPence(i.standalonePricePence)) : e(i.standalonePriceNote || '—')}</td></tr>`,
    )
    .join('');
  const sav = plan.savingsClaim !== 'NONE' ? computeCarePlanSavings(plan) : null;
  const savingHtml = sav
    ? `<h4>Savings compared with paying separately</h4><div class="saving">
<div><strong>Excluding services needed only once in a pet's lifetime</strong><br>Saving: <strong>${e(formatPence(Math.max(sav.excludingOneOff.savingPence, 0)))}</strong> a year<div class="muted">${e(sav.excludingOneOff.basis)}</div></div>
${sav.includingOneOff ? `<div><strong>Including services needed only once in a pet's lifetime</strong><br>Saving: <strong>${e(formatPence(Math.max(sav.includingOneOff.savingPence, 0)))}</strong><div class="muted">${e(sav.includingOneOff.basis)}</div></div>` : ''}
</div>`
    : '';
  const para = plan.includesParasiticides
    ? `<h4>Parasiticides</h4><p>Included: ${e(plan.includedParasiticides.join(', ') || '—')}. <a href="#parasiticides">See our parasiticide price list</a>.</p>
<p>Indicative standalone price for 12 months of parasiticide treatment (a single typical example${plan.parasiticideExampleDescription ? `: ${e(plan.parasiticideExampleDescription)}` : ''}, including dispensing fees): <strong>${e(formatPence(plan.parasiticideAnnualPricePence))}</strong>.</p>
<div class="note">${e(STATEMENTS.carePlanParasiticideAdvice)}</div>`
    : '';
  return `<div class="plan"><h3>${e(plan.name)}${plan.species ? ` <span class="muted">(${e(plan.species)})</span>` : ''}</h3>
${plan.description ? `<p>${e(plan.description)}</p>` : ''}
<p><strong>${e(formatPence(plan.monthlyPricePence))} per month</strong> — ${e(formatPence(annual))} per year (inc. VAT)</p>
<table><thead><tr><th>Included</th><th>Times available at no extra charge</th><th>Time frame</th><th style="text-align:right">Standalone price</th></tr></thead><tbody>${items}</tbody></table>
${para}${savingHtml}
<h4>Contract and cancellation</h4><ul><li>Contract duration: ${plan.contractDurationMonths ? `${e(plan.contractDurationMonths)} months` : '—'}</li><li>${plan.autoRenews ? 'Renews automatically' : 'Does not renew automatically'}</li>${plan.noticePeriodDays !== null ? `<li>Notice period to cancel: ${e(plan.noticePeriodDays)} days</li>` : ''}<li>Cancellation fees: ${e(plan.cancellationFeesSummary || '—')}</li></ul>
${plan.termsUrl ? `<p>${link(plan.termsUrl, 'Full terms and conditions')}</p>` : ''}</div>`;
}

export function renderCarePlansSection(b: PracticeBundle): string {
  const plans = b.carePlans.filter((p) => p.isActive !== false);
  return `<section id="care-plans"><h2>Pet care plans — ${e(b.practice.name)}</h2>${plans.length ? plans.map(renderPlan).join('') : '<p>We do not currently offer pet care plans.</p>'}</section>`;
}

export function renderPracticeInfoSection(b: PracticeBundle): string {
  const p = b.practice;
  const o = b.ownership;
  const group = ownershipDisplayName(o);
  const quals = p.staffQualifications?.length
    ? `<h3>Veterinary team qualifications</h3><ul>${p.staffQualifications.map((s) => `<li>${s.name ? `${e(s.name)}, ` : ''}${e(s.role)} — ${e(s.qualifications)}</li>`).join('')}</ul>`
    : '';
  const pss = p.pssAccreditations?.length
    ? `<h3>RCVS Practice Standards Scheme accreditations and awards</h3><ul>${p.pssAccreditations.map((a) => `<li>${e(a.title)} (${a.kind === 'AWARD' ? 'award' : 'accreditation'})${a.detail ? ` — ${e(a.detail)}` : ''}</li>`).join('')}</ul><p><a href="${e(SOURCES.rcvsPss.url)}" rel="noopener noreferrer" target="_blank">About the RCVS Practice Standards Scheme</a></p>`
    : '';
  const ooh = p.oohArrangement === 'OUTSOURCED' && p.oohProvider
    ? `<h3>Out-of-hours care</h3><p>Out-of-hours care is provided by <strong>${link(p.oohProvider.website, p.oohProvider.tradingName)}</strong>.</p><ul><li>Telephone: ${e(p.oohProvider.phone)}</li><li>Address: ${e(p.oohProvider.address)}</li><li>Opening times: ${e(p.oohProvider.openingTimes)}</li>${p.oohProvider.servicesDescription ? `<li>${e(p.oohProvider.servicesDescription)}</li>` : ''}${p.oohProvider.priceListUrl ? `<li>${link(p.oohProvider.priceListUrl, 'Their price list')}</li>` : ''}</ul>`
    : p.oohArrangement === 'IN_HOUSE'
      ? '<h3>Out-of-hours care</h3><p>We provide our own out-of-hours care.</p>'
      : '';
  return `<section id="practice-information"><h2>About ${e(p.name)}</h2>
<div class="note"><strong>Ownership:</strong> ${e(ownershipStatement(p.name, o))}${group && o.logoUrl && safeUrl(o.logoUrl) ? ` <img src="${e(o.logoUrl)}" alt="${e(group)} logo" style="height:1.8em;vertical-align:middle">` : ''}</div>
<ul><li>Address: ${e(formatAddress(p))}</li>${p.phone ? `<li>Telephone: ${e(p.phone)}</li>` : ''}${p.email ? `<li>Email: ${e(p.email)}</li>` : ''}${p.openingHours ? `<li>Opening hours: ${e(p.openingHours)}</li>` : ''}${p.speciesTreated?.length ? `<li>Pets treated: ${e(p.speciesTreated.join(', '))}</li>` : ''}</ul>
${quals}${pss}${ooh}</section>`;
}

export function renderSections(b: PracticeBundle, sections: PublicSection[]): string {
  const map: Record<PublicSection, () => string> = {
    prices: () => renderPriceListSection(b),
    parasiticides: () => renderParasiticidesSection(b),
    'care-plans': () => renderCarePlansSection(b),
    'practice-information': () => renderPracticeInfoSection(b),
  };
  return sections.map((s) => map[s]()).join('\n');
}

/** Embeddable fragment (widget script + iframe body): styles + sections. */
export function renderFragment(b: PracticeBundle, sections: PublicSection[] = ALL_SECTIONS): string {
  return `<style>${PUBLIC_CSS}</style><div class="cmaw">${renderSections(b, sections)}<p class="muted">Source: the Veterinary Services Market Investigation Order 2026. Prepared with the CMA Compliance Kit.</p></div>`;
}

const PAGE_TITLES: Record<PublicSection, string> = {
  prices: 'Prices and fees',
  parasiticides: 'Parasiticide prices',
  'care-plans': 'Pet care plan prices',
  'practice-information': 'Practice information and ownership',
};

/** Full HTML document for a hosted public page. Title and description use "price"/"prices" (Art 7(4)(b)). */
export function renderPublicPage(b: PracticeBundle, section: PublicSection | 'all', opts: { canonicalUrl: string; embed?: boolean }): string {
  const sections = section === 'all' || section === 'prices' ? ALL_SECTIONS : [section];
  const title = `${PAGE_TITLES[section === 'all' ? 'prices' : section]} | ${b.practice.name}`;
  const group = ownershipDisplayName(b.ownership);
  const desc = `Prices for ${b.practice.name}: price list, parasiticide prices and pet care plan prices. ${ownershipStatement(b.practice.name, b.ownership)}`;
  const jsonLd = safeJsonForScript(buildPracticeJsonLd(b.practice, b.ownership, opts.canonicalUrl));
  const nav = ALL_SECTIONS.map((s) => `<a href="${e(opts.canonicalUrl.replace(/\/[^/]*$/, `/${s}`))}">${e(PAGE_TITLES[s])}</a>`).join(' · ');
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(title)}</title><meta name="description" content="${e(desc)}">
<link rel="canonical" href="${e(opts.canonicalUrl)}">
${buildOwnershipMetaTags(b.practice, b.ownership).filter((t) => !t.startsWith('<meta name="description"')).join('\n')}
<script type="application/ld+json">${jsonLd}</script>
<style>body{margin:0;padding:1rem}${PUBLIC_CSS}.cmaw .own{background:#0b4f4f;color:#fff;padding:.6rem 1rem;margin:-1rem -1rem 1rem}.cmaw .own a{color:#fff}.cmaw nav{margin:.5rem 0 1rem}</style></head>
<body><div class="cmaw">${opts.embed ? '' : `<div class="own">${e(ownershipStatement(b.practice.name, b.ownership))}</div><nav aria-label="Price pages">${nav}</nav>`}
${renderSections(b, sections)}
<p class="muted">Source: the Veterinary Services Market Investigation Order 2026. Prepared with the CMA Compliance Kit.</p></div></body></html>`;
}

/** The <script> served at /public/:slug/widget.js — injects the fragment into [data-cma-prices] (or after the script tag). */
export function widgetScript(fragmentUrl: string): string {
  return `(function(){
  var url=${JSON.stringify(fragmentUrl)};
  var me=document.currentScript;
  function mount(){
    var t=document.querySelector('[data-cma-prices]');
    if(!t){t=document.createElement('div');t.setAttribute('data-cma-prices','');if(me&&me.parentNode){me.parentNode.insertBefore(t,me.nextSibling);}else{document.body.appendChild(t);}}
    fetch(url,{credentials:'omit'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.text();})
      .then(function(html){var root=t.attachShadow?(t.shadowRoot||t.attachShadow({mode:'open'})):t;root.innerHTML=html;})
      .catch(function(){t.textContent='Prices are temporarily unavailable. Please contact the practice.';});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();`;
}
