import type { ParasiticideInfo } from './types';
import { Reader, isPlainObject } from './validate';
import { vatFromGross } from './money';

/** "Most Common Parasiticides" threshold (Order Art 2): ≥100 units in the previous financial year. */
export const MOST_COMMON_UNIT_THRESHOLD = 100;
/** …or, if fewer than 10 products meet the threshold, the top 10 by sales volume. */
export const MOST_COMMON_MIN_PRODUCTS = 10;

export interface SalesRecord {
  id: string;
  unitsSold: number | null | undefined;
}

/**
 * Determine the "Most Common Parasiticides" for a FOP (Order Art 2):
 *  (a) every product with ≥100 units sold in the previous financial year; or
 *  (b) if fewer than 10 products meet (a), the top 10 products by sales volume.
 * Ties at the 10th place are all included (so the list is never arbitrarily truncated).
 * Products with no sales data are ignored. Returns ids in descending sales order.
 */
export function mostCommonParasiticideIds(records: SalesRecord[]): string[] {
  const withSales = records
    .filter((r): r is SalesRecord & { unitsSold: number } => typeof r.unitsSold === 'number' && r.unitsSold > 0)
    .sort((a, b) => b.unitsSold - a.unitsSold || a.id.localeCompare(b.id));
  const overThreshold = withSales.filter((r) => r.unitsSold >= MOST_COMMON_UNIT_THRESHOLD);
  if (overThreshold.length >= MOST_COMMON_MIN_PRODUCTS) return overThreshold.map((r) => r.id);
  if (withSales.length <= MOST_COMMON_MIN_PRODUCTS) return withSales.map((r) => r.id);
  const cutoff = withSales[MOST_COMMON_MIN_PRODUCTS - 1].unitsSold;
  return withSales.filter((r) => r.unitsSold >= cutoff).map((r) => r.id);
}

export interface PublishedParasiticide extends ParasiticideInfo {
  isMostCommon: boolean;
}

/**
 * Products to publish: the Most Common Parasiticides plus any marked "always show".
 * If no sales data has been entered at all, publish everything (and the checklist warns).
 */
export function selectParasiticidesForList<T extends ParasiticideInfo & { id?: string }>(products: T[]): (T & { isMostCommon: boolean })[] {
  const keyed = products.map((p, i) => ({ p, id: p.id ?? `idx-${i}` }));
  const hasSales = keyed.some(({ p }) => typeof p.unitsSoldLastFy === 'number' && p.unitsSoldLastFy > 0);
  if (!hasSales) return products.map((p) => ({ ...p, isMostCommon: false }));
  const common = mostCommonParasiticideIds(keyed.map(({ p, id }) => ({ id, unitsSold: p.unitsSoldLastFy })));
  const order = new Map(common.map((id, i) => [id, i]));
  return keyed
    .filter(({ p, id }) => order.has(id) || p.alwaysShow)
    .sort((a, b) => (order.get(a.id) ?? 1e9) - (order.get(b.id) ?? 1e9) || a.p.productName.localeCompare(b.p.productName))
    .map(({ p, id }) => ({ ...p, isMostCommon: order.has(id) }));
}

export const PARASITICIDE_FIELDS = [
  'productName', 'brandName', 'isOwnBrand', 'activeIngredients', 'amount', 'strength', 'species', 'pricePence', 'vatPence',
  'additionalChargesPence', 'additionalChargesDescription', 'unitsSoldLastFy', 'alwaysShow',
] as const;

/** Validate a create/update body. With `partial`, missing fields are allowed. */
export function parseParasiticide(body: unknown, partial = false): { data: Partial<ParasiticideInfo>; issues: string[] } {
  if (!isPlainObject(body)) return { data: {}, issues: ['body must be an object'] };
  const r = new Reader(body);
  const req = !partial;
  const data: Partial<ParasiticideInfo> = {};
  const set = <K extends keyof ParasiticideInfo>(k: K, v: ParasiticideInfo[K] | undefined) => {
    if (v !== undefined) data[k] = v;
  };
  set('productName', r.str('productName', { required: req, max: 300 }) ?? undefined);
  set('brandName', r.str('brandName', { required: req, max: 200 }) ?? undefined);
  set('isOwnBrand', r.bool('isOwnBrand'));
  set('activeIngredients', r.strArray('activeIngredients', { maxItems: 10, maxLen: 200 }));
  set('amount', r.str('amount', { required: req, max: 200 }) ?? undefined);
  set('strength', r.str('strength', { required: req, max: 300 }) ?? undefined);
  set('species', r.str('species', { max: 100 }));
  set('pricePence', r.pence('pricePence'));
  set('vatPence', r.pence('vatPence'));
  set('additionalChargesPence', r.pence('additionalChargesPence'));
  set('additionalChargesDescription', r.str('additionalChargesDescription', { max: 300 }));
  set('unitsSoldLastFy', r.int('unitsSoldLastFy', { min: 0, max: 10_000_000 }));
  set('alwaysShow', r.bool('alwaysShow'));
  if (req && !data.activeIngredients?.length) r.issues.push('activeIngredients must list at least one active ingredient');
  if (req && data.isOwnBrand === undefined) data.isOwnBrand = false;
  // Default the VAT amount from the standard rate when a price is supplied without one.
  if (data.pricePence != null && data.vatPence === undefined && req) data.vatPence = vatFromGross(data.pricePence);
  if (data.pricePence != null && data.vatPence != null && data.vatPence > data.pricePence) r.issues.push('vatPence cannot exceed pricePence');
  return { data, issues: r.issues };
}

/** Missing required information for one product (definition of "Parasiticide Price List" (a)). */
export function parasiticideIssues(p: ParasiticideInfo): string[] {
  const out: string[] = [];
  if (!p.productName) out.push('full authorised product name');
  if (!p.brandName) out.push('brand name');
  if (!p.activeIngredients?.length) out.push('active ingredient(s)');
  if (!p.amount) out.push('amount (volume or number of tablets)');
  if (!p.strength) out.push('strength and dosage size');
  if (p.pricePence === null) out.push('price inc. VAT');
  if (p.vatPence === null) out.push('amount payable in VAT');
  return out;
}

/** Total payable to purchase (price + unavoidable additional charges). */
export function parasiticideTotalPence(p: ParasiticideInfo): number | null {
  if (p.pricePence === null) return null;
  return p.pricePence + (p.additionalChargesPence ?? 0);
}
