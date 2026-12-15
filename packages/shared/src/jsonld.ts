import type { OwnershipInfo, PracticeInfo } from './types';
import { ownershipDisplayName, ownershipStatement } from './practice';

/**
 * schema.org JSON-LD for the practice website. Article 5(4)(b) requires the Main Entity name /
 * Group Trading Name in the metadata of ALL webpages; Art 5(4)(c)–(d) concern search and map results,
 * which structured data helps with (but cannot guarantee — Art 5(5)).
 */
export function buildPracticeJsonLd(practice: PracticeInfo, ownership: OwnershipInfo, priceListUrl?: string): Record<string, unknown> {
  const group = ownershipDisplayName(ownership);
  const parent = group
    ? {
        '@type': 'Organization',
        name: group,
        ...(ownership.mainEntityName && ownership.mainEntityName !== group ? { legalName: ownership.mainEntityName } : {}),
        ...(ownership.logoUrl ? { logo: ownership.logoUrl } : {}),
      }
    : undefined;
  const operator = {
    '@type': 'Organization',
    name: ownership.legalName,
    legalName: ownership.legalName,
    ...(ownership.companyNumber ? { identifier: { '@type': 'PropertyValue', propertyID: 'Companies House number', value: ownership.companyNumber } } : {}),
    ...(parent ? { parentOrganization: parent } : {}),
  };
  return {
    '@context': 'https://schema.org',
    '@type': ['VeterinaryCare', 'LocalBusiness'],
    name: practice.name,
    description: ownershipStatement(practice.name, ownership),
    ...(practice.websiteUrl ? { url: practice.websiteUrl } : {}),
    ...(practice.phone ? { telephone: practice.phone } : {}),
    ...(practice.email ? { email: practice.email } : {}),
    ...(practice.openingHours ? { openingHours: practice.openingHours } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress: [practice.addressLine1, practice.addressLine2].filter(Boolean).join(', '),
      addressLocality: practice.town,
      ...(practice.county ? { addressRegion: practice.county } : {}),
      postalCode: practice.postcode,
      addressCountry: 'GB',
    },
    ...(parent ? { parentOrganization: parent, brand: { '@type': 'Brand', name: group, ...(ownership.logoUrl ? { logo: ownership.logoUrl } : {}) } } : {}),
    // Structured ownership: the Veterinary Business operating the practice.
    ...(group ? { memberOf: operator } : { founder: operator }),
    additionalProperty: [
      { '@type': 'PropertyValue', name: 'Ownership', value: group ? `Part of ${group}` : `Independent — owned by ${ownership.legalName}` },
      ...(group ? [{ '@type': 'PropertyValue', name: 'Main Entity', value: ownership.mainEntityName || group }] : []),
    ],
    ...(priceListUrl ? { hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Prices', url: priceListUrl } } : {}),
  };
}

/** Escape JSON for safe embedding inside a <script> tag. */
export function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data, null, 2)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function escapeHtml(v: string | number | null | undefined): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Ownership meta tags for EVERY page <head> (Art 5(4)(b)). */
export function buildOwnershipMetaTags(practice: PracticeInfo, ownership: OwnershipInfo): string[] {
  const group = ownershipDisplayName(ownership);
  const statement = ownershipStatement(practice.name, ownership);
  return [
    `<meta name="author" content="${escapeHtml(group ?? ownership.legalName)}">`,
    `<meta name="owner" content="${escapeHtml(ownership.legalName)}">`,
    ...(group ? [`<meta name="parent-organization" content="${escapeHtml(group)}">`] : []),
    `<meta name="description" content="${escapeHtml(statement)} See our prices and fees online.">`,
    `<meta property="og:site_name" content="${escapeHtml(group ? `${practice.name} — part of ${group}` : practice.name)}">`,
  ];
}

/** Full copy-paste snippet for the practice website <head>. */
export function buildHeadSnippet(practice: PracticeInfo, ownership: OwnershipInfo, priceListUrl?: string): string {
  const jsonLd = buildPracticeJsonLd(practice, ownership, priceListUrl);
  return [
    `<!-- CMA Compliance Kit: ownership metadata (Order Art 5(4)(b)) — add to the <head> of every page -->`,
    ...buildOwnershipMetaTags(practice, ownership),
    `<script type="application/ld+json">`,
    safeJsonForScript(jsonLd),
    `</script>`,
  ].join('\n');
}

/** Homepage banner HTML (Art 5(4)(a): Clear and Prominent, top banner where available). */
export function buildOwnershipBannerHtml(practice: PracticeInfo, ownership: OwnershipInfo): string {
  const group = ownershipDisplayName(ownership);
  const logo = group && ownership.logoUrl ? `<img src="${escapeHtml(ownership.logoUrl)}" alt="${escapeHtml(group)} logo" style="height:1.6em;vertical-align:middle;margin-right:.4em">` : '';
  return `<div class="cma-ownership" style="font-size:1rem;font-weight:600;padding:.5rem 1rem;background:#f4f7f7;border-bottom:1px solid #d5dede">${logo}${escapeHtml(ownershipStatement(practice.name, ownership))}</div>`;
}
