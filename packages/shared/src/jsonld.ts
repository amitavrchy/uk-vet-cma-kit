import type { OwnershipInfo, PracticeInfo } from './types';

/**
 * schema.org JSON-LD for the practice website, including ownership info
 * (CMA: ownership must be on the homepage AND in website metadata).
 */
export function buildPracticeJsonLd(practice: PracticeInfo, ownership: OwnershipInfo, priceListUrl?: string): Record<string, unknown> {
  const owner: Record<string, unknown> = {
    '@type': 'Organization',
    name: ownership.legalName,
    ...(ownership.companyNumber ? { identifier: { '@type': 'PropertyValue', propertyID: 'UK Companies House number', value: ownership.companyNumber } } : {}),
  };
  const parent = ownership.isPartOfGroup && (ownership.groupName || ownership.ultimateOwner)
    ? { '@type': 'Organization', name: ownership.ultimateOwner || ownership.groupName }
    : undefined;

  return {
    '@context': 'https://schema.org',
    '@type': 'VeterinaryCare',
    name: practice.name,
    ...(practice.websiteUrl ? { url: practice.websiteUrl } : {}),
    ...(practice.phone ? { telephone: practice.phone } : {}),
    ...(practice.email ? { email: practice.email } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress: [practice.addressLine1, practice.addressLine2].filter(Boolean).join(', '),
      addressLocality: practice.town,
      postalCode: practice.postcode,
      addressCountry: 'GB',
    },
    ...(parent ? { parentOrganization: parent } : {}),
    // schema.org has no "owner" on LocalBusiness; `funder`/`parentOrganization` are the closest.
    // We expose the legal owner via `legalName` + a dedicated additionalProperty for clarity.
    legalName: ownership.legalName,
    additionalProperty: [
      { '@type': 'PropertyValue', name: 'Owned by', value: ownership.legalName },
      { '@type': 'PropertyValue', name: 'Part of a group', value: ownership.isPartOfGroup ? 'Yes' : 'No' },
      ...(ownership.isPartOfGroup ? [{ '@type': 'PropertyValue', name: 'Practices in group', value: ownership.practicesInGroup }] : []),
    ],
    ...(owner.identifier ? { identifier: owner.identifier } : {}),
    ...(priceListUrl ? { hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Price list', url: priceListUrl } } : {}),
  };
}

/** Escape JSON for safe embedding inside a <script> tag. */
export function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data, null, 2).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function escapeAttr(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Full copy-paste snippet for the practice website <head>. */
export function buildHeadSnippet(practice: PracticeInfo, ownership: OwnershipInfo, priceListUrl?: string): string {
  const jsonLd = buildPracticeJsonLd(practice, ownership, priceListUrl);
  const ownerText = ownership.isPartOfGroup && ownership.groupName
    ? `${practice.name} is owned by ${ownership.legalName}, part of ${ownership.groupName}.`
    : `${practice.name} is owned by ${ownership.legalName}.`;
  return [
    `<meta name="owner" content="${escapeAttr(ownership.legalName)}">`,
    `<meta name="description" content="${escapeAttr(ownerText)}">`,
    `<script type="application/ld+json">`,
    safeJsonForScript(jsonLd),
    `</script>`,
  ].join('\n');
}
