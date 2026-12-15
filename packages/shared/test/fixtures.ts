import {
  SCHEDULE_SERVICES, SURGICAL_COMPONENT_KEYS, blankEntry, type CarePlanInfo, type ParasiticideInfo, type PracticeBundle, type PriceListEntry,
} from '../src';

/** A fully complete practice bundle: should pass every checklist item. */
export function completeBundle(): PracticeBundle {
  const prices: PriceListEntry[] = SCHEDULE_SERVICES.map((s, i) => {
    const e: PriceListEntry = { ...blankEntry(s.code, i), status: 'OFFERED', pricePence: 5000 + i * 100 };
    if (s.requiredInfo.includes('DURATION_MINUTES')) e.durationMinutes = 20;
    if (s.requiredInfo.includes('ADDITIONAL_ANIMAL_CHARGE')) e.additionalAnimalPricePence = 1500;
    if (s.requiredInfo.includes('PLAN_INFO_LINK')) e.infoUrl = 'https://example.com/plans';
    if (s.requiredInfo.includes('COMPONENT_CHECKBOXES')) e.components = Object.fromEntries(SURGICAL_COMPONENT_KEYS.map((k, n) => [k, n % 2 === 0]));
    if (s.requiredInfo.includes('THIRD_PARTY_PROVIDER')) {
      e.thirdPartyName = 'Third Party Ltd';
      e.thirdPartyUrl = 'https://example.com/third';
    }
    return e;
  });
  const para: ParasiticideInfo = {
    id: 'p1', productName: 'Full Product Name 10 mg', brandName: 'Brand', isOwnBrand: false, activeIngredients: ['X'], amount: '3 tablets', strength: '10 mg; dogs 5-10kg',
    pricePence: 1200, vatPence: 200, additionalChargesPence: null, unitsSoldLastFy: 500,
  };
  const plan: CarePlanInfo = {
    id: 'c1', name: 'Plan', isActive: true, monthlyPricePence: 1667, annualPricePence: 20000, contractDurationMonths: 12, autoRenews: true, noticePeriodDays: 30, cancellationFeesSummary: 'None',
    includesParasiticides: true, includedParasiticides: ['Brand'], parasiticideAnnualPricePence: 10000, parasiticideExampleDescription: 'Typical medium dog', savingsClaim: 'QUANTIFIED',
    items: [
      { name: 'Booster', accessCount: 1, unlimited: false, oneOffInLifetime: false, timeframe: 'per year', standalonePricePence: 3800, savingsUse: 'RECURRING' },
      { name: 'Consultations', accessCount: 2, unlimited: false, oneOffInLifetime: false, timeframe: 'per year', standalonePricePence: 4800, savingsUse: 'RECURRING' },
      { name: 'Worming', accessCount: 1, unlimited: false, oneOffInLifetime: false, timeframe: 'per year', standalonePricePence: null, isParasiticide: true, savingsUse: 'RECURRING' },
      { name: 'Microchip', accessCount: 1, unlimited: false, oneOffInLifetime: true, timeframe: 'once', standalonePricePence: 2500, savingsUse: 'ONE_OFF' },
    ],
  };
  return {
    practice: {
      name: 'Test Vets', slug: 'test-vets', websiteUrl: 'https://example.com', phone: '01234 567890', email: 'a@example.com', addressLine1: '1 St', town: 'Town', postcode: 'AB1 2CD',
      openingHours: 'Mon-Fri 9-5', speciesTreated: ['Dogs'], staffQualifications: [{ role: 'Vet', qualifications: 'BVSc' }], oohArrangement: 'IN_HOUSE', isPublished: true, homepageLinkConfirmed: true,
    },
    ownership: { legalName: 'Test Vets Ltd', ownershipType: 'INDEPENDENT', practiceCount: 1 },
    prices,
    parasiticides: [para],
    carePlans: [plan],
    lastUpdated: '2027-01-01T00:00:00.000Z',
  };
}
