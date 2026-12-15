import type { OohArrangement, OohProviderInfo, OwnershipInfo, OwnershipType, PracticeInfo, PssAccreditation, StaffQualification } from './types';
import { Reader, isPlainObject, isValidSlug } from './validate';

export const MAX_PRACTICES_PER_BUSINESS = 14;
export const OWNERSHIP_TYPES: readonly OwnershipType[] = ['INDEPENDENT', 'GROUP_OR_NETWORK'];
export const OOH_ARRANGEMENTS: readonly OohArrangement[] = ['IN_HOUSE', 'OUTSOURCED', 'NONE'];

export const OWNERSHIP_FIELDS = ['legalName', 'companyNumber', 'ownershipType', 'mainEntityName', 'groupTradingName', 'logoUrl'] as const;

export function parseOwnership(body: unknown): { data: Partial<OwnershipInfo>; issues: string[] } {
  if (!isPlainObject(body)) return { data: {}, issues: ['body must be an object'] };
  const r = new Reader(body);
  const data: Partial<OwnershipInfo> = {};
  const legalName = r.str('legalName', { max: 200 });
  if (legalName === null) r.issues.push('legalName is required');
  else if (legalName !== undefined) data.legalName = legalName;
  const set = <K extends keyof OwnershipInfo>(k: K, v: OwnershipInfo[K] | undefined) => {
    if (v !== undefined) data[k] = v;
  };
  set('companyNumber', r.str('companyNumber', { max: 20 }));
  set('ownershipType', r.oneOf('ownershipType', OWNERSHIP_TYPES));
  set('mainEntityName', r.str('mainEntityName', { max: 200 }));
  set('groupTradingName', r.str('groupTradingName', { max: 200 }));
  set('logoUrl', r.url('logoUrl'));
  return { data, issues: r.issues };
}

/**
 * The name the Order requires to be displayed (Art 5(4)): the Main Entity's Trading Name for the
 * Group or Network if it uses one, otherwise the Main Entity name. Null for independents.
 */
export function ownershipDisplayName(o: OwnershipInfo): string | null {
  if (o.ownershipType !== 'GROUP_OR_NETWORK') return null;
  return o.groupTradingName || o.mainEntityName || null;
}

/** Plain-English ownership statement for homepage banner / meta description. */
export function ownershipStatement(practiceName: string, o: OwnershipInfo): string {
  const group = ownershipDisplayName(o);
  if (group) {
    const legal = o.mainEntityName && o.groupTradingName && o.mainEntityName !== o.groupTradingName ? ` (${o.mainEntityName})` : '';
    return `${practiceName} is part of ${group}${legal}.`;
  }
  return `${practiceName} is an independent veterinary practice owned by ${o.legalName}.`;
}

export function ownershipIssues(o: OwnershipInfo): string[] {
  const out: string[] = [];
  if (!o.legalName) out.push('Legal name of the Veterinary Business');
  if (o.ownershipType === 'GROUP_OR_NETWORK' && !o.mainEntityName && !o.groupTradingName)
    out.push('Name of the Main Entity or its Trading Name for the Group or Network');
  return out;
}

export const PRACTICE_FIELDS = [
  'slug', 'name', 'websiteUrl', 'phone', 'email', 'addressLine1', 'addressLine2', 'town', 'county', 'postcode', 'openingHours',
  'rcvsPracticeId', 'speciesTreated', 'isMobile', 'mobilePriceFactors', 'staffQualifications', 'pssAccreditations', 'oohArrangement',
  'oohProvider', 'priceListPageUrl', 'parasiticidePageUrl', 'carePlanPageUrl', 'practiceInfoPageUrl', 'isPublished', 'homepageLinkConfirmed',
] as const;

function parseList<T>(v: unknown, field: string, issues: string[], fn: (r: Reader) => T | null, max = 100): T[] | undefined {
  if (v === undefined) return undefined;
  if (v === null) return [];
  if (!Array.isArray(v) || v.length > max) return issues.push(`${field} must be a list (max ${max})`), undefined;
  const out: T[] = [];
  v.forEach((x, i) => {
    if (!isPlainObject(x)) return issues.push(`${field}[${i}] must be an object`);
    const r = new Reader(x, `${field}[${i}].`);
    const item = fn(r);
    issues.push(...r.issues);
    if (item) out.push(item);
  });
  return out;
}

function parseOohProvider(v: unknown, issues: string[]): OohProviderInfo | null | undefined {
  if (v === undefined) return undefined;
  if (v === null) return null;
  if (!isPlainObject(v)) return issues.push('oohProvider must be an object'), undefined;
  const r = new Reader(v, 'oohProvider.');
  const out: OohProviderInfo = {
    tradingName: r.str('tradingName', { max: 200 }) ?? '',
    phone: r.str('phone', { max: 100 }) ?? '',
    website: r.url('website') ?? null,
    address: r.str('address', { max: 500 }) ?? '',
    openingTimes: r.str('openingTimes', { max: 500 }) ?? '',
    servicesDescription: r.str('servicesDescription', { max: 1000 }) ?? null,
    priceListUrl: r.url('priceListUrl') ?? null,
  };
  issues.push(...r.issues);
  return out;
}

export function parsePractice(body: unknown, partial = false): { data: Partial<PracticeInfo>; issues: string[] } {
  if (!isPlainObject(body)) return { data: {}, issues: ['body must be an object'] };
  const r = new Reader(body);
  const issues: string[] = [];
  const req = !partial;
  const data: Partial<PracticeInfo> = {};
  const set = <K extends keyof PracticeInfo>(k: K, v: PracticeInfo[K] | undefined) => {
    if (v !== undefined) data[k] = v;
  };
  const slug = r.str('slug', { required: req, max: 64 });
  if (slug !== undefined && slug !== null) {
    if (!isValidSlug(slug)) issues.push('slug must be 3–64 lowercase letters, numbers or hyphens');
    else data.slug = slug;
  }
  set('name', r.str('name', { required: req, max: 200 }) ?? undefined);
  set('addressLine1', r.str('addressLine1', { required: req, max: 200 }) ?? undefined);
  set('town', r.str('town', { required: req, max: 100 }) ?? undefined);
  set('postcode', r.str('postcode', { required: req, max: 10 }) ?? undefined);
  set('websiteUrl', r.url('websiteUrl'));
  set('phone', r.str('phone', { max: 50 }));
  set('email', r.email('email'));
  set('addressLine2', r.str('addressLine2', { max: 200 }));
  set('county', r.str('county', { max: 100 }));
  set('openingHours', r.str('openingHours', { max: 1000 }));
  set('rcvsPracticeId', r.str('rcvsPracticeId', { max: 50 }));
  set('speciesTreated', r.strArray('speciesTreated', { maxItems: 30, maxLen: 50 }));
  set('isMobile', r.bool('isMobile'));
  set('mobilePriceFactors', r.str('mobilePriceFactors', { max: 1000 }));
  set('oohArrangement', r.oneOf('oohArrangement', OOH_ARRANGEMENTS));
  set('priceListPageUrl', r.url('priceListPageUrl'));
  set('parasiticidePageUrl', r.url('parasiticidePageUrl'));
  set('carePlanPageUrl', r.url('carePlanPageUrl'));
  set('practiceInfoPageUrl', r.url('practiceInfoPageUrl'));
  set('isPublished', r.bool('isPublished'));
  set('homepageLinkConfirmed', r.bool('homepageLinkConfirmed'));
  set(
    'staffQualifications',
    parseList<StaffQualification>(body.staffQualifications, 'staffQualifications', issues, (x) => ({
      role: x.str('role', { required: true, max: 100 }) ?? '',
      name: x.str('name', { max: 100 }) ?? null,
      qualifications: x.str('qualifications', { required: true, max: 300 }) ?? '',
    })),
  );
  set(
    'pssAccreditations',
    parseList<PssAccreditation>(body.pssAccreditations, 'pssAccreditations', issues, (x) => ({
      title: x.str('title', { required: true, max: 200 }) ?? '',
      kind: x.oneOf('kind', ['ACCREDITATION', 'AWARD'] as const) ?? 'ACCREDITATION',
      detail: x.str('detail', { max: 300 }) ?? null,
    })),
  );
  set('oohProvider', parseOohProvider(body.oohProvider, issues));
  return { data, issues: [...r.issues, ...issues] };
}

export function formatAddress(p: Pick<PracticeInfo, 'addressLine1' | 'addressLine2' | 'town' | 'county' | 'postcode'>): string {
  return [p.addressLine1, p.addressLine2, p.town, p.county, p.postcode].filter(Boolean).join(', ');
}

/** Basic Information (Order Art 2) gaps. */
export function basicInfoIssues(p: PracticeInfo): string[] {
  const out: string[] = [];
  if (!p.name) out.push('Trading Name');
  if (!p.addressLine1 || !p.town || !p.postcode) out.push('postal address');
  if (!p.websiteUrl) out.push('web address');
  if (!p.email) out.push('email address');
  if (!p.phone) out.push('telephone number');
  if (!p.openingHours) out.push('Opening Hours');
  if (!p.speciesTreated?.length) out.push('types of Pets treated');
  return out;
}

/** Practice Information (Order Art 2 / Art 6) gaps. */
export function practiceInfoIssues(p: PracticeInfo): string[] {
  const out: string[] = [];
  if (!p.staffQualifications?.length) out.push('professional qualifications of long-term veterinary staff');
  if (p.oohArrangement === 'OUTSOURCED') {
    const o = p.oohProvider;
    if (!o) out.push('outsourced OOH provider details');
    else {
      if (!o.tradingName) out.push('OOH provider Trading Name');
      if (!o.phone) out.push('OOH provider telephone number');
      if (!o.website) out.push('OOH provider website');
      if (!o.address) out.push('OOH provider address');
      if (!o.openingTimes) out.push('OOH provider opening times');
      if (!o.servicesDescription) out.push('details of the OOH services provided');
    }
  }
  if (!p.oohArrangement) out.push('out-of-hours arrangement');
  return out;
}
