/** Shared domain types. Money is always integer pence (GBP) to avoid float errors. */

export type PriceCategory = 'STANDARD' | 'PARASITICIDE' | 'OTHER';
export type PriceType = 'FIXED' | 'FROM' | 'RANGE';

export interface PriceItemInput {
  /** Stable code, e.g. "CONSULT_DOG" for template items, or a PMS code for custom ones. */
  code: string;
  name: string;
  category: PriceCategory;
  priceType: PriceType;
  /** Price in pence, inc. VAT. Null = not offered / not yet priced. */
  pricePence: number | null;
  /** Upper bound in pence (only for RANGE). */
  maxPricePence?: number | null;
  description?: string | null;
  /** Species / size qualifier, e.g. "Dog <10kg". */
  qualifier?: string | null;
}

export interface OwnershipInfo {
  /** Legal entity that owns the practice. */
  legalName: string;
  companyNumber?: string | null;
  /** Ultimate owner / parent group (if any). */
  ultimateOwner?: string | null;
  /** True if the practice is part of a larger group. */
  isPartOfGroup: boolean;
  groupName?: string | null;
  /** Number of practices in the group (product targets groups of ≤14). */
  practicesInGroup: number;
  /** Other relevant connected businesses (out-of-hours, referral, crematoria, pet insurers, etc.). */
  connectedBusinesses?: string[];
}

export interface PracticeInfo {
  name: string;
  slug: string;
  websiteUrl?: string | null;
  phone?: string | null;
  email?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  town: string;
  postcode: string;
  rcvsPracticeId?: string | null;
  /** e.g. ["Dog", "Cat", "Rabbit"] */
  speciesTreated?: string[];
  outOfHoursProvider?: string | null;
}

export interface CarePlanInfo {
  name: string;
  monthlyPricePence: number;
  annualPricePence?: number | null;
  species?: string | null;
  inclusions: string[];
  termsUrl?: string | null;
}
