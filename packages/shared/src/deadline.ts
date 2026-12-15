/**
 * CMA Order (published 22 Sep 2026): for small businesses the compliance date for ownership info,
 * practice info, price list, parasiticide price list and pet-care-plan info is the
 * working day after 22 March 2027.
 */
export const CMA_ORDER_PUBLISHED = '2026-09-22';
export const SMALL_BUSINESS_REFERENCE_DATE = '2027-03-22';

/** TODO: load England & Wales / Scotland / NI bank holidays (gov.uk JSON) instead of weekends only. */
export function nextWorkingDay(isoDate: string, holidays: string[] = []): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  do {
    d.setUTCDate(d.getUTCDate() + 1);
  } while (d.getUTCDay() === 0 || d.getUTCDay() === 6 || holidays.includes(d.toISOString().slice(0, 10)));
  return d.toISOString().slice(0, 10);
}

export function smallBusinessComplianceDate(holidays: string[] = []): string {
  return nextWorkingDay(SMALL_BUSINESS_REFERENCE_DATE, holidays);
}

export function daysUntil(isoDate: string, now: Date = new Date()): number {
  const target = Date.parse(`${isoDate}T00:00:00Z`);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((target - today) / 86_400_000);
}
