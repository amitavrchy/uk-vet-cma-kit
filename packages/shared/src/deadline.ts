/**
 * Compliance dates (Order Art 3). Veterinary Businesses must comply "from the next Working Day after"
 * the stipulated date. "Working Day" (Art 2) excludes weekends, Christmas Day, Good Friday and bank
 * holidays in the relevant part of the UK. We ship England & Wales bank holidays (GOV.UK feed).
 */
export const CMA_ORDER_PUBLISHED = '2026-09-22';
/** Small Veterinary Businesses: Articles 5, 6, 7, 8, 9 (and 13, 20–23). */
export const SMALL_BUSINESS_REFERENCE_DATE = '2027-03-22';
/** Article 10 floor date ("or 22 September 2027, whichever is later"). */
export const ARTICLE_10_FLOOR_DATE = '2027-09-22';

/** England & Wales bank holidays 2026–2028 from https://www.gov.uk/bank-holidays.json (checked Dec 2026). */
export const ENGLAND_WALES_BANK_HOLIDAYS: readonly string[] = [
  '2026-01-01', '2026-04-03', '2026-04-06', '2026-05-04', '2026-05-25', '2026-08-31', '2026-12-25', '2026-12-28',
  '2027-01-01', '2027-03-26', '2027-03-29', '2027-05-03', '2027-05-31', '2027-08-30', '2027-12-27', '2027-12-28',
  '2028-01-03', '2028-04-14', '2028-04-17', '2028-05-01', '2028-05-29', '2028-08-28', '2028-12-25', '2028-12-26',
];

export function isWorkingDay(isoDate: string, holidays: readonly string[] = ENGLAND_WALES_BANK_HOLIDAYS): boolean {
  const d = new Date(`${isoDate}T00:00:00Z`);
  const dow = d.getUTCDay();
  if (dow === 0 || dow === 6) return false;
  // Christmas Day is never a Working Day even when its bank holiday is substituted to another day.
  if (isoDate.slice(5) === '12-25') return false;
  return !holidays.includes(isoDate);
}

/** The next Working Day strictly after `isoDate`. */
export function nextWorkingDay(isoDate: string, holidays: readonly string[] = ENGLAND_WALES_BANK_HOLIDAYS): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  for (;;) {
    d.setUTCDate(d.getUTCDate() + 1);
    const iso = d.toISOString().slice(0, 10);
    if (isWorkingDay(iso, holidays)) return iso;
  }
}

export function addMonths(isoDate: string, months: number): string {
  const [y, m, day] = isoDate.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
}

/** Small business compliance date for Articles 5–9: Tuesday 23 March 2027. */
export function smallBusinessComplianceDate(holidays: readonly string[] = ENGLAND_WALES_BANK_HOLIDAYS): string {
  return nextWorkingDay(SMALL_BUSINESS_REFERENCE_DATE, holidays);
}

/**
 * Article 10 (RCVS Find a Vet submission): 3 months from the date RCVS fully complies with para 4.1
 * of its Undertakings (the web form goes live), or 22 September 2027, whichever is later — then the
 * next Working Day. If the RCVS date is unknown, returns the floor date and `provisional: true`.
 */
export function article10ComplianceDate(
  rcvsWebFormLiveDate?: string | null,
  holidays: readonly string[] = ENGLAND_WALES_BANK_HOLIDAYS,
): { date: string; provisional: boolean } {
  const fromRcvs = rcvsWebFormLiveDate ? addMonths(rcvsWebFormLiveDate, 3) : null;
  const ref = fromRcvs && fromRcvs > ARTICLE_10_FLOOR_DATE ? fromRcvs : ARTICLE_10_FLOOR_DATE;
  return { date: nextWorkingDay(ref, holidays), provisional: !rcvsWebFormLiveDate };
}

export interface ComplianceDeadline {
  articles: string;
  title: string;
  date: string;
  provisional?: boolean;
  note?: string;
}

export function smallBusinessDeadlines(rcvsWebFormLiveDate?: string | null): ComplianceDeadline[] {
  const a10 = article10ComplianceDate(rcvsWebFormLiveDate);
  return [
    {
      articles: 'Art 5–9',
      title: 'Ownership, practice information, price list, parasiticide price list, pet care plans',
      date: smallBusinessComplianceDate(),
    },
    {
      articles: 'Art 10',
      title: 'Submit information to the RCVS (Find a Vet Web Form)',
      date: a10.date,
      provisional: a10.provisional,
      note: a10.provisional
        ? 'Earliest possible date. Moves later if the RCVS web form goes live after 22 June 2027 (3 months + next working day).'
        : undefined,
    },
  ];
}

export function daysUntil(isoDate: string, now: Date = new Date()): number {
  const target = Date.parse(`${isoDate}T00:00:00Z`);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((target - today) / 86_400_000);
}
