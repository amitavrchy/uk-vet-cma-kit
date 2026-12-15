/** Parse a human/PMS price string ("£1,234.50", "12", "12.5 GBP") into integer pence. */
export function parsePriceToPence(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? Math.round(raw * 100) : null;
  const cleaned = raw.replace(/[£,\s]|GBP/gi, '').trim();
  if (cleaned === '' || cleaned === '-') return null;
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.replace('-', '').split('.');
  const pence = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return cleaned.startsWith('-') ? -pence : pence;
}

export function formatPence(pence: number | null | undefined): string {
  if (pence === null || pence === undefined) return '—';
  const sign = pence < 0 ? '-' : '';
  const abs = Math.abs(pence);
  const pounds = Math.floor(abs / 100).toLocaleString('en-GB');
  return `${sign}£${pounds}.${String(abs % 100).padStart(2, '0')}`;
}

/** Pence → "12.34" (no symbol), for CSV. */
export function penceToDecimal(pence: number | null | undefined): string {
  if (pence === null || pence === undefined) return '';
  const sign = pence < 0 ? '-' : '';
  const abs = Math.abs(pence);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

export const UK_STANDARD_VAT_PERCENT = 20;

/** VAT contained in a VAT-inclusive price (rounded to the nearest penny). */
export function vatFromGross(grossPence: number, ratePercent: number = UK_STANDARD_VAT_PERCENT): number {
  return Math.round((grossPence * ratePercent) / (100 + ratePercent));
}

/** Gross (inc. VAT) from a net price. */
export function grossFromNet(netPence: number, ratePercent: number = UK_STANDARD_VAT_PERCENT): number {
  return Math.round(netPence * (1 + ratePercent / 100));
}

export function isValidPence(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 100_000_000;
}
