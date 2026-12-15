import 'dotenv/config';
import { Prisma, PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import {
  CARE_PLAN_FIELDS, PARASITICIDE_FIELDS, PRACTICE_FIELDS, SCHEDULE_SERVICES, SURGICAL_COMPONENT_KEYS, vatFromGross,
  type BandPrices, type CarePlanItem, type ComponentFlags, type PriceListEntry,
} from '@cma/shared';
import { recordAudit, type AuditActor } from '../src/services/audit.service';
import { snapshot } from '../src/services/mappers';

/**
 * Demo data. EVERYTHING here is fictional (names, prices, URLs) and exists to show the product working.
 * Demo logins (documented in README.md):
 *   owner@demo.test    / DemoVets#2027   (OWNER, all practices)
 *   manager@demo.test  / DemoVets#2027   (PRACTICE_MANAGER, Meadow Vets only)
 *   viewer@demo.test   / DemoVets#2027   (VIEWER, Meadow Vets only)
 */
const prisma = new PrismaClient();
const DEMO_COMPANY_NUMBER = 'DEMO0001';
const DEMO_COMPANY_NUMBERS = ['DEMO0001', 'DEMO0002'];
const DEMO_PRACTICE_SLUGS = ['meadow-vets-demo', 'riverside-vets-demo', 'other-tenant-demo'];
const PASSWORD = 'DemoVets#2027';

const allComponents = (on: SurgicalComponentSet): ComponentFlags => Object.fromEntries(SURGICAL_COMPONENT_KEYS.map((k) => [k, on.includes(k)])) as ComponentFlags;
type SurgicalComponentSet = (typeof SURGICAL_COMPONENT_KEYS)[number][];
const bands = (cat: number, small: number, med: number, large: number, xl: number, giant: number): BandPrices => ({
  CAT: cat, DOG_SMALL: small, DOG_MEDIUM: med, DOG_LARGE: large, DOG_XL: xl, DOG_GIANT: giant,
});

type Spec = Partial<PriceListEntry>;
const offered = (pricePence: number, extra: Spec = {}): Spec => ({ status: 'OFFERED', pricePence, ...extra });
const byWeight = (b: BandPrices, extra: Spec = {}): Spec => ({ status: 'OFFERED', pricingMode: 'BY_SPECIES_WEIGHT', bandPrices: b, ...extra });
const referred = (name: string, url: string): Spec => ({ status: 'REFERRED', thirdPartyName: name, thirdPartyUrl: url });
const notOffered: Spec = { status: 'NOT_OFFERED' };
const SURGICAL = allComponents(['GENERAL_ANAESTHESIA', 'SEDATION', 'POST_OP_PAIN_RELIEF', 'HOSPITALISATION_MONITORING', 'POST_OP_CHECKUPS']);

function meadowPrices(): Record<string, Spec[]> {
  return {
    FIRST_CONSULTATION: [offered(4800, { durationMinutes: 20 })],
    REPEAT_CONSULTATION: [offered(3000)],
    OOH_CONSULTATION: [offered(14500, { thirdPartyName: 'Nightowl Emergency Vets (demo)', thirdPartyUrl: 'https://example.com/nightowl/prices' })],
    NURSE_CONSULTATION: [offered(1800, { durationMinutes: 15 })],
    NAIL_CLIPPING: [offered(1200)],
    ANAL_GLAND_EXPRESSION: [offered(1500)],
    MICROCHIPPING: [offered(2500)],
    ANIMAL_HEALTH_CERTIFICATE: [offered(9500, { additionalAnimalPricePence: 1500 })],
    VACCINATIONS_PRIMARY: [byWeight(bands(5400, 5400, 5400, 5400, 5400, 5400))],
    VACCINATIONS_BOOSTER: [offered(3800), offered(4300, { variant: 'Booster including leptospirosis L4', isStandardOption: false })],
    VACCINATION_KENNEL_COUGH: [offered(2600)],
    PET_CARE_PLAN_MONTHLY: [offered(2499, { infoUrl: 'https://example.com/meadow-vets/care-plans' })],
    PRESCRIPTION_FEE: [offered(1500)],
    PRESCRIPTION_FEE_ADDITIONAL: [offered(700)],
    PRESCRIPTION_FEE_REPEAT: [offered(1000)],
    DISPENSING_FEE: [offered(1200)],
    MEDICINE_ADMINISTRATION_INJECTION: [offered(1500)],
    INSURANCE_ADMIN_FEES: [offered(1800)],
    DENTAL_ASSESSMENT: [offered(28500, { components: SURGICAL })],
    CASTRATION: [byWeight(bands(8500, 19500, 24500, 29500, 34500, 39500), { components: SURGICAL })],
    SPAY_OPEN: [byWeight(bands(10500, 29500, 34500, 39500, 44500, 49500), { components: SURGICAL })],
    SPAY_LAPAROSCOPIC: [referred('Demo Referral Hospital', 'https://example.com/referral-hospital')],
    PHYSIOTHERAPY_SESSION: [notOffered],
    LASER_THERAPY_SESSION: [offered(4500, { durationMinutes: 20 })],
    XRAY: [offered(38500)],
    ULTRASOUND_ABDOMINAL: [offered(18500)],
    ULTRASOUND_ECHO: [referred('Demo Referral Hospital', 'https://example.com/referral-hospital')],
    CYTOLOGY_EAR_SWAB: [offered(2800)],
    CYTOLOGY_FNA: [offered(4500)],
    URINE_SCREEN: [offered(2200)],
    CT_SCAN: [referred('Demo Referral Hospital', 'https://example.com/referral-hospital')],
    MRI_SCAN: [referred('Demo Referral Hospital', 'https://example.com/referral-hospital')],
    PRE_ANAESTHETIC_BLOOD_TEST: [offered(7500)],
    EUTHANASIA: [byWeight(bands(8500, 9500, 11500, 13500, 15500, 17500))],
    CREMATION_COMMUNAL: [byWeight(bands(4500, 5500, 7500, 9500, 11500, 13500), { thirdPartyName: 'Peaceful Paws Cremations (demo)', thirdPartyUrl: 'https://example.com/peaceful-paws' })],
    CREMATION_INDIVIDUAL: [byWeight(bands(15000, 17500, 19500, 22500, 25500, 29500), { thirdPartyName: 'Peaceful Paws Cremations (demo)', thirdPartyUrl: 'https://example.com/peaceful-paws' })],
  };
}

async function main() {
  // Idempotent: remove EVERY demo organisation (DEMO0001, DEMO0002, and any orphans from earlier runs),
  // then any stray demo users/practices. Org deletion cascades to users, practices, prices, audit rows.
  const demoOrgs = await prisma.organisation.findMany({
    where: { OR: [{ companyNumber: { in: DEMO_COMPANY_NUMBERS } }, { users: { some: { email: { endsWith: '@demo.test' } } } }] },
    select: { id: true },
  });
  await prisma.organisation.deleteMany({ where: { id: { in: demoOrgs.map((o) => o.id) } } });
  await prisma.user.deleteMany({ where: { email: { endsWith: '@demo.test' } } });
  await prisma.practice.deleteMany({ where: { slug: { in: DEMO_PRACTICE_SLUGS } } });

  const passwordHash = await bcrypt.hash(PASSWORD, 12);

  const org = await prisma.organisation.create({
    data: { legalName: 'Meadow & Riverside Veterinary Ltd (DEMO)', companyNumber: DEMO_COMPANY_NUMBER, ownershipType: 'INDEPENDENT' },
  });
  const owner = await prisma.user.create({ data: { organisationId: org.id, email: 'owner@demo.test', name: 'Olivia Owner', passwordHash, role: 'OWNER' } });
  const actor: AuditActor = { organisationId: org.id, userId: owner.id, actorEmail: owner.email, source: 'seed' };

  const mkPractice = async (slug: string, name: string, town: string, postcode: string, published: boolean, rich: boolean) => {
    const p = await prisma.practice.create({
      data: {
        organisationId: org.id, slug, name, town, postcode, addressLine1: '1 Example Street', websiteUrl: `https://example.com/${slug}`,
        phone: '01234 567890', email: `hello@${slug}.example.com`, openingHours: 'Mon–Fri 08:00–19:00, Sat 09:00–13:00', speciesTreated: ['Dogs', 'Cats', 'Rabbits'],
        oohArrangement: rich ? 'OUTSOURCED' : 'IN_HOUSE',
        oohProvider: rich ? { tradingName: 'Nightowl Emergency Vets (demo)', phone: '01234 000111', website: 'https://example.com/nightowl', address: '99 Night Road, Exampleton, EX9 9ZZ', openingTimes: 'Weekdays 19:00–08:00; weekends and bank holidays 24 hours', servicesDescription: 'Emergency consultations, hospitalisation and out-of-hours surgery', priceListUrl: 'https://example.com/nightowl/prices' } : Prisma.DbNull,
        staffQualifications: rich ? [{ role: 'Veterinary Surgeon', name: 'Dr A. Example', qualifications: 'BVSc MRCVS' }, { role: 'Registered Veterinary Nurse', name: null, qualifications: 'RVN, Cert VN' }] : [],
        pssAccreditations: rich ? [{ title: 'RCVS Practice Standards Scheme — General Practice', kind: 'ACCREDITATION', detail: null }] : [],
        isPublished: published, homepageLinkConfirmed: rich,
      },
    });
    await recordAudit(prisma as unknown as Prisma.TransactionClient, actor, { practiceId: p.id, entityType: 'Practice', entityId: p.id, entityLabel: p.name, action: 'create', before: null, after: snapshot(p, PRACTICE_FIELDS), fields: [...PRACTICE_FIELDS] });
    const spec = rich ? meadowPrices() : {};
    let order = 0;
    for (const s of SCHEDULE_SERVICES) {
      const variants = spec[s.code] ?? [notOffered];
      for (const v of variants) {
        const e = { status: 'NOT_OFFERED', pricingMode: 'SINGLE', pricePence: null, bandPrices: {}, oohPricePence: null, oohBandPrices: {}, durationMinutes: null, additionalAnimalPricePence: null, infoUrl: null, components: {}, thirdPartyName: null, thirdPartyUrl: null, variant: '', isStandardOption: true, ...v };
        await prisma.priceItem.create({
          data: {
            practiceId: p.id, code: s.code, variant: e.variant ?? '', sortOrder: order++, isStandardOption: e.isStandardOption ?? true, status: e.status as never, pricingMode: e.pricingMode as never,
            pricePence: e.pricePence, bandPrices: (e.bandPrices ?? {}) as Prisma.InputJsonValue, oohPricePence: e.oohPricePence, oohBandPrices: (e.oohBandPrices ?? {}) as Prisma.InputJsonValue,
            durationMinutes: e.durationMinutes, additionalAnimalPricePence: e.additionalAnimalPricePence, infoUrl: e.infoUrl, components: (e.components ?? {}) as Prisma.InputJsonValue,
            thirdPartyName: e.thirdPartyName, thirdPartyUrl: e.thirdPartyUrl,
          },
        });
      }
    }
    return p;
  };

  const meadow = await mkPractice('meadow-vets-demo', 'Meadow Vets (demo)', 'Exampleton', 'EX1 1AA', true, true);
  const riverside = await mkPractice('riverside-vets-demo', 'Riverside Vets (demo)', 'Sampleford', 'SF2 2BB', false, false);

  // Parasiticides for Meadow (demo products — not real authorised product names/prices)
  const paras = [
    { productName: 'Demo-Spot On for Cats 4–8 kg, 3 pipettes (VM 00000/0001)', brandName: 'DemoSpot', isOwnBrand: false, activeIngredients: ['Fipronil'], amount: '3 pipettes × 0.67 ml', strength: '50 mg/ml; cats 4–8 kg', species: 'Cat', pricePence: 2495, unitsSoldLastFy: 540 },
    { productName: 'Demo-Chew Medium Dog 10–25 kg, 3 tablets (VM 00000/0002)', brandName: 'DemoChew', isOwnBrand: false, activeIngredients: ['Afoxolaner'], amount: '3 tablets', strength: '68 mg; dogs 10–25 kg', species: 'Dog', pricePence: 3295, unitsSoldLastFy: 420 },
    { productName: 'Meadow Own-Brand Wormer Tablets, 4 tablets (VM 00000/0003)', brandName: 'Meadow Wormer', isOwnBrand: true, activeIngredients: ['Praziquantel', 'Pyrantel embonate'], amount: '4 tablets', strength: '50 mg/144 mg per tablet; dogs up to 10 kg', species: 'Dog', pricePence: 895, unitsSoldLastFy: 310 },
    { productName: 'Demo-Tick Collar Large Dog (VM 00000/0004)', brandName: 'DemoTick', isOwnBrand: false, activeIngredients: ['Flumethrin', 'Imidacloprid'], amount: '1 collar (70 cm)', strength: '4.5 g; dogs over 8 kg', species: 'Dog', pricePence: 3895, unitsSoldLastFy: 120 },
  ];
  for (const p of paras) {
    const row = await prisma.parasiticide.create({ data: { ...p, practiceId: meadow.id, vatPence: vatFromGross(p.pricePence), additionalChargesPence: 1200, additionalChargesDescription: 'Dispensing fee', alwaysShow: false } });
    await recordAudit(prisma as unknown as Prisma.TransactionClient, actor, { practiceId: meadow.id, entityType: 'Parasiticide', entityId: row.id, entityLabel: row.productName, action: 'create', before: null, after: snapshot(row, PARASITICIDE_FIELDS), fields: [...PARASITICIDE_FIELDS] });
  }

  // Care plan with a savings claim
  const items: CarePlanItem[] = [
    { name: 'Annual booster vaccination', accessCount: 1, unlimited: false, oneOffInLifetime: false, timeframe: 'Once per 12-month plan year', standalonePricePence: 3800, isParasiticide: false, savingsUse: 'RECURRING' },
    { name: 'Health check consultations', accessCount: 2, unlimited: false, oneOffInLifetime: false, timeframe: 'Twice per 12-month plan year', standalonePricePence: 4800, isParasiticide: false, savingsUse: 'RECURRING' },
    { name: 'Flea, tick and worming treatment', accessCount: 1, unlimited: false, oneOffInLifetime: false, timeframe: 'Throughout the 12-month plan year', standalonePricePence: null, isParasiticide: true, savingsUse: 'RECURRING' },
    { name: 'Nail clips', accessCount: 4, unlimited: false, oneOffInLifetime: false, timeframe: 'Up to four per 12-month plan year', standalonePricePence: 1200, isParasiticide: false, savingsUse: 'RECURRING' },
    { name: 'Microchipping', accessCount: 1, unlimited: false, oneOffInLifetime: true, timeframe: 'Once in a pet\'s lifetime', standalonePricePence: 2500, isParasiticide: false, savingsUse: 'ONE_OFF' },
  ];
  const plan = await prisma.carePlan.create({
    data: {
      practiceId: meadow.id, name: 'Meadow Complete Care — Dog', species: 'Dog', description: 'Routine preventative care for adult dogs, spread over monthly payments.', items: items as unknown as Prisma.InputJsonValue,
      monthlyPricePence: 2499, annualPricePence: 29988, contractDurationMonths: 12, autoRenews: true, noticePeriodDays: 30, cancellationFeesSummary: 'No fee after the first 12 months; before then the remaining months are payable.',
      termsUrl: 'https://example.com/meadow-vets/care-plan-terms', includesParasiticides: true, includedParasiticides: ['DemoChew (medium dogs)', 'Meadow Wormer'], parasiticideAnnualPricePence: 18000,
      parasiticideExampleDescription: 'Year-round flea, tick and worming protection for a medium-sized dog, including dispensing fees', savingsClaim: 'QUANTIFIED',
    },
  });
  await recordAudit(prisma as unknown as Prisma.TransactionClient, actor, { practiceId: meadow.id, entityType: 'CarePlan', entityId: plan.id, entityLabel: plan.name, action: 'create', before: null, after: snapshot(plan, CARE_PLAN_FIELDS), fields: [...CARE_PLAN_FIELDS] });

  await prisma.user.create({ data: { organisationId: org.id, email: 'manager@demo.test', name: 'Mo Manager', passwordHash, role: 'PRACTICE_MANAGER', practices: { create: [{ practiceId: meadow.id }] } } });
  await prisma.user.create({ data: { organisationId: org.id, email: 'viewer@demo.test', name: 'Vi Viewer', passwordHash, role: 'VIEWER', practices: { create: [{ practiceId: meadow.id }] } } });

  // A second, unrelated organisation: lets you verify tenant isolation by logging in as each.
  const other = await prisma.organisation.create({ data: { legalName: 'Other Tenant Vets Ltd (DEMO)', companyNumber: 'DEMO0002' } });
  await prisma.user.create({ data: { organisationId: other.id, email: 'other@demo.test', name: 'Other Owner', passwordHash, role: 'OWNER' } });
  const p3 = await prisma.practice.create({ data: { organisationId: other.id, slug: 'other-tenant-demo', name: 'Other Tenant Vets (demo)', addressLine1: '5 Elsewhere Road', town: 'Otherton', postcode: 'OT3 3CC' } });
  await prisma.priceItem.createMany({ data: SCHEDULE_SERVICES.map((s, i) => ({ practiceId: p3.id, code: s.code, variant: '', sortOrder: i })) });

  console.log(`Seeded demo organisation with practices "${meadow.slug}" (published, mostly complete) and "${riverside.slug}" (empty template).`);
  console.log('Logins (password DemoVets#2027): owner@demo.test, manager@demo.test, viewer@demo.test, other@demo.test (separate tenant)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
