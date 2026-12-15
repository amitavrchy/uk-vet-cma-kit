import type { BandPrices, ComponentFlags, ItemStatus, PriceBand, PriceListEntry, PricingMode } from './types';
import {
  PRICE_BANDS,
  PRICE_BAND_KEYS,
  SCHEDULE_CATEGORIES,
  SCHEDULE_SERVICES,
  SURGICAL_COMPONENT_KEYS,
  blankEntry,
  getScheduleService,
  scheduleDisplayName,
  sortEntries,
  type ScheduleCategory,
  type ScheduleService,
} from './template';
import { formatPence, isValidPence } from './money';
import { Reader, isPlainObject } from './validate';

export const ITEM_STATUSES: readonly ItemStatus[] = ['OFFERED', 'NOT_OFFERED', 'REFERRED'];
export const PRICING_MODES: readonly PricingMode[] = ['SINGLE', 'BY_SPECIES_WEIGHT'];

/** Editable fields of a price list entry (API whitelist). */
export const PRICE_ENTRY_FIELDS = [
  'variant', 'isStandardOption', 'status', 'pricingMode', 'pricePence', 'bandPrices', 'oohPricePence', 'oohBandPrices',
  'durationMinutes', 'additionalAnimalPricePence', 'infoUrl', 'components', 'thirdPartyName', 'thirdPartyUrl',
] as const;

function readBandPrices(v: unknown, field: string, issues: string[]): BandPrices | undefined {
  if (v === undefined) return undefined;
  if (v === null) return {};
  if (!isPlainObject(v)) return issues.push(`${field} must be an object of band → pence`), undefined;
  const out: BandPrices = {};
  for (const [k, p] of Object.entries(v)) {
    if (!PRICE_BAND_KEYS.includes(k as PriceBand)) {
      issues.push(`${field}.${k} is not a valid species/weight category`);
      continue;
    }
    if (p === null || p === undefined || p === '') continue;
    if (!isValidPence(p)) issues.push(`${field}.${k} must be a whole number of pence ≥ 0`);
    else out[k as PriceBand] = p;
  }
  return out;
}

function readComponents(v: unknown, issues: string[]): ComponentFlags | undefined {
  if (v === undefined) return undefined;
  if (v === null) return {};
  if (!isPlainObject(v)) return issues.push('components must be an object'), undefined;
  const out: ComponentFlags = {};
  for (const [k, b] of Object.entries(v)) {
    if (!SURGICAL_COMPONENT_KEYS.includes(k as never)) issues.push(`components.${k} is not an Art 7(2)(e) component`);
    else if (typeof b !== 'boolean') issues.push(`components.${k} must be true/false`);
    else out[k as keyof ComponentFlags] = b;
  }
  return out;
}

/**
 * Validate an untrusted partial update for a price-list entry. Returns only supplied, valid fields.
 * Free text is restricted to the variant label (Art 7(2)(b)) and third-party name.
 */
export function parsePriceEntryPatch(body: unknown): { patch: Partial<PriceListEntry>; issues: string[] } {
  if (!isPlainObject(body)) return { patch: {}, issues: ['body must be an object'] };
  const r = new Reader(body);
  const issues: string[] = [];
  const patch: Partial<PriceListEntry> = {};
  const variant = r.str('variant', { max: 80 });
  if (variant !== undefined) patch.variant = variant ?? '';
  const set = <K extends keyof PriceListEntry>(k: K, v: PriceListEntry[K] | undefined) => {
    if (v !== undefined) patch[k] = v;
  };
  set('isStandardOption', r.bool('isStandardOption'));
  set('status', r.oneOf('status', ITEM_STATUSES));
  set('pricingMode', r.oneOf('pricingMode', PRICING_MODES));
  set('pricePence', r.pence('pricePence'));
  set('oohPricePence', r.pence('oohPricePence'));
  set('durationMinutes', r.int('durationMinutes', { min: 1, max: 600 }));
  set('additionalAnimalPricePence', r.pence('additionalAnimalPricePence'));
  set('infoUrl', r.url('infoUrl'));
  set('thirdPartyName', r.str('thirdPartyName', { max: 200 }));
  set('thirdPartyUrl', r.url('thirdPartyUrl'));
  set('bandPrices', readBandPrices(body.bandPrices, 'bandPrices', issues));
  set('oohBandPrices', readBandPrices(body.oohBandPrices, 'oohBandPrices', issues));
  set('components', readComponents(body.components, issues));
  if (patch.variant && /[\r\n]/.test(patch.variant)) issues.push('variant must be a single line');
  return { patch, issues: [...r.issues, ...issues] };
}

// ---------------------------------------------------------------------------------------------
// Completeness checks (used by the checklist and the editor)
// ---------------------------------------------------------------------------------------------

export interface EntryIssue {
  code: string;
  variant: string;
  severity: 'error' | 'warning';
  message: string;
  ref: string;
}

function hasAnyPrice(e: PriceListEntry): boolean {
  return e.pricingMode === 'SINGLE' ? e.pricePence !== null : Object.values(e.bandPrices).some((p) => p !== undefined);
}

export function entryIssues(e: PriceListEntry, svc: ScheduleService | undefined = getScheduleService(e.code)): EntryIssue[] {
  const out: EntryIssue[] = [];
  const add = (severity: EntryIssue['severity'], message: string, ref: string) => out.push({ code: e.code, variant: e.variant, severity, message, ref });
  if (!svc) {
    add('error', `"${e.code}" is not a Schedule 1 item`, 'Art 7(2)(a)');
    return out;
  }
  if (e.status === 'REFERRED' && !e.thirdPartyName) add('warning', 'Name the third party owners are referred to', 'Art 7(7)');
  if (e.status !== 'OFFERED') return out;

  if (!hasAnyPrice(e)) add('error', 'Offered but no price set', 'Art 7(1)');
  if (svc.requiredInfo.includes('DURATION_MINUTES') && !e.durationMinutes) add('error', 'Standard appointment duration (minutes) is required', 'Schedule 1');
  if (svc.requiredInfo.includes('ADDITIONAL_ANIMAL_CHARGE') && e.additionalAnimalPricePence === null)
    add('error', 'Charge for additional animals on the certificate is required (enter 0 if none)', 'Schedule 1');
  if (svc.requiredInfo.includes('PLAN_INFO_LINK') && !e.infoUrl) add('error', 'Hyperlink to pet care plan information is required', 'Schedule 1');
  if (svc.requiredInfo.includes('COMPONENT_CHECKBOXES')) {
    const missing = SURGICAL_COMPONENT_KEYS.filter((k) => typeof e.components[k] !== 'boolean');
    if (missing.length) add('error', `Tick or untick every component checkbox (${missing.length} not set)`, 'Art 7(2)(e)');
  }
  if (svc.requiredInfo.includes('THIRD_PARTY_PROVIDER') && e.thirdPartyName && !e.thirdPartyUrl)
    add('error', "Third-party provider's website link is required", svc.code === 'OOH_CONSULTATION' ? 'Art 7(2)(i)' : 'Art 7(2)(j)');
  if (e.pricingMode === 'BY_SPECIES_WEIGHT') {
    const priced = PRICE_BAND_KEYS.filter((k) => e.bandPrices[k] !== undefined);
    if (priced.length > 0 && priced.length < PRICE_BAND_KEYS.length)
      add('warning', `Only ${priced.length} of 6 species/weight categories priced — unpriced categories show as not offered`, 'Art 7(2)(c)');
  }
  return out;
}

/** Issues that span entries for a code: variants need exactly one standard option (Art 7(2)(b)). */
export function priceListIssues(entries: PriceListEntry[]): EntryIssue[] {
  const out: EntryIssue[] = entries.flatMap((e) => entryIssues(e));
  const byCode = new Map<string, PriceListEntry[]>();
  for (const e of entries) byCode.set(e.code, [...(byCode.get(e.code) ?? []), e]);
  for (const s of SCHEDULE_SERVICES) {
    const list = byCode.get(s.code) ?? [];
    if (list.length === 0) out.push({ code: s.code, variant: '', severity: 'error', message: 'Schedule 1 item missing from price list', ref: 'Art 7(1)' });
    const offered = list.filter((e) => e.status === 'OFFERED');
    if (offered.length > 1) {
      const std = offered.filter((e) => e.isStandardOption).length;
      if (std !== 1)
        out.push({ code: s.code, variant: '', severity: 'error', message: `${offered.length} variants offered: mark exactly one as the standard option (${std} marked)`, ref: 'Art 7(2)(b)' });
    }
  }
  const seen = new Set<string>();
  for (const e of entries) {
    const k = `${e.code}|${e.variant.toLowerCase()}`;
    if (seen.has(k)) out.push({ code: e.code, variant: e.variant, severity: 'error', message: 'Duplicate variant', ref: 'Art 7(2)(b)' });
    seen.add(k);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Display helpers (public page, widget, PDF)
// ---------------------------------------------------------------------------------------------

export function entryDisplayName(e: Pick<PriceListEntry, 'code' | 'variant'>): string {
  const s = getScheduleService(e.code);
  const base = s ? scheduleDisplayName(s) : e.code;
  return e.variant ? `${base} — ${e.variant}` : base;
}

export interface PriceCell {
  band: PriceBand | 'ALL';
  label: string;
  pricePence: number | null;
  oohPricePence: number | null;
}

/** Per-band prices for an entry. SINGLE mode returns one 'ALL' cell. */
export function entryPriceCells(e: PriceListEntry): PriceCell[] {
  if (e.pricingMode === 'SINGLE') return [{ band: 'ALL', label: 'All pets', pricePence: e.pricePence, oohPricePence: e.oohPricePence }];
  return PRICE_BANDS.map((b) => ({ band: b.key, label: b.label, pricePence: e.bandPrices[b.key] ?? null, oohPricePence: e.oohBandPrices[b.key] ?? null }));
}

export function hasOohPrice(e: PriceListEntry): boolean {
  return e.pricingMode === 'SINGLE' ? e.oohPricePence !== null : Object.keys(e.oohBandPrices).length > 0;
}

/** One-line price text, e.g. "£48.00" or "Cat £40.00 · Small dog (<10kg) £45.00 …". */
export function formatEntryPrice(e: PriceListEntry): string {
  if (e.status === 'REFERRED') return 'Referred to third party';
  if (e.status === 'NOT_OFFERED') return 'Not offered';
  const cells = entryPriceCells(e).filter((c) => e.pricingMode === 'SINGLE' || c.pricePence !== null);
  if (cells.length === 0) return 'Not offered';
  const one = (c: PriceCell) => {
    const p = formatPence(c.pricePence);
    return c.oohPricePence !== null ? `${p} (out of hours ${formatPence(c.oohPricePence)})` : p;
  };
  if (e.pricingMode === 'SINGLE') return one(cells[0]);
  return cells.map((c) => `${c.label} ${one(c)}`).join(' · ');
}

export interface PriceListSection {
  category: ScheduleCategory;
  rows: { service: ScheduleService; entry: PriceListEntry }[];
}

/**
 * Group entries by Schedule 1 category in Schedule order. Every Schedule item appears at least once
 * (missing ones are rendered as not offered), so the published list always shows all 36 names.
 */
export function groupPriceList(entries: PriceListEntry[]): PriceListSection[] {
  const sorted = sortEntries(entries.filter((e) => getScheduleService(e.code)));
  const present = new Set(sorted.map((e) => e.code));
  const all = sortEntries([...sorted, ...SCHEDULE_SERVICES.filter((s) => !present.has(s.code)).map((s) => blankEntry(s.code))]);
  return SCHEDULE_CATEGORIES.map((category) => ({
    category,
    rows: all
      .map((entry) => ({ service: getScheduleService(entry.code)!, entry }))
      .filter((r) => r.service.category === category.key),
  }));
}

/** Does any offered entry price by species/weight? (decides whether to render band columns) */
export function usesSpeciesBands(entries: PriceListEntry[]): boolean {
  return entries.some((e) => e.status === 'OFFERED' && e.pricingMode === 'BY_SPECIES_WEIGHT');
}

/** Summary counts for dashboards. */
export function priceListStats(entries: PriceListEntry[]) {
  const base = SCHEDULE_SERVICES.map((s) => entries.filter((e) => e.code === s.code));
  const offered = base.filter((l) => l.some((e) => e.status === 'OFFERED')).length;
  const referred = base.filter((l) => !l.some((e) => e.status === 'OFFERED') && l.some((e) => e.status === 'REFERRED')).length;
  const issues = priceListIssues(entries).filter((i) => i.severity === 'error');
  return { total: SCHEDULE_SERVICES.length, offered, referred, notOffered: SCHEDULE_SERVICES.length - offered - referred, errorCount: issues.length };
}
