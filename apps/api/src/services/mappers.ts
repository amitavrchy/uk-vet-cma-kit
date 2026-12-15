import type { CarePlan, Organisation, Parasiticide, Practice, PriceItem } from '@prisma/client';
import type {
  BandPrices, CarePlanInfo, CarePlanItem, ComponentFlags, OohProviderInfo, OwnershipInfo, ParasiticideInfo, PracticeBundle, PracticeInfo,
  PriceListEntry, PssAccreditation, StaffQualification,
} from '@cma/shared';

export function toPriceEntry(r: PriceItem): PriceListEntry {
  return {
    code: r.code,
    variant: r.variant,
    isStandardOption: r.isStandardOption,
    status: r.status,
    pricingMode: r.pricingMode,
    pricePence: r.pricePence,
    bandPrices: (r.bandPrices ?? {}) as BandPrices,
    oohPricePence: r.oohPricePence,
    oohBandPrices: (r.oohBandPrices ?? {}) as BandPrices,
    durationMinutes: r.durationMinutes,
    additionalAnimalPricePence: r.additionalAnimalPricePence,
    infoUrl: r.infoUrl,
    components: (r.components ?? {}) as ComponentFlags,
    thirdPartyName: r.thirdPartyName,
    thirdPartyUrl: r.thirdPartyUrl,
    sortOrder: r.sortOrder,
  };
}

export function toParasiticide(r: Parasiticide): ParasiticideInfo {
  return {
    id: r.id,
    productName: r.productName,
    brandName: r.brandName,
    isOwnBrand: r.isOwnBrand,
    activeIngredients: r.activeIngredients,
    amount: r.amount,
    strength: r.strength,
    species: r.species,
    pricePence: r.pricePence,
    vatPence: r.vatPence,
    additionalChargesPence: r.additionalChargesPence,
    additionalChargesDescription: r.additionalChargesDescription,
    unitsSoldLastFy: r.unitsSoldLastFy,
    alwaysShow: r.alwaysShow,
  };
}

export function toCarePlan(r: CarePlan): CarePlanInfo {
  return {
    id: r.id,
    name: r.name,
    species: r.species,
    description: r.description,
    isActive: r.isActive,
    items: (r.items ?? []) as unknown as CarePlanItem[],
    monthlyPricePence: r.monthlyPricePence,
    annualPricePence: r.annualPricePence,
    contractDurationMonths: r.contractDurationMonths,
    autoRenews: r.autoRenews,
    noticePeriodDays: r.noticePeriodDays,
    cancellationFeesSummary: r.cancellationFeesSummary,
    termsUrl: r.termsUrl,
    includesParasiticides: r.includesParasiticides,
    includedParasiticides: r.includedParasiticides,
    parasiticideAnnualPricePence: r.parasiticideAnnualPricePence,
    parasiticideExampleDescription: r.parasiticideExampleDescription,
    savingsClaim: r.savingsClaim,
  };
}

export function toPracticeInfo(r: Practice): PracticeInfo {
  return {
    name: r.name,
    slug: r.slug,
    websiteUrl: r.websiteUrl,
    phone: r.phone,
    email: r.email,
    addressLine1: r.addressLine1,
    addressLine2: r.addressLine2,
    town: r.town,
    county: r.county,
    postcode: r.postcode,
    openingHours: r.openingHours,
    rcvsPracticeId: r.rcvsPracticeId,
    speciesTreated: r.speciesTreated,
    isMobile: r.isMobile,
    mobilePriceFactors: r.mobilePriceFactors,
    staffQualifications: (r.staffQualifications ?? []) as unknown as StaffQualification[],
    pssAccreditations: (r.pssAccreditations ?? []) as unknown as PssAccreditation[],
    oohArrangement: r.oohArrangement,
    oohProvider: (r.oohProvider ?? null) as unknown as OohProviderInfo | null,
    priceListPageUrl: r.priceListPageUrl,
    parasiticidePageUrl: r.parasiticidePageUrl,
    carePlanPageUrl: r.carePlanPageUrl,
    practiceInfoPageUrl: r.practiceInfoPageUrl,
    isPublished: r.isPublished,
    homepageLinkConfirmed: r.homepageLinkConfirmed,
  };
}

export function toOwnership(o: Organisation, practiceCount?: number): OwnershipInfo {
  return {
    legalName: o.legalName,
    companyNumber: o.companyNumber,
    ownershipType: o.ownershipType,
    mainEntityName: o.mainEntityName,
    groupTradingName: o.groupTradingName,
    logoUrl: o.logoUrl,
    practiceCount,
  };
}

/** Audit snapshots: plain JSON-safe objects of the editable fields. */
export const snapshot = <T extends object>(row: T, fields: readonly string[]): Record<string, unknown> =>
  Object.fromEntries(fields.map((f) => [f, (row as Record<string, unknown>)[f] ?? null]));

export function toBundle(
  practice: Practice,
  org: Organisation,
  prices: PriceItem[],
  parasiticides: Parasiticide[],
  carePlans: CarePlan[],
  practiceCount: number,
): PracticeBundle {
  const latest = [practice.updatedAt, ...prices.map((p) => p.updatedAt), ...parasiticides.map((p) => p.updatedAt), ...carePlans.map((p) => p.updatedAt), org.updatedAt]
    .reduce((a, b) => (a > b ? a : b));
  return {
    practice: toPracticeInfo(practice),
    ownership: toOwnership(org, practiceCount),
    prices: prices.map(toPriceEntry),
    parasiticides: parasiticides.map(toParasiticide),
    carePlans: carePlans.map(toCarePlan),
    lastUpdated: latest.toISOString(),
  };
}
