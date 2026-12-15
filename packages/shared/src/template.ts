import type { PriceBand, PriceListEntry, SurgicalComponent } from './types';

/**
 * Schedule 1 ("Price List Schedule") of the Veterinary Services Market Investigation Order 2026:
 * the 36 defined services, products, treatments and procedures, in 5 categories.
 *
 * Names are copied VERBATIM from Schedule 1 — Article 7(2)(a) requires Price Lists to use these
 * exact names and not free text. Asterisks are kept out of `name` and modelled as `marker`.
 * Definitions are from Annex 1 (indicative price list) and are guidance, not part of the name.
 *
 * Source: SOURCES.schedule1 (see sources.ts / docs/COMPLIANCE_SOURCES.md)
 */

export type ScheduleCategoryKey =
  | 'CONSULTATION_PREVENTATIVE'
  | 'PRESCRIPTION_DISPENSING'
  | 'SURGERIES_TREATMENTS'
  | 'DIAGNOSTICS_LAB'
  | 'END_OF_LIFE';

export interface ScheduleCategory {
  key: ScheduleCategoryKey;
  number: number;
  /** Exact category heading from Schedule 1. */
  name: string;
  /** Category note from Schedule 1, if any. */
  note?: string;
  count: number;
}

export const SCHEDULE_CATEGORIES: readonly ScheduleCategory[] = [
  { key: 'CONSULTATION_PREVENTATIVE', number: 1, name: 'Consultation and preventative care', count: 12 },
  { key: 'PRESCRIPTION_DISPENSING', number: 2, name: 'Prescription, dispensing and administration', count: 6 },
  { key: 'SURGERIES_TREATMENTS', number: 3, name: 'Surgeries and treatments', count: 6 },
  { key: 'DIAGNOSTICS_LAB', number: 4, name: 'Diagnostics and laboratory tests', note: 'All include interpretation', count: 9 },
  { key: 'END_OF_LIFE', number: 5, name: 'End-of-life care', count: 3 },
];

/** Additional information Schedule 1 requires alongside the price. */
export type RequiredInfo =
  | 'DURATION_MINUTES'
  | 'ADDITIONAL_ANIMAL_CHARGE'
  | 'PLAN_INFO_LINK'
  /** * items — Art 7(2)(e) component checkboxes. */
  | 'COMPONENT_CHECKBOXES'
  /** ** items — third-party provider name + hyperlink where provided by a third party (Art 7(2)(i)/(j)). */
  | 'THIRD_PARTY_PROVIDER';

export interface ScheduleService {
  code: string;
  /** Exact Schedule 1 name (without asterisks). */
  name: string;
  category: ScheduleCategoryKey;
  /** '*' (Art 7(2)(e)) or '**' (Art 7(2)(i)/(j)) as marked in Schedule 1. */
  marker: '' | '*' | '**';
  requiredInfo: RequiredInfo[];
  /** Annex 1 "definition to support practice implementation" (guidance only). */
  definition?: string;
  /** True for items where pricing commonly varies by species/weight (UI hint only). */
  oftenVariesBySpecies?: boolean;
}

const S = (
  code: string,
  name: string,
  category: ScheduleCategoryKey,
  extra: Partial<Omit<ScheduleService, 'code' | 'name' | 'category'>> = {},
): ScheduleService => ({ code, name, category, marker: '', requiredInfo: [], ...extra });

const STAR = { marker: '*' as const, requiredInfo: ['COMPONENT_CHECKBOXES' as const], oftenVariesBySpecies: true };
const DSTAR = { marker: '**' as const, requiredInfo: ['THIRD_PARTY_PROVIDER' as const] };

export const SCHEDULE_SERVICES: readonly ScheduleService[] = [
  // 1. Consultation and preventative care (12)
  S('FIRST_CONSULTATION', 'First consultation', 'CONSULTATION_PREVENTATIVE', {
    requiredInfo: ['DURATION_MINUTES'],
    definition: 'A first consultation with a vet surgeon for all new conditions, or general check-ups for the standard appointment length.',
  }),
  S('REPEAT_CONSULTATION', 'Repeat consultation', 'CONSULTATION_PREVENTATIVE', {
    definition: 'A consultation with a vet surgeon for any follow-up assessment or care following a first consultation, or for prescription reviews.',
  }),
  S('OOH_CONSULTATION', 'Out-of-hours consultation', 'CONSULTATION_PREVENTATIVE', {
    ...DSTAR,
    definition: "Consultation with a vet surgeon using the practice's OOH provision.",
  }),
  S('NURSE_CONSULTATION', 'Nurse consultation', 'CONSULTATION_PREVENTATIVE', {
    requiredInfo: ['DURATION_MINUTES'],
    definition: 'Consultation with a Registered Veterinary Nurse (RVN) or supervised Student Veterinary Nurse (SVN) for the standard appointment length.',
  }),
  S('NAIL_CLIPPING', 'Nail clipping', 'CONSULTATION_PREVENTATIVE', { definition: 'Appointment with the vet surgeon or RVN.' }),
  S('ANAL_GLAND_EXPRESSION', 'Anal gland expression', 'CONSULTATION_PREVENTATIVE', { definition: 'Appointment with the vet surgeon or RVN.' }),
  S('MICROCHIPPING', 'Microchipping', 'CONSULTATION_PREVENTATIVE', {
    definition: 'Appointment with the vet surgeon or RVN, microchip implantation and database registration.',
  }),
  S('ANIMAL_HEALTH_CERTIFICATE', 'Animal health certificate', 'CONSULTATION_PREVENTATIVE', {
    requiredInfo: ['ADDITIONAL_ANIMAL_CHARGE'],
    definition: 'Consultation/clinical examination with a vet surgeon, preparation and completion of health certificate.',
  }),
  S('VACCINATIONS_PRIMARY', 'Vaccinations primary course (including consultation)', 'CONSULTATION_PREVENTATIVE', {
    oftenVariesBySpecies: true,
    definition: 'Consultation/clinical examination by vet surgeon, administration of vaccine by vet surgeon or RVN, completion of vaccination certificate. Inclusive of all core vaccines.',
  }),
  S('VACCINATIONS_BOOSTER', 'Vaccinations booster (including consultation)', 'CONSULTATION_PREVENTATIVE', {
    oftenVariesBySpecies: true,
    definition: 'Consultation/clinical examination by vet surgeon, administration of vaccine by vet surgeon or RVN, completion of vaccination certificate. Inclusive of all core vaccines.',
  }),
  S('VACCINATION_KENNEL_COUGH', 'Vaccination for kennel cough (including consultation)', 'CONSULTATION_PREVENTATIVE', {
    definition: 'Consultation/clinical examination by vet surgeon, administration of vaccine by vet surgeon or RVN, completion of vaccination certificate.',
  }),
  S('PET_CARE_PLAN_MONTHLY', 'Pet care plan(s) (monthly cost)', 'CONSULTATION_PREVENTATIVE', {
    requiredInfo: ['PLAN_INFO_LINK'],
    oftenVariesBySpecies: true,
    definition: 'Monthly cost, with a link to further information on the practice website about plan inclusions.',
  }),

  // 2. Prescription, dispensing and administration (6)
  S('PRESCRIPTION_FEE', 'Prescription fee', 'PRESCRIPTION_DISPENSING'),
  S('PRESCRIPTION_FEE_ADDITIONAL', 'Prescription fee for additional items prescribed at the same time as another medication', 'PRESCRIPTION_DISPENSING'),
  S('PRESCRIPTION_FEE_REPEAT', 'Prescription fee (repeat)', 'PRESCRIPTION_DISPENSING'),
  S('DISPENSING_FEE', 'Dispensing fee', 'PRESCRIPTION_DISPENSING'),
  S('MEDICINE_ADMINISTRATION_INJECTION', 'Medicine administration fee - injections under the skin or into the muscle', 'PRESCRIPTION_DISPENSING'),
  S('INSURANCE_ADMIN_FEES', 'Insurance administration fees', 'PRESCRIPTION_DISPENSING', {
    definition: 'If the practice has different insurance charges, it should list these as separate line items.',
  }),

  // 3. Surgeries and treatments (6)
  S('DENTAL_ASSESSMENT', 'Dental assessment (initial examination of mouth, scale and polish)', 'SURGERIES_TREATMENTS', STAR),
  S('CASTRATION', 'Castration', 'SURGERIES_TREATMENTS', { ...STAR, definition: 'Scrotal testicles castration.' }),
  S('SPAY_OPEN', 'Spay (traditional/open)', 'SURGERIES_TREATMENTS', { ...STAR, definition: 'Midline ovariohysterectomy.' }),
  S('SPAY_LAPAROSCOPIC', 'Spay (laparoscopic/keyhole)', 'SURGERIES_TREATMENTS', { ...STAR, definition: 'Laparoscopic ovariectomy.' }),
  S('PHYSIOTHERAPY_SESSION', 'Physiotherapy session', 'SURGERIES_TREATMENTS', { requiredInfo: ['DURATION_MINUTES'] }),
  S('LASER_THERAPY_SESSION', 'Laser therapy session', 'SURGERIES_TREATMENTS', { requiredInfo: ['DURATION_MINUTES'] }),

  // 4. Diagnostics and laboratory tests (9) — all include interpretation
  S('XRAY', 'X-ray (including sedation/general anaesthesia and three images)', 'DIAGNOSTICS_LAB', {
    oftenVariesBySpecies: true,
    definition: 'Production of up to three images for a non-complex case, eg GI or foreign body diagnosis. Price to include third-party fees if used in part.',
  }),
  S('ULTRASOUND_ABDOMINAL', 'Ultrasound (abdominal, single organ)', 'DIAGNOSTICS_LAB', { definition: 'Non-complex, single organ diagnostic ultrasound.' }),
  S('ULTRASOUND_ECHO', 'Ultrasound (echocardiogram)', 'DIAGNOSTICS_LAB'),
  S('CYTOLOGY_EAR_SWAB', 'Cytology test (ear swab)', 'DIAGNOSTICS_LAB'),
  S('CYTOLOGY_FNA', 'Cytology (fine needle aspiration)', 'DIAGNOSTICS_LAB', { definition: 'Includes both fine needle aspiration and laboratory testing.' }),
  S('URINE_SCREEN', 'Basic urine screen (including urine dipstick and measurement of specific gravity)', 'DIAGNOSTICS_LAB'),
  S('CT_SCAN', 'CT scan per body part (including general anaesthetic and images)', 'DIAGNOSTICS_LAB', { oftenVariesBySpecies: true }),
  S('MRI_SCAN', 'MRI scan per body part (including general anaesthetic and images)', 'DIAGNOSTICS_LAB', { oftenVariesBySpecies: true }),
  S('PRE_ANAESTHETIC_BLOOD_TEST', 'Pre-surgical/pre-anaesthetic blood test', 'DIAGNOSTICS_LAB', { definition: 'Chem10 blood test, or equivalent.' }),

  // 5. End-of-life care (3)
  S('EUTHANASIA', 'Euthanasia', 'END_OF_LIFE', { oftenVariesBySpecies: true }),
  S('CREMATION_COMMUNAL', 'Cremation: communal', 'END_OF_LIFE', { ...DSTAR, oftenVariesBySpecies: true }),
  S('CREMATION_INDIVIDUAL', 'Cremation: individual', 'END_OF_LIFE', { ...DSTAR, oftenVariesBySpecies: true }),
];

/** @deprecated alias kept for older imports. */
export const STANDARD_SERVICES = SCHEDULE_SERVICES;

const BY_CODE = new Map(SCHEDULE_SERVICES.map((s) => [s.code, s]));

export function getScheduleService(code: string): ScheduleService | undefined {
  return BY_CODE.get(code);
}

export function isScheduleCode(code: string): boolean {
  return BY_CODE.has(code);
}

/** Display name with the Schedule 1 marker, e.g. "Castration*". */
export function scheduleDisplayName(s: ScheduleService): string {
  return `${s.name}${s.marker}`;
}

/** Article 7(2)(c) species/weight categories, in the order the Order lists them. */
export const PRICE_BANDS: readonly { key: PriceBand; label: string; short: string }[] = [
  { key: 'CAT', label: 'Cat', short: 'Cat' },
  { key: 'DOG_SMALL', label: 'Small dog (<10kg)', short: 'Small dog' },
  { key: 'DOG_MEDIUM', label: 'Medium dog (10 to <25kg)', short: 'Medium dog' },
  { key: 'DOG_LARGE', label: 'Large dog (25 to <40kg)', short: 'Large dog' },
  { key: 'DOG_XL', label: 'Extra-large dog (40 to <60kg)', short: 'XL dog' },
  { key: 'DOG_GIANT', label: 'Giant dog (60kg and over)', short: 'Giant dog' },
];
export const PRICE_BAND_KEYS: readonly PriceBand[] = PRICE_BANDS.map((b) => b.key);

/** Article 7(2)(e)(i) components, labelled exactly as listed in the Order. */
export const SURGICAL_COMPONENTS: readonly { key: SurgicalComponent; label: string }[] = [
  { key: 'GENERAL_ANAESTHESIA', label: 'General anaesthesia' },
  { key: 'LOCAL_ANAESTHESIA', label: 'Local anaesthesia' },
  { key: 'SEDATION', label: 'Sedation' },
  { key: 'POST_OP_PAIN_RELIEF', label: 'Post-operative pain relief' },
  { key: 'HOSPITALISATION_MONITORING', label: 'Hospitalisation and monitoring' },
  { key: 'PRE_OP_BLOOD_TESTS', label: 'Pre-operative blood tests' },
  { key: 'POST_OP_CHECKUPS', label: 'Post-operative check-ups' },
];
export const SURGICAL_COMPONENT_KEYS: readonly SurgicalComponent[] = SURGICAL_COMPONENTS.map((c) => c.key);

/** Required statements (wording adapted from Annex 1 / the Order). */
export const STATEMENTS = {
  /** Art 7(2)(l) — Annex 1 wording. */
  typicalCase:
    'Prices shown relate to delivery of the treatment or service listed for a typical case. In some cases, complications or clinical factors may mean your pet needs additional or more costly intervention and this may affect the final price charged. Your vet will update you on your options and the costs as diagnosis and treatment progresses.',
  /** Art 7(2)(f). */
  vat: 'All prices include VAT.',
  /** Annex 1. */
  checkboxes:
    'Checkboxes indicate where an element of the treatment is typically provided and is included in the price shown, or unchecked where it is not typically provided and not included in the price shown.',
  /** Annex 1. */
  notOffered: 'Items without a price are not offered by this practice.',
  /** Art 7(7). */
  referred: 'Not offered by this practice: if you need this service you will be referred to a third party.',
  /** Definition of "Parasiticide Price List" (b). */
  parasiticideAdvice:
    'You should consult your Veterinary Surgeon, Veterinary Nurse or Suitably Qualified Person (SQP) about whether your pet requires parasiticide (flea, tick or worming) treatment. Your Veterinary Surgeon or SQP will prescribe a parasiticide or make a recommendation based on their clinical judgement of what is best for your pet.',
  /** Art 8(1)(a)(ii). */
  vmdRegister:
    'You can buy veterinary medicines from other authorised retailers. See the Veterinary Medicines Directorate (VMD) Register of Online Retailers.',
  /** Art 9(4)(c). */
  carePlanParasiticideAdvice:
    'Please speak to your Veterinary Professional or a Suitably Qualified Person (SQP) to understand which parasiticides, including their dosages and frequency, are likely to be appropriate for your pet.',
} as const;

/** Blank price-list entries for a new practice: one per Schedule 1 item, all NOT_OFFERED and unpriced. */
export function buildTemplatePriceItems(): PriceListEntry[] {
  return SCHEDULE_SERVICES.map((s, i) => blankEntry(s.code, i));
}

export function blankEntry(code: string, sortOrder = 0, variant = ''): PriceListEntry {
  return {
    code,
    variant,
    isStandardOption: variant === '',
    status: 'NOT_OFFERED',
    pricingMode: 'SINGLE',
    pricePence: null,
    bandPrices: {},
    oohPricePence: null,
    oohBandPrices: {},
    durationMinutes: null,
    additionalAnimalPricePence: null,
    infoUrl: null,
    components: {},
    thirdPartyName: null,
    thirdPartyUrl: null,
    sortOrder,
  };
}

/** Sort entries in Schedule order, base item before its variants. */
export function sortEntries<T extends Pick<PriceListEntry, 'code' | 'variant'>>(entries: T[]): T[] {
  const idx = new Map(SCHEDULE_SERVICES.map((s, i) => [s.code, i]));
  return [...entries].sort(
    (a, b) => (idx.get(a.code) ?? 999) - (idx.get(b.code) ?? 999) || (a.variant === '' ? -1 : b.variant === '' ? 1 : a.variant.localeCompare(b.variant)),
  );
}
