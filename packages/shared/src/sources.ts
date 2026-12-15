/**
 * Official sources the compliance logic is based on. Shown as citations in the UI / public pages
 * and listed in docs/COMPLIANCE_SOURCES.md.
 */
export const SOURCES = {
  publication: {
    title: 'Veterinary Services Market Investigation Order 2026 and RCVS Undertakings 2026 (publication page)',
    url: 'https://www.gov.uk/government/publications/veterinary-services-market-investigation-order-2026-and-veterinary-services-market-investigation-royal-college-of-veterinary-surgeons-undertakings-202',
  },
  order: {
    title: 'The Veterinary Services Market Investigation Order 2026',
    url: 'https://assets.publishing.service.gov.uk/media/6ab237c14c0f475de0a66b27/__Veterinary_Services_Market_Investigation_Order_2026__.pdf',
  },
  schedule1: {
    title: 'Schedule 1: Price List Schedule',
    url: 'https://assets.publishing.service.gov.uk/media/6ab140b36f33840efbeb540b/schedule_1_price_list_schedule.pdf',
  },
  annex1: {
    title: 'Annex 1: Indicative price list',
    url: 'https://assets.publishing.service.gov.uk/media/6ab14ba94c0f475de0a66b04/annex_1_indicative_price_list__1_.pdf',
  },
  annex2: {
    title: 'Annex 2: Pet Care Plans illustrative example',
    url: 'https://assets.publishing.service.gov.uk/media/6ab141ef1d3e9dd2a4a560b2/annex_2_pet_care_plans_illustrative_example__1_.pdf',
  },
  explanatoryNote: {
    title: 'Explanatory note to the Order',
    url: 'https://assets.publishing.service.gov.uk/media/6ab14876d52ca1fccea560af/explanatory_note__2_.pdf',
  },
  smallBusinessGuidance: {
    title: "Small veterinary businesses: complying with the CMA's Order (GOV.UK guidance)",
    url: 'https://www.gov.uk/guidance/small-veterinary-businesses-complying-with-the-cmas-order',
  },
  vmdRegister: {
    title: 'VMD Register of Online Retailers',
    url: 'https://vmd.defra.gov.uk/register/online-retailers',
  },
  rcvsPss: {
    title: 'RCVS Practice Standards Scheme — accredited practices (information for animal owners)',
    url: 'https://www.rcvs.org.uk/animal-owners/accredited-practices',
  },
  rcvsFindAVet: {
    title: 'RCVS Find a Vet',
    url: 'https://www.rcvs.org.uk/animal-owners/find-a-vet',
  },
  bankHolidays: {
    title: 'UK bank holidays (GOV.UK JSON feed)',
    url: 'https://www.gov.uk/bank-holidays.json',
  },
} as const;

export type SourceKey = keyof typeof SOURCES;

/** A short citation such as "Order Art 7(2)(e)" with a URL, for UI tooltips/links. */
export interface Citation {
  label: string;
  url: string;
}

export function cite(ref: string, source: SourceKey = 'order'): Citation {
  return { label: ref, url: SOURCES[source].url };
}

/** Requirement → citation map used across UI, checklist and docs. */
export const CITATIONS = {
  ownership: cite('Order Art 5'),
  ownershipMetadata: cite('Order Art 5(4)(b)'),
  practiceInfo: cite('Order Art 6 + "Practice Information" definition (Art 2)'),
  priceList: cite('Order Art 7'),
  scheduleNames: cite('Order Art 7(2)(a); Schedule 1', 'schedule1'),
  variants: cite('Order Art 7(2)(b)'),
  speciesWeight: cite('Order Art 7(2)(c)'),
  components: cite('Order Art 7(2)(e)'),
  vat: cite('Order Art 7(2)(f)'),
  oohPrices: cite('Order Art 7(2)(h)'),
  oohOutsourced: cite('Order Art 7(2)(i)'),
  cremation: cite('Order Art 7(2)(j)'),
  typicalCase: cite('Order Art 7(2)(l)'),
  mobile: cite('Order Art 7(2)(m)'),
  oneClick: cite('Order Art 7(4)(a)'),
  priceTerms: cite('Order Art 7(4)(b)'),
  referral: cite('Order Art 7(7)'),
  parasiticides: cite('Order Art 8 + "Parasiticide Price List" definition (Art 2)'),
  mostCommon: cite('Order Art 2, "Most Common Parasiticides"'),
  carePlans: cite('Order Art 9 + "Pet Care Plan Standard Information" definition (Art 2)'),
  carePlanParasiticides: cite('Order Art 9(4)'),
  savings: cite('Order Art 9(5)-(8); Annex 2', 'annex2'),
  rcvs: cite('Order Art 10'),
  compliance: cite('Order Art 3'),
  workingDay: cite('Order Art 2, "Working Day"'),
} as const satisfies Record<string, Citation>;
