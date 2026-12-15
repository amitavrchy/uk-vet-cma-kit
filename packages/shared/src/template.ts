import type { PriceItemInput } from './types';

/**
 * Standard 36-service price-list template.
 *
 * TODO(compliance): reconcile names/definitions 1:1 with the final CMA Order
 * schedule of standardised services (published 22 Sep 2026) before launch.
 * Prices are intentionally null: each practice must set its own.
 */
export interface TemplateService {
  code: string;
  name: string;
  group: string;
  qualifier?: string;
}

export const STANDARD_SERVICES: readonly TemplateService[] = [
  // Consultations
  { code: 'CONSULT_STANDARD_DOG', name: 'Standard consultation', group: 'Consultations', qualifier: 'Dog' },
  { code: 'CONSULT_STANDARD_CAT', name: 'Standard consultation', group: 'Consultations', qualifier: 'Cat' },
  { code: 'CONSULT_REPEAT', name: 'Repeat / follow-up consultation', group: 'Consultations' },
  { code: 'CONSULT_OOH', name: 'Out-of-hours consultation', group: 'Consultations' },
  { code: 'CONSULT_NURSE', name: 'Nurse consultation', group: 'Consultations' },
  { code: 'PRESCRIPTION_WRITTEN', name: 'Written prescription fee', group: 'Consultations' },
  // Vaccinations
  { code: 'VACC_DOG_PRIMARY', name: 'Primary vaccination course', group: 'Vaccinations', qualifier: 'Dog' },
  { code: 'VACC_DOG_BOOSTER', name: 'Annual booster vaccination', group: 'Vaccinations', qualifier: 'Dog' },
  { code: 'VACC_CAT_PRIMARY', name: 'Primary vaccination course', group: 'Vaccinations', qualifier: 'Cat' },
  { code: 'VACC_CAT_BOOSTER', name: 'Annual booster vaccination', group: 'Vaccinations', qualifier: 'Cat' },
  { code: 'VACC_RABBIT', name: 'Myxomatosis / RHD vaccination', group: 'Vaccinations', qualifier: 'Rabbit' },
  { code: 'VACC_KENNEL_COUGH', name: 'Kennel cough vaccination', group: 'Vaccinations', qualifier: 'Dog' },
  // Neutering
  { code: 'NEUTER_CAT_SPAY', name: 'Spay (ovariohysterectomy)', group: 'Neutering', qualifier: 'Cat' },
  { code: 'NEUTER_CAT_CASTRATE', name: 'Castration', group: 'Neutering', qualifier: 'Cat' },
  { code: 'NEUTER_DOG_SPAY_S', name: 'Spay', group: 'Neutering', qualifier: 'Dog <10kg' },
  { code: 'NEUTER_DOG_SPAY_M', name: 'Spay', group: 'Neutering', qualifier: 'Dog 10–25kg' },
  { code: 'NEUTER_DOG_SPAY_L', name: 'Spay', group: 'Neutering', qualifier: 'Dog >25kg' },
  { code: 'NEUTER_DOG_CASTRATE_S', name: 'Castration', group: 'Neutering', qualifier: 'Dog <10kg' },
  { code: 'NEUTER_DOG_CASTRATE_L', name: 'Castration', group: 'Neutering', qualifier: 'Dog ≥10kg' },
  // Dental
  { code: 'DENTAL_SCALE_DOG', name: 'Dental scale and polish', group: 'Dental', qualifier: 'Dog' },
  { code: 'DENTAL_SCALE_CAT', name: 'Dental scale and polish', group: 'Dental', qualifier: 'Cat' },
  // Diagnostics
  { code: 'DIAG_BLOOD_ROUTINE', name: 'Routine in-house blood test (haematology & biochemistry)', group: 'Diagnostics' },
  { code: 'DIAG_URINALYSIS', name: 'Urinalysis', group: 'Diagnostics' },
  { code: 'DIAG_XRAY', name: 'X-ray (single region)', group: 'Diagnostics' },
  { code: 'DIAG_ULTRASOUND', name: 'Ultrasound scan', group: 'Diagnostics' },
  { code: 'DIAG_BLOOD_PRESSURE', name: 'Blood pressure measurement', group: 'Diagnostics' },
  // Hospitalisation & anaesthesia
  { code: 'HOSP_DAY', name: 'Hospitalisation (per day)', group: 'Hospitalisation' },
  { code: 'ANAES_GA', name: 'General anaesthetic (first 30 minutes)', group: 'Hospitalisation' },
  { code: 'SEDATION', name: 'Sedation', group: 'Hospitalisation' },
  // Identification & travel
  { code: 'MICROCHIP', name: 'Microchipping', group: 'Identification & travel' },
  { code: 'AHC', name: 'Animal Health Certificate (travel)', group: 'Identification & travel' },
  // End of life
  { code: 'EUTH_DOG', name: 'Euthanasia', group: 'End of life', qualifier: 'Dog' },
  { code: 'EUTH_CAT', name: 'Euthanasia', group: 'End of life', qualifier: 'Cat' },
  { code: 'CREMATION_COMMUNAL', name: 'Communal cremation', group: 'End of life' },
  { code: 'CREMATION_INDIVIDUAL', name: 'Individual cremation (ashes returned)', group: 'End of life' },
  // Minor procedures
  { code: 'NAIL_CLIP', name: 'Nail clip', group: 'Minor procedures' },
] as const;

/** Build blank (unpriced) price items for a new practice from the template. */
export function buildTemplatePriceItems(): PriceItemInput[] {
  return STANDARD_SERVICES.map((s) => ({
    code: s.code,
    name: s.name,
    category: 'STANDARD',
    priceType: 'FIXED',
    pricePence: null,
    qualifier: s.qualifier ?? null,
    description: null,
  }));
}
