import type { CarePlanInfo, OwnershipInfo, PracticeInfo, PriceItemInput } from './types';

/**
 * Export feed for RCVS "Find a Vet".
 * TODO(compliance): the RCVS data specification for CMA fields is not yet final in this scaffold —
 * align field names/format with RCVS guidance once published and add schema validation.
 */
export interface RcvsFeed {
  schemaVersion: '0.1-draft';
  generatedAt: string;
  practice: {
    rcvsPracticeId: string | null;
    name: string;
    address: string;
    postcode: string;
    website: string | null;
    speciesTreated: string[];
    outOfHoursProvider: string | null;
  };
  ownership: OwnershipInfo;
  prices: { code: string; name: string; qualifier: string | null; priceType: string; pricePence: number | null; maxPricePence: number | null }[];
  carePlans: { name: string; monthlyPricePence: number; inclusions: string[] }[];
}

export function buildRcvsFeed(
  practice: PracticeInfo,
  ownership: OwnershipInfo,
  prices: PriceItemInput[],
  carePlans: CarePlanInfo[] = [],
  now: Date = new Date(),
): RcvsFeed {
  return {
    schemaVersion: '0.1-draft',
    generatedAt: now.toISOString(),
    practice: {
      rcvsPracticeId: practice.rcvsPracticeId ?? null,
      name: practice.name,
      address: [practice.addressLine1, practice.addressLine2, practice.town].filter(Boolean).join(', '),
      postcode: practice.postcode,
      website: practice.websiteUrl ?? null,
      speciesTreated: practice.speciesTreated ?? [],
      outOfHoursProvider: practice.outOfHoursProvider ?? null,
    },
    ownership,
    prices: prices
      .filter((p) => p.category !== 'OTHER')
      .map((p) => ({
        code: p.code,
        name: p.name,
        qualifier: p.qualifier ?? null,
        priceType: p.priceType,
        pricePence: p.pricePence,
        maxPricePence: p.maxPricePence ?? null,
      })),
    carePlans: carePlans.map((c) => ({ name: c.name, monthlyPricePence: c.monthlyPricePence, inclusions: c.inclusions })),
  };
}
