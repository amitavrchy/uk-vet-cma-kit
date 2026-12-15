import type { CarePlanInfo, CarePlanItem, SavingsClaimType, SavingsUse } from './types';
import { Reader, isPlainObject } from './validate';
import { formatPence } from './money';

export const SAVINGS_USES: readonly SavingsUse[] = ['RECURRING', 'ONE_OFF', 'RECURRING_NOT_FIRST_YEAR', 'EXCLUDED'];
export const SAVINGS_CLAIM_TYPES: readonly SavingsClaimType[] = ['NONE', 'GENERAL', 'QUANTIFIED'];
/** Art 9(8)(c): if mean usage of unlimited consultations can't be evidenced, assume ≤2 per year. */
export const DEFAULT_UNLIMITED_CONSULTATIONS = 2;

export const CARE_PLAN_FIELDS = [
  'name', 'species', 'description', 'isActive', 'items', 'monthlyPricePence', 'annualPricePence', 'contractDurationMonths',
  'autoRenews', 'noticePeriodDays', 'cancellationFeesSummary', 'termsUrl', 'includesParasiticides', 'includedParasiticides',
  'parasiticideAnnualPricePence', 'parasiticideExampleDescription', 'savingsClaim',
] as const;

function parseItem(v: unknown, i: number, issues: string[]): CarePlanItem | null {
  if (!isPlainObject(v)) {
    issues.push(`items[${i}] must be an object`);
    return null;
  }
  const r = new Reader(v, `items[${i}].`);
  const item: CarePlanItem = {
    name: r.str('name', { required: true, max: 200 }) ?? '',
    accessCount: r.int('accessCount', { min: 0, max: 1000 }) ?? null,
    unlimited: r.bool('unlimited') ?? false,
    oneOffInLifetime: r.bool('oneOffInLifetime') ?? false,
    timeframe: r.str('timeframe', { max: 200 }) ?? '',
    standalonePricePence: r.pence('standalonePricePence') ?? null,
    standalonePriceNote: r.str('standalonePriceNote', { max: 200 }) ?? null,
    isParasiticide: r.bool('isParasiticide') ?? false,
    savingsUse: r.oneOf('savingsUse', SAVINGS_USES) ?? 'RECURRING',
    assumedAnnualUses: r.int('assumedAnnualUses', { min: 0, max: 365 }) ?? null,
  };
  issues.push(...r.issues);
  return item;
}

/** Validate a care plan body (create = full, update = partial). */
export function parseCarePlan(body: unknown, partial = false): { data: Partial<CarePlanInfo>; issues: string[] } {
  if (!isPlainObject(body)) return { data: {}, issues: ['body must be an object'] };
  const r = new Reader(body);
  const issues: string[] = [];
  const data: Partial<CarePlanInfo> = {};
  const set = <K extends keyof CarePlanInfo>(k: K, v: CarePlanInfo[K] | undefined) => {
    if (v !== undefined) data[k] = v;
  };
  set('name', r.str('name', { required: !partial, max: 200 }) ?? undefined);
  set('species', r.str('species', { max: 100 }));
  set('description', r.str('description', { max: 2000 }));
  set('isActive', r.bool('isActive'));
  set('monthlyPricePence', r.pence('monthlyPricePence'));
  set('annualPricePence', r.pence('annualPricePence'));
  set('contractDurationMonths', r.int('contractDurationMonths', { min: 1, max: 120 }));
  set('autoRenews', r.bool('autoRenews'));
  set('noticePeriodDays', r.int('noticePeriodDays', { min: 0, max: 365 }));
  set('cancellationFeesSummary', r.str('cancellationFeesSummary', { max: 1000 }));
  set('termsUrl', r.url('termsUrl'));
  set('includesParasiticides', r.bool('includesParasiticides'));
  set('includedParasiticides', r.strArray('includedParasiticides', { maxItems: 50, maxLen: 300 }));
  set('parasiticideAnnualPricePence', r.pence('parasiticideAnnualPricePence'));
  set('parasiticideExampleDescription', r.str('parasiticideExampleDescription', { max: 500 }));
  set('savingsClaim', r.oneOf('savingsClaim', SAVINGS_CLAIM_TYPES));
  if (body.items !== undefined) {
    if (!Array.isArray(body.items) || body.items.length > 50) issues.push('items must be a list of at most 50 items');
    else data.items = body.items.map((it, i) => parseItem(it, i, issues)).filter((x): x is CarePlanItem => x !== null);
  }
  if (!partial) {
    data.items ??= [];
    data.autoRenews ??= false;
    data.includesParasiticides ??= false;
    data.includedParasiticides ??= [];
    data.savingsClaim ??= 'NONE';
  }
  return { data, issues: [...r.issues, ...issues] };
}

export function annualPrice(plan: Pick<CarePlanInfo, 'monthlyPricePence' | 'annualPricePence'>): number | null {
  if (plan.annualPricePence !== null && plan.annualPricePence !== undefined) return plan.annualPricePence;
  return plan.monthlyPricePence !== null && plan.monthlyPricePence !== undefined ? plan.monthlyPricePence * 12 : null;
}

export interface SavingsLine {
  name: string;
  units: number;
  valuePence: number;
}

export interface SavingsComparison {
  /** Standalone value of the included services counted in this comparison. */
  standaloneTotalPence: number;
  savingPence: number;
  lines: SavingsLine[];
  /** e.g. "Based on booster vaccinations, 2 consultations, our example for flea, tick and worming treatment = £277.00" */
  basis: string;
}

export interface SavingsResult {
  annualPricePence: number;
  /** Art 9(7)(b): comparison EXCLUDING services required only once (must be shown, equal prominence). */
  excludingOneOff: SavingsComparison;
  /** Optional additional claim including one-off services — must say it includes them (Art 9(7)(a)(i)). */
  includingOneOff: SavingsComparison | null;
  /** Items that could not be valued (missing standalone price). */
  unpriced: string[];
}

function itemUnits(it: CarePlanItem): number {
  if (it.unlimited) return it.assumedAnnualUses ?? DEFAULT_UNLIMITED_CONSULTATIONS;
  return it.accessCount ?? 1;
}

function comparison(plan: CarePlanInfo, annual: number, uses: SavingsUse[], unpriced: Set<string>): SavingsComparison {
  const lines: SavingsLine[] = [];
  for (const it of plan.items) {
    if (!uses.includes(it.savingsUse)) continue;
    if (it.isParasiticide) {
      // Art 9(7)(a)(ii) / 9(8)(b): parasiticide savings use the indicative 12-month standalone price.
      if (plan.parasiticideAnnualPricePence === null) unpriced.add(it.name);
      else lines.push({ name: it.name, units: 1, valuePence: plan.parasiticideAnnualPricePence });
      continue;
    }
    if (it.standalonePricePence === null) {
      unpriced.add(it.name);
      continue;
    }
    const units = itemUnits(it);
    if (units > 0) lines.push({ name: it.name, units, valuePence: it.standalonePricePence * units });
  }
  const total = lines.reduce((s, l) => s + l.valuePence, 0);
  const basis =
    'Based on ' +
    lines.map((l) => (l.units > 1 ? `${l.units} × ${l.name}` : l.name)).join(', ') +
    ` = ${formatPence(total)} if bought separately, compared with ${formatPence(annual)} per year for the plan`;
  return { standaloneTotalPence: total, savingPence: total - annual, lines, basis };
}

/**
 * Savings comparison per Art 9(7)–(8) and Annex 2. Excludes items needing additional payment
 * (savingsUse EXCLUDED), values parasiticides at the indicative 12-month price and unlimited items
 * at evidenced mean usage (default 2 consultations a year).
 */
export function computeCarePlanSavings(plan: CarePlanInfo): SavingsResult | null {
  const annual = annualPrice(plan);
  if (annual === null) return null;
  const unpriced = new Set<string>();
  const excludingOneOff = comparison(plan, annual, ['RECURRING', 'RECURRING_NOT_FIRST_YEAR'], unpriced);
  const hasOneOff = plan.items.some((i) => i.savingsUse === 'ONE_OFF');
  const includingOneOff = hasOneOff ? comparison(plan, annual, ['RECURRING', 'ONE_OFF'], unpriced) : null;
  return { annualPricePence: annual, excludingOneOff, includingOneOff, unpriced: [...unpriced] };
}

/** Missing Pet Care Plan Standard Information / Art 9 requirements for one plan. */
export function carePlanIssues(plan: CarePlanInfo): string[] {
  const out: string[] = [];
  if (!plan.items.length) out.push('(a) list the products and services included');
  plan.items.forEach((it) => {
    const label = it.name || 'unnamed item';
    if (!it.unlimited && it.accessCount === null) out.push(`(b) "${label}": number of times it can be used without additional payment`);
    if (!it.timeframe) out.push(`(d) "${label}": time frame during which it is available`);
    if (it.standalonePricePence === null && !it.isParasiticide && !it.standalonePriceNote)
      out.push(`(f) "${label}": standalone price outside the plan`);
  });
  if (plan.monthlyPricePence === null) out.push('(e) monthly price');
  if (annualPrice(plan) === null) out.push('(e) annual price');
  if (!plan.contractDurationMonths) out.push('(g) contract duration');
  if (plan.autoRenews && plan.noticePeriodDays === null) out.push('(g) notice period for cancellation');
  if (!plan.cancellationFeesSummary) out.push('(g) summary of cancellation fees (write "None" if there are none)');
  if (plan.includesParasiticides) {
    if (!plan.includedParasiticides.length) out.push('Art 9(4)(b): identify which parasiticides are included');
    if (plan.parasiticideAnnualPricePence === null) out.push('Art 9(4)(d): indicative standalone 12-month parasiticide price');
    if (!plan.parasiticideExampleDescription) out.push('Art 9(4)(d)(i): describe the single typical example (without naming a product)');
  }
  if (plan.savingsClaim !== 'NONE') {
    const s = computeCarePlanSavings(plan);
    if (!s) out.push('Art 9(7): savings claim needs a plan price');
    else {
      if (s.unpriced.length) out.push(`Art 9(7): savings claim cannot be calculated — no standalone price for ${s.unpriced.join(', ')}`);
      if (s.excludingOneOff.savingPence <= 0) out.push('Art 9(7)(b): no saving once one-off services are excluded — remove the savings claim');
    }
  }
  return out;
}
