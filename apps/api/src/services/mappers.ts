import type { Business, CarePlan, Practice, PriceItem } from '@prisma/client';
import type { CarePlanInfo, OwnershipInfo, PracticeInfo, PriceItemInput } from '@cma/shared';

export function toPracticeInfo(p: Practice): PracticeInfo {
  return {
    name: p.name,
    slug: p.slug,
    websiteUrl: p.websiteUrl,
    phone: p.phone,
    email: p.email,
    addressLine1: p.addressLine1,
    addressLine2: p.addressLine2,
    town: p.town,
    postcode: p.postcode,
    rcvsPracticeId: p.rcvsPracticeId,
    speciesTreated: p.speciesTreated,
    outOfHoursProvider: p.outOfHoursProvider,
  };
}

export function toOwnershipInfo(b: Business & { _count?: { practices: number } }): OwnershipInfo {
  return {
    legalName: b.legalName,
    companyNumber: b.companyNumber,
    isPartOfGroup: b.isPartOfGroup,
    groupName: b.groupName,
    ultimateOwner: b.ultimateOwner,
    practicesInGroup: b._count?.practices ?? 1,
    connectedBusinesses: b.connectedBusinesses,
  };
}

export function toPriceItemInput(i: PriceItem): PriceItemInput {
  return {
    code: i.code,
    name: i.name,
    category: i.category,
    priceType: i.priceType,
    pricePence: i.pricePence,
    maxPricePence: i.maxPricePence,
    qualifier: i.qualifier,
    description: i.description,
  };
}

export function toCarePlanInfo(c: CarePlan): CarePlanInfo {
  return {
    name: c.name,
    species: c.species,
    monthlyPricePence: c.monthlyPricePence,
    annualPricePence: c.annualPricePence,
    inclusions: c.inclusions,
    termsUrl: c.termsUrl,
  };
}
