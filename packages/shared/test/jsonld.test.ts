import { describe, expect, it } from 'vitest';
import { buildHeadSnippet, buildPracticeJsonLd } from '../src/jsonld';
import type { OwnershipInfo, PracticeInfo } from '../src/types';

const practice: PracticeInfo = {
  name: 'Meadow Vets',
  slug: 'meadow-vets',
  websiteUrl: 'https://example.com',
  addressLine1: '1 High St',
  town: 'Exampleton',
  postcode: 'EX1 1AA',
};
const ownership: OwnershipInfo = {
  legalName: 'Meadow Vets Ltd',
  companyNumber: '01234567',
  isPartOfGroup: true,
  groupName: 'Shire Vet Group',
  practicesInGroup: 3,
};

describe('JSON-LD', () => {
  it('builds VeterinaryCare with ownership + parent organisation', () => {
    const ld = buildPracticeJsonLd(practice, ownership, 'https://example.com/prices');
    expect(ld['@type']).toBe('VeterinaryCare');
    expect(ld.legalName).toBe('Meadow Vets Ltd');
    expect(ld.parentOrganization).toEqual({ '@type': 'Organization', name: 'Shire Vet Group' });
    expect(ld.hasOfferCatalog).toMatchObject({ url: 'https://example.com/prices' });
    expect((ld.address as Record<string, string>).postalCode).toBe('EX1 1AA');
  });

  it('omits parentOrganization for independents', () => {
    const ld = buildPracticeJsonLd(practice, { ...ownership, isPartOfGroup: false, groupName: null });
    expect(ld.parentOrganization).toBeUndefined();
  });

  it('produces a script-safe head snippet', () => {
    const snippet = buildHeadSnippet({ ...practice, name: 'Evil </script><b>' }, ownership);
    expect(snippet).toContain('<script type="application/ld+json">');
    expect(snippet.match(/<\/script>/g)).toHaveLength(1);
    expect(snippet).toContain('<meta name="owner" content="Meadow Vets Ltd">');
  });
});
