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
