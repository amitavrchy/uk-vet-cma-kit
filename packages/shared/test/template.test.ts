import { describe, expect, it } from 'vitest';
import {
  PRICE_BANDS, SCHEDULE_CATEGORIES, SCHEDULE_SERVICES, SURGICAL_COMPONENTS, buildTemplatePriceItems, getScheduleService, scheduleDisplayName, sortEntries,
} from '../src';

/** Names copied verbatim from Schedule 1 (.claude-sources/schedule_1_price_list_schedule.txt). */
const OFFICIAL: Record<string, string[]> = {
  CONSULTATION_PREVENTATIVE: [
    'First consultation', 'Repeat consultation', 'Out-of-hours consultation', 'Nurse consultation', 'Nail clipping', 'Anal gland expression', 'Microchipping', 'Animal health certificate',
    'Vaccinations primary course (including consultation)', 'Vaccinations booster (including consultation)', 'Vaccination for kennel cough (including consultation)', 'Pet care plan(s) (monthly cost)',
  ],
  PRESCRIPTION_DISPENSING: [
    'Prescription fee', 'Prescription fee for additional items prescribed at the same time as another medication', 'Prescription fee (repeat)', 'Dispensing fee',
    'Medicine administration fee - injections under the skin or into the muscle', 'Insurance administration fees',
  ],
  SURGERIES_TREATMENTS: [
    'Dental assessment (initial examination of mouth, scale and polish)', 'Castration', 'Spay (traditional/open)', 'Spay (laparoscopic/keyhole)', 'Physiotherapy session', 'Laser therapy session',
  ],
  DIAGNOSTICS_LAB: [
    'X-ray (including sedation/general anaesthesia and three images)', 'Ultrasound (abdominal, single organ)', 'Ultrasound (echocardiogram)', 'Cytology test (ear swab)', 'Cytology (fine needle aspiration)',
    'Basic urine screen (including urine dipstick and measurement of specific gravity)', 'CT scan per body part (including general anaesthetic and images)',
    'MRI scan per body part (including general anaesthetic and images)', 'Pre-surgical/pre-anaesthetic blood test',
  ],
  END_OF_LIFE: ['Euthanasia', 'Cremation: communal', 'Cremation: individual'],
};

describe('Schedule 1 template', () => {
  it('has exactly the 36 official items', () => {
    expect(SCHEDULE_SERVICES).toHaveLength(36);
    expect(new Set(SCHEDULE_SERVICES.map((s) => s.code)).size).toBe(36);
  });
  it('has the 5 official categories with 12/6/6/9/3 items', () => {
    expect(SCHEDULE_CATEGORIES.map((c) => c.count)).toEqual([12, 6, 6, 9, 3]);
    expect(SCHEDULE_CATEGORIES.map((c) => c.name)).toEqual([
      'Consultation and preventative care', 'Prescription, dispensing and administration', 'Surgeries and treatments', 'Diagnostics and laboratory tests', 'End-of-life care',
    ]);
    for (const c of SCHEDULE_CATEGORIES) expect(SCHEDULE_SERVICES.filter((s) => s.category === c.key)).toHaveLength(c.count);
  });
  it('uses the exact Schedule 1 names in order (Art 7(2)(a))', () => {
    for (const [cat, names] of Object.entries(OFFICIAL)) expect(SCHEDULE_SERVICES.filter((s) => s.category === cat).map((s) => s.name)).toEqual(names);
  });
  it('marks * (Art 7(2)(e)) and ** (third party) items as in Schedule 1', () => {
    expect(SCHEDULE_SERVICES.filter((s) => s.marker === '*').map((s) => s.name)).toEqual([
      'Dental assessment (initial examination of mouth, scale and polish)', 'Castration', 'Spay (traditional/open)', 'Spay (laparoscopic/keyhole)',
    ]);
    expect(SCHEDULE_SERVICES.filter((s) => s.marker === '**').map((s) => s.name)).toEqual(['Out-of-hours consultation', 'Cremation: communal', 'Cremation: individual']);
    expect(scheduleDisplayName(getScheduleService('CASTRATION')!)).toBe('Castration*');
  });
  it('models the extra required information per item', () => {
    const need = (info: string) => SCHEDULE_SERVICES.filter((s) => s.requiredInfo.includes(info as never)).map((s) => s.code);
    expect(need('DURATION_MINUTES')).toEqual(['FIRST_CONSULTATION', 'NURSE_CONSULTATION', 'PHYSIOTHERAPY_SESSION', 'LASER_THERAPY_SESSION']);
    expect(need('ADDITIONAL_ANIMAL_CHARGE')).toEqual(['ANIMAL_HEALTH_CERTIFICATE']);
    expect(need('PLAN_INFO_LINK')).toEqual(['PET_CARE_PLAN_MONTHLY']);
  });
  it('lists the 7 Art 7(2)(e)(i) components', () => {
    expect(SURGICAL_COMPONENTS.map((c) => c.label)).toEqual([
      'General anaesthesia', 'Local anaesthesia', 'Sedation', 'Post-operative pain relief', 'Hospitalisation and monitoring', 'Pre-operative blood tests', 'Post-operative check-ups',
    ]);
  });
  it('has the six Art 7(2)(c) species/weight categories', () => {
    expect(PRICE_BANDS.map((b) => b.label)).toEqual([
      'Cat', 'Small dog (<10kg)', 'Medium dog (10 to <25kg)', 'Large dog (25 to <40kg)', 'Extra-large dog (40 to <60kg)', 'Giant dog (60kg and over)',
    ]);
  });
  it('builds an unpriced, not-offered template and sorts in Schedule order', () => {
    const items = buildTemplatePriceItems();
    expect(items).toHaveLength(36);
    expect(items.every((i) => i.status === 'NOT_OFFERED' && i.pricePence === null && i.variant === '')).toBe(true);
    const shuffled = [...items].reverse();
    expect(sortEntries(shuffled).map((e) => e.code)).toEqual(SCHEDULE_SERVICES.map((s) => s.code));
  });
});
