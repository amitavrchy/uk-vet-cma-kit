/**
 * Shared domain types. Money is always integer pence (GBP, inc. VAT) to avoid float errors.
 * Article references are to the Veterinary Services Market Investigation Order 2026 ("the Order").
 */

/** Article 7(2)(c) species/weight price categories. `ALL` = price does not vary by species/weight. */
export type PriceBand = 'CAT' | 'DOG_SMALL' | 'DOG_MEDIUM' | 'DOG_LARGE' | 'DOG_XL' | 'DOG_GIANT';
export type BandPrices = Partial<Record<PriceBand, number>>;

/** Article 7(2)(e)(i) components for * items (dental, castration, spays). */
export type SurgicalComponent =
  | 'GENERAL_ANAESTHESIA'
  | 'LOCAL_ANAESTHESIA'
  | 'SEDATION'
  | 'POST_OP_PAIN_RELIEF'
  | 'HOSPITALISATION_MONITORING'
  | 'PRE_OP_BLOOD_TESTS'
  | 'POST_OP_CHECKUPS';
export type ComponentFlags = Partial<Record<SurgicalComponent, boolean>>;

/**
 * OFFERED: priced. NOT_OFFERED: shown without a price ("not offered by this practice").
 * REFERRED: not offered, but the practice as a matter of course directs owners to a third party (Art 7(7)).
 */
export type ItemStatus = 'OFFERED' | 'NOT_OFFERED' | 'REFERRED';
export type PricingMode = 'SINGLE' | 'BY_SPECIES_WEIGHT';

/** One line on the Article 7 Price List: a Schedule 1 item, or a variant of one (Art 7(2)(b)). */
export interface PriceListEntry {
  /** Schedule 1 code, e.g. "FIRST_CONSULTATION" (see template.ts). */
  code: string;
  /** '' for the item itself; a short label for additional variants (Art 7(2)(b)). */
  variant: string;
  /** Marks the standard option when more than one variant is offered (Art 7(2)(b)). */
  isStandardOption: boolean;
  status: ItemStatus;
  pricingMode: PricingMode;
  /** Typical price inc. VAT when pricingMode = SINGLE. */
  pricePence: number | null;
  /** Per species/weight category prices inc. VAT when pricingMode = BY_SPECIES_WEIGHT. */
  bandPrices: BandPrices;
  /** Out-of-hours price where it differs (Art 7(2)(h)). Same mode as the in-hours price. */
  oohPricePence: number | null;
  oohBandPrices: BandPrices;
  /** Standard appointment duration (first/nurse consultation, physio, laser). */
  durationMinutes: number | null;
  /** Animal health certificate: charge for each additional animal on the same certificate. */
  additionalAnimalPricePence: number | null;
  /** Pet care plan(s): hyperlink to plan inclusions on the practice website. */
  infoUrl: string | null;
  /** * items: which Art 7(2)(e)(i) components are included in the price. */
  components: ComponentFlags;
  /** ** items / referrals: third party provider (Art 7(2)(i), 7(2)(j), 7(7)). */
  thirdPartyName: string | null;
  thirdPartyUrl: string | null;
  sortOrder?: number;
}

export type OwnershipType = 'INDEPENDENT' | 'GROUP_OR_NETWORK';

/** Article 5 ownership information (stored on the Organisation = the Veterinary Business). */
export interface OwnershipInfo {
  /** Legal name of the Veterinary Business. */
  legalName: string;
  companyNumber?: string | null;
  ownershipType: OwnershipType;
  /** Name of the Main Entity of the Group or Network (Art 5(1)(a)(i)). */
  mainEntityName?: string | null;
  /** Main Entity's Trading Name for the Group or Network, if it uses one (Art 5(1)(a)(i)). */
  groupTradingName?: string | null;
  /** Group/Network logo URL, where used (Art 5(1)(a)(ii)). */
  logoUrl?: string | null;
  /** Number of practices (FOPs) in the business. */
  practiceCount?: number;
}

export interface StaffQualification {
  /** Role, e.g. "Veterinary Surgeon", "Registered Veterinary Nurse". Names may be anonymised. */
  role: string;
  name?: string | null;
  qualifications: string;
}

export interface PssAccreditation {
  /** e.g. "Core Standards", "General Practice", "Veterinary Hospital", or an award. */
  title: string;
  kind: 'ACCREDITATION' | 'AWARD';
  detail?: string | null;
}

export type OohArrangement = 'IN_HOUSE' | 'OUTSOURCED' | 'NONE';

/** Practice Information (b): outsourced OOH provider details. */
export interface OohProviderInfo {
  tradingName: string;
  phone: string;
  website?: string | null;
  address: string;
  openingTimes: string;
  servicesDescription?: string | null;
  /** Link to the OOH provider's price list (Art 7(2)(i)). */
  priceListUrl?: string | null;
}

export interface PracticeInfo {
  /** Trading Name of the practice. */
  name: string;
  slug: string;
  websiteUrl?: string | null;
  phone?: string | null;
  email?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  town: string;
  county?: string | null;
  postcode: string;
  /** Opening Hours (Basic Information (f)). */
  openingHours?: string | null;
  rcvsPracticeId?: string | null;
  /** Types of Pets treated (Basic Information (g)). */
  speciesTreated?: string[];
  isMobile?: boolean;
  /** Art 7(2)(m): factors that may increase price for mobile services. */
  mobilePriceFactors?: string | null;
  staffQualifications?: StaffQualification[];
  pssAccreditations?: PssAccreditation[];
  oohArrangement?: OohArrangement;
  oohProvider?: OohProviderInfo | null;
  /** Public URLs on the practice's own website where each disclosure is published (Art 10(1)(f)). */
  priceListPageUrl?: string | null;
  parasiticidePageUrl?: string | null;
  carePlanPageUrl?: string | null;
  practiceInfoPageUrl?: string | null;
  isPublished?: boolean;
  homepageLinkConfirmed?: boolean;
}

/** Article 8 / definition of "Parasiticide Price List". */
export interface ParasiticideInfo {
  id?: string;
  /** Full authorised product name. */
  productName: string;
  brandName: string;
  isOwnBrand: boolean;
  activeIngredients: string[];
  /** Amount (volume or number of tablets), e.g. "3 pipettes x 0.5 ml". */
  amount: string;
  /** Strength and dosage size, e.g. "50 mg/ml; for cats 2.5–7.5 kg". */
  strength: string;
  species?: string | null;
  /** Price inc. VAT. */
  pricePence: number | null;
  /** Amount payable in VAT included in the price. */
  vatPence: number | null;
  /** Any additional charges required to purchase (e.g. dispensing/prescription fee). */
  additionalChargesPence: number | null;
  additionalChargesDescription?: string | null;
  /** Units sold at this FOP in the previous financial year (for "Most Common Parasiticides"). */
  unitsSoldLastFy: number | null;
  /** Always include on the published list even if not among the Most Common Parasiticides. */
  alwaysShow?: boolean;
}

/** How an included plan item counts towards savings claims (Art 9(7)-(8), Annex 2). */
export type SavingsUse =
  /** Counted in both comparisons (e.g. consultations, parasiticides). */
  | 'RECURRING'
  /** Required only once in a pet's lifetime: only in the "including one-off services" comparison. */
  | 'ONE_OFF'
  /** Counted only in the comparison excluding one-offs (e.g. booster, replaced by primary course in year one). */
  | 'RECURRING_NOT_FIRST_YEAR'
  /** Not counted (e.g. discounts or items needing additional payment — Art 9(8)(a)). */
  | 'EXCLUDED';

export interface CarePlanItem {
  name: string;
  /** Times the owner can access it without additional payment; null + unlimited = unlimited. */
  accessCount: number | null;
  unlimited: boolean;
  /** Used only once in a Pet's lifetime (PCSI (c)). */
  oneOffInLifetime: boolean;
  /** Time frame during which it is available, e.g. "per 12-month plan year" (PCSI (d)). */
  timeframe: string;
  /** Standalone price outside the plan (PCSI (f)). */
  standalonePricePence: number | null;
  /** Optional display text for the standalone price, e.g. "£60 per consultation". */
  standalonePriceNote?: string | null;
  isParasiticide?: boolean;
  savingsUse: SavingsUse;
  /** For unlimited items: evidenced mean annual usage; defaults to 2 consultations (Art 9(8)(c)). */
  assumedAnnualUses?: number | null;
}

export type SavingsClaimType = 'NONE' | 'GENERAL' | 'QUANTIFIED';

/** Article 9 + definition of "Pet Care Plan Standard Information" (PCSI). */
export interface CarePlanInfo {
  id?: string;
  name: string;
  species?: string | null;
  description?: string | null;
  isActive?: boolean;
  items: CarePlanItem[];
  monthlyPricePence: number | null;
  annualPricePence: number | null;
  contractDurationMonths: number | null;
  autoRenews: boolean;
  noticePeriodDays: number | null;
  cancellationFeesSummary: string | null;
  termsUrl?: string | null;
  includesParasiticides: boolean;
  /** Names of the Parasiticides included (Art 9(4)(b)); or "all on our parasiticide price list". */
  includedParasiticides: string[];
  /** Indicative standalone 12-month parasiticide price inc. dispensing fees (Art 9(4)(d)). */
  parasiticideAnnualPricePence: number | null;
  /** Describes the single typical example without naming a product (Art 9(4)(d)(i)). */
  parasiticideExampleDescription?: string | null;
  savingsClaim: SavingsClaimType;
}

/** Full set of public disclosures for one practice. */
export interface PracticeBundle {
  practice: PracticeInfo;
  ownership: OwnershipInfo;
  prices: PriceListEntry[];
  parasiticides: ParasiticideInfo[];
  carePlans: CarePlanInfo[];
  lastUpdated?: string | null;
}
