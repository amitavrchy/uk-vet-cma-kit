import { describe, expect, it } from 'vitest';
import { addMonths, article10ComplianceDate, daysUntil, isWorkingDay, nextWorkingDay, smallBusinessComplianceDate, smallBusinessDeadlines } from '../src';

describe('deadlines', () => {
  it('small business compliance date is Tuesday 23 March 2027', () => {
    expect(smallBusinessComplianceDate()).toBe('2027-03-23');
    expect(new Date('2027-03-23T00:00:00Z').getUTCDay()).toBe(2);
  });
  it('skips weekends and England & Wales bank holidays', () => {
    expect(nextWorkingDay('2027-03-19')).toBe('2027-03-22'); // Fri -> Mon
    expect(nextWorkingDay('2027-03-25')).toBe('2027-03-30'); // Good Friday 26th + Easter Monday 29th
    expect(isWorkingDay('2027-03-26')).toBe(false);
    expect(isWorkingDay('2027-03-29')).toBe(false);
    expect(isWorkingDay('2027-05-03')).toBe(false);
    expect(nextWorkingDay('2026-12-24')).toBe('2026-12-29'); // Christmas + Boxing Day substitute
  });
  it('Christmas Day is never a working day', () => {
    expect(isWorkingDay('2027-12-25', [])).toBe(false);
  });
  it('Article 10: later of 22 Sep 2027 and 3 months after RCVS go-live, then next working day', () => {
    expect(article10ComplianceDate()).toEqual({ date: '2027-09-23', provisional: true });
    expect(article10ComplianceDate('2027-03-01')).toEqual({ date: '2027-09-23', provisional: false });
    expect(article10ComplianceDate('2027-08-31')).toEqual({ date: '2027-12-01', provisional: false });
  });
  it('adds months clamping month ends', () => {
    expect(addMonths('2027-08-31', 3)).toBe('2027-11-30');
    expect(addMonths('2027-11-30', 3)).toBe('2028-02-29');
  });
  it('counts days until', () => {
    expect(daysUntil('2027-03-23', new Date('2027-03-22T15:00:00Z'))).toBe(1);
    expect(daysUntil('2027-03-23', new Date('2027-03-23T00:00:00Z'))).toBe(0);
    expect(daysUntil('2027-03-23', new Date('2027-03-25T00:00:00Z'))).toBe(-2);
  });
  it('lists both deadlines', () => {
    const d = smallBusinessDeadlines();
    expect(d.map((x) => x.articles)).toEqual(['Art 5–9', 'Art 10']);
    expect(d[1].provisional).toBe(true);
  });
});
