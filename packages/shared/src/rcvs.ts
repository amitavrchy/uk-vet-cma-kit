import type { PracticeBundle } from './types';
import { PRICE_BANDS, SCHEDULE_CATEGORIES, STATEMENTS, SURGICAL_COMPONENTS, getScheduleService } from './template';
import { entryPriceCells, groupPriceList } from './pricelist';
import { selectParasiticidesForList } from './parasiticides';
import { annualPrice, computeCarePlanSavings } from './careplans';
import { ownershipDisplayName } from './practice';
import { SOURCES } from './sources';
import { toCsv } from './csv';

/**
 * RCVS Find a Vet export (Order Art 10). The RCVS "Find a Vet Web Form" data template (RCVS
 * Undertakings para 4.1) has NOT been published yet, so this is our best-known structure covering
 * every item Article 10(1) lists. See docs/RCVS_FIND_A_VET.md for the assumptions.
 */
export const RCVS_EXPORT_SCHEMA_VERSION = '1.0-assumed';

export interface PublicUrls {
  practiceInformation: string;
  priceList: string;
  parasiticidePriceList: string;
  petCarePlans: string;
}

export interface RcvsExportOptions {
  urls: PublicUrls;
  effectiveFrom?: string;
  now?: Date;
}

export function buildRcvsExport(b: PracticeBundle, opts: RcvsExportOptions) {
  const { practice: p, ownership: o } = b;
  const now = opts.now ?? new Date();
  const group = ownershipDisplayName(o);
  const sections = groupPriceList(b.prices);
  return {
    schema: 'cma-compliance-kit/rcvs-find-a-vet',
    schemaVersion: RCVS_EXPORT_SCHEMA_VERSION,
    status: 'ASSUMED FORMAT — the RCVS Find a Vet Web Form specification has not yet been published',
    generatedAt: now.toISOString(),
    /** RCVS Undertakings 4.1: the web form must allow businesses to state when the information takes effect. */
    effectiveFrom: opts.effectiveFrom ?? now.toISOString().slice(0, 10),
    practiceType: 'FOP',
    rcvsPracticeId: p.rcvsPracticeId ?? null,
    // Art 10(1)(a) — Basic Information (Order Art 2)
    basicInformation: {
      tradingName: p.name,
      postalAddress: { line1: p.addressLine1, line2: p.addressLine2 ?? null, town: p.town, county: p.county ?? null, postcode: p.postcode, country: 'GB' },
      webAddress: p.websiteUrl ?? null,
      email: p.email ?? null,
      telephone: p.phone ?? null,
      openingHours: p.openingHours ?? null,
      typesOfPetsTreated: p.speciesTreated ?? [],
    },
    // Art 10(4) — ownership / Main Entity
    ownership: {
      veterinaryBusinessLegalName: o.legalName,
      companyNumber: o.companyNumber ?? null,
      ownershipType: o.ownershipType,
      mainEntityName: o.ownershipType === 'GROUP_OR_NETWORK' ? (o.mainEntityName ?? null) : null,
      groupTradingName: o.ownershipType === 'GROUP_OR_NETWORK' ? (o.groupTradingName ?? null) : null,
      displayName: group,
    },
    // Art 10(1)(b) — Practice Information
    practiceInformation: {
      staffQualifications: p.staffQualifications ?? [],
      pssAccreditationsAndAwards: p.pssAccreditations ?? [],
      pssInformationUrl: SOURCES.rcvsPss.url,
      outOfHoursArrangement: p.oohArrangement ?? null,
      outsourcedOohProvider: p.oohArrangement === 'OUTSOURCED' ? (p.oohProvider ?? null) : null,
    },
    // Art 10(1)(c) — Price List (Art 7)
    priceList: {
      pricesIncludeVat: true,
      typicalCaseStatement: STATEMENTS.typicalCase,
      mobilePriceFactors: p.isMobile ? (p.mobilePriceFactors ?? null) : null,
      items: sections.flatMap((s) =>
        s.rows.map(({ service, entry: e }) => ({
          scheduleCategory: `${s.category.number}. ${s.category.name}`,
          scheduleCode: service.code,
          scheduleName: service.name,
          scheduleMarker: service.marker || null,
          variant: e.variant || null,
          isStandardOption: e.isStandardOption,
          status: e.status,
          pricingMode: e.pricingMode,
          prices:
            e.status === 'OFFERED'
              ? entryPriceCells(e)
                  .filter((c) => c.pricePence !== null)
                  .map((c) => ({ category: c.band, label: c.label, pricePence: c.pricePence, outOfHoursPricePence: c.oohPricePence }))
              : [],
          durationMinutes: e.durationMinutes,
          additionalAnimalPricePence: e.additionalAnimalPricePence,
          planInformationUrl: e.infoUrl,
          componentsIncluded: service.marker === '*' ? Object.fromEntries(SURGICAL_COMPONENTS.map((c) => [c.key, e.components[c.key] ?? null])) : null,
          thirdPartyProvider: e.thirdPartyName ? { name: e.thirdPartyName, url: e.thirdPartyUrl } : null,
        })),
      ),
    },
    // Art 10(1)(d) — Parasiticide Price List (Art 8)
    parasiticidePriceList: {
      advisoryStatement: STATEMENTS.parasiticideAdvice,
      vmdRegisterOfOnlineRetailersUrl: SOURCES.vmdRegister.url,
      items: selectParasiticidesForList(b.parasiticides).map((x) => ({
        fullAuthorisedProductName: x.productName,
        brandName: x.brandName,
        isOwnBrandMedicine: x.isOwnBrand,
        activeIngredients: x.activeIngredients,
        amount: x.amount,
        strengthAndDosageSize: x.strength,
        species: x.species ?? null,
        pricePence: x.pricePence,
        vatPence: x.vatPence,
        additionalChargesPence: x.additionalChargesPence,
        additionalChargesDescription: x.additionalChargesDescription ?? null,
        isMostCommonParasiticide: x.isMostCommon,
      })),
    },
    // Art 10(1)(e) — Pet Care Plan Standard Information (+ which parasiticides are included)
    petCarePlans: b.carePlans
      .filter((c) => c.isActive !== false)
      .map((c) => {
        const savings = c.savingsClaim !== 'NONE' ? computeCarePlanSavings(c) : null;
        return {
          name: c.name,
          species: c.species ?? null,
          includedProductsAndServices: c.items.map((i) => ({
            name: i.name,
            timesIncludedWithoutAdditionalPayment: i.unlimited ? 'unlimited' : i.accessCount,
            usedOnlyOnceInLifetime: i.oneOffInLifetime,
            timeframe: i.timeframe,
            standalonePricePence: i.isParasiticide ? c.parasiticideAnnualPricePence : i.standalonePricePence,
            standalonePriceNote: i.standalonePriceNote ?? null,
          })),
          monthlyPricePence: c.monthlyPricePence,
          annualPricePence: annualPrice(c),
          cancellationTerms: {
            contractDurationMonths: c.contractDurationMonths,
            autoRenews: c.autoRenews,
            noticePeriodDays: c.noticePeriodDays,
            cancellationFees: c.cancellationFeesSummary,
            termsUrl: c.termsUrl ?? null,
          },
          parasiticides: c.includesParasiticides
            ? {
                included: c.includedParasiticides,
                indicativeStandalone12MonthPricePence: c.parasiticideAnnualPricePence,
                example: c.parasiticideExampleDescription ?? null,
                advisoryStatement: STATEMENTS.carePlanParasiticideAdvice,
              }
            : null,
          savingsClaim: savings
            ? {
                type: c.savingsClaim,
                excludingOneOffServices: { savingPence: savings.excludingOneOff.savingPence, basis: savings.excludingOneOff.basis },
                includingOneOffServices: savings.includingOneOff ? { savingPence: savings.includingOneOff.savingPence, basis: savings.includingOneOff.basis } : null,
              }
            : null,
        };
      }),
    // Art 10(1)(f) — public URLs of the pages where (b)–(e) are published
    publicUrls: opts.urls,
    reference: {
      priceBands: PRICE_BANDS.map((x) => ({ key: x.key, label: x.label })),
      scheduleCategories: SCHEDULE_CATEGORIES.map((c) => `${c.number}. ${c.name}`),
      order: SOURCES.order.url,
    },
  };
}

export type RcvsExport = ReturnType<typeof buildRcvsExport>;

function flatten(v: unknown, path: string, out: [string, string][]) {
  if (v === null || v === undefined) out.push([path, '']);
  else if (Array.isArray(v)) {
    if (v.length === 0) out.push([path, '']);
    else if (v.every((x) => typeof x !== 'object' || x === null)) out.push([path, v.join('; ')]);
    else v.forEach((x, i) => flatten(x, `${path}[${i}]`, out));
  } else if (typeof v === 'object') {
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) flatten(x, path ? `${path}.${k}` : k, out);
  } else out.push([path, String(v)]);
}

/** Long-format CSV (section, item, field, value) — lossless and easy to paste into a web form. */
export function rcvsExportToCsv(e: RcvsExport): string {
  const rows: (string | number)[][] = [['section', 'item', 'field', 'value']];
  for (const [section, value] of Object.entries(e)) {
    if (section === 'reference') continue;
    const items = Array.isArray(value) ? value : value && typeof value === 'object' && Array.isArray((value as { items?: unknown }).items) ? (value as { items: unknown[] }).items : null;
    if (items && Array.isArray(value)) {
      items.forEach((it, i) => {
        const label = (it as { name?: string }).name ?? String(i + 1);
        const pairs: [string, string][] = [];
        flatten(it, '', pairs);
        for (const [f, v] of pairs) rows.push([section, label, f, v]);
      });
      continue;
    }
    if (items) {
      const { items: _items, ...rest } = value as Record<string, unknown>;
      const pairs: [string, string][] = [];
      flatten(rest, '', pairs);
      for (const [f, v] of pairs) rows.push([section, '', f, v]);
      items.forEach((it, i) => {
        const o = it as Record<string, unknown>;
        const label = o.scheduleCode ? `${o.scheduleCode}${o.variant ? ` (${o.variant})` : ''}` : String(o.fullAuthorisedProductName ?? i + 1);
        const p2: [string, string][] = [];
        flatten(it, '', p2);
        for (const [f, v] of p2) rows.push([section, label, f, v]);
      });
      continue;
    }
    const pairs: [string, string][] = [];
    flatten(value, '', pairs);
    for (const [f, v] of pairs) rows.push([section, '', f, v]);
  }
  return toCsv(rows);
}

/** Schedule service name for a code, for UIs that show RCVS rows. */
export function rcvsItemLabel(code: string): string {
  return getScheduleService(code)?.name ?? code;
}
