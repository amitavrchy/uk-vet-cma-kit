import type { PracticeBundle } from './types';
import { priceListIssues, type EntryIssue } from './pricelist';
import { parasiticideIssues, selectParasiticidesForList } from './parasiticides';
import { carePlanIssues } from './careplans';
import { basicInfoIssues, ownershipIssues, practiceInfoIssues } from './practice';
import { CITATIONS, type Citation } from './sources';
import { entryDisplayName } from './pricelist';

export type CheckStatus = 'pass' | 'fail' | 'warn' | 'na';

export interface ChecklistItem {
  id: string;
  article: string;
  title: string;
  status: CheckStatus;
  details: string[];
  /** Admin page where it can be fixed. */
  href: string;
  citation: Citation;
}

export interface ChecklistResult {
  items: ChecklistItem[];
  passed: number;
  applicable: number;
  /** 0–100 */
  score: number;
  ready: boolean;
}

const fmtIssue = (i: EntryIssue) => `${entryDisplayName(i)}: ${i.message}`;

/**
 * Auto-evaluate data completeness for one practice against Articles 5–10.
 * It checks what the software can know; it cannot verify the practice's own website (the user
 * confirms the homepage link/metadata) and it is not legal advice.
 */
export function evaluateChecklist(b: PracticeBundle): ChecklistResult {
  const items: ChecklistItem[] = [];
  const add = (id: string, article: string, title: string, href: string, citation: Citation, status: CheckStatus, details: string[] = []) =>
    items.push({ id, article, title, status, details, href, citation });
  const p = b.practice;
  const o = b.ownership;

  // Art 5 — ownership
  const own = ownershipIssues(o);
  const ownWarn: string[] = [];
  if (o.ownershipType === 'INDEPENDENT' && (o.practiceCount ?? 1) > 1)
    ownWarn.push('Your business operates more than one practice: under the Order\'s definition of "Group or Network" (Art 2(a)) you may need to display your business/trading name as the Main Entity — check with your adviser.');
  add('ownership', 'Art 5', 'Ownership information set', '/ownership', CITATIONS.ownership, own.length ? 'fail' : ownWarn.length ? 'warn' : 'pass', [
    ...own.map((x) => `Missing: ${x}`),
    ...ownWarn,
  ]);
  add(
    'website-integration',
    'Art 5(4), 7(4)(a)',
    'Website: "Prices" link on homepage (1 click), ownership banner and <head> metadata installed',
    '/website',
    CITATIONS.oneClick,
    p.homepageLinkConfirmed ? 'pass' : 'fail',
    p.homepageLinkConfirmed ? [] : ['Add the snippets from "Website & widget" to your site, then tick the confirmation.'],
  );

  // Basic info (needed for public pages and Art 10)
  const basic = basicInfoIssues(p);
  add('basic-info', 'Art 10(1)(a)', 'Basic Information complete', '/practice', CITATIONS.rcvs, basic.length ? 'warn' : 'pass', basic.map((x) => `Missing: ${x}`));

  // Art 6 — practice information
  const pi = practiceInfoIssues(p);
  add('practice-info', 'Art 6', 'Practice Information (qualifications, PSS, OOH provider)', '/practice', CITATIONS.practiceInfo, pi.length ? 'fail' : 'pass', pi.map((x) => `Missing: ${x}`));

  // Art 7 — price list
  const issues = priceListIssues(b.prices);
  const errs = issues.filter((i) => i.severity === 'error');
  const byRef = (re: RegExp) => errs.filter((i) => re.test(i.ref));
  const priced = errs.filter((i) => /Art 7\(1\)/.test(i.ref));
  const offeredCount = new Set(b.prices.filter((e) => e.status === 'OFFERED').map((e) => e.code)).size;
  add('price-coverage', 'Art 7(1)', `All offered Schedule 1 items priced (${offeredCount}/36 offered)`, '/prices', CITATIONS.priceList,
    offeredCount === 0 ? 'fail' : priced.length ? 'fail' : 'pass', offeredCount === 0 ? ['No Schedule 1 items marked as offered yet.'] : priced.map(fmtIssue));
  const req = byRef(/Schedule 1/);
  add('price-required-info', 'Schedule 1', 'Required information alongside prices (durations, extra animals, plan link)', '/prices', CITATIONS.scheduleNames, req.length ? 'fail' : 'pass', req.map(fmtIssue));
  const comp = byRef(/7\(2\)\(e\)/);
  add('price-components', 'Art 7(2)(e)', 'Component checkboxes set for * items', '/prices', CITATIONS.components, comp.length ? 'fail' : 'pass', comp.map(fmtIssue));
  const third = byRef(/7\(2\)\((i|j)\)/);
  const oohDetails: string[] = [];
  if (p.oohArrangement === 'OUTSOURCED') {
    const ooh = b.prices.find((e) => e.code === 'OOH_CONSULTATION' && e.variant === '');
    if (!ooh || ooh.status !== 'OFFERED') oohDetails.push('OOH is outsourced: list the price of a consultation under the contracted OOH service (Art 7(2)(i)).');
    else if (!ooh.thirdPartyUrl && !p.oohProvider?.priceListUrl) oohDetails.push("OOH is outsourced: link to the OOH provider's price list page (Art 7(2)(i)).");
  }
  add('price-third-party', 'Art 7(2)(i)-(j)', 'Third-party provider names and links for ** items', '/prices', CITATIONS.cremation,
    third.length || oohDetails.length ? 'fail' : 'pass', [...third.map(fmtIssue), ...oohDetails]);
  const variants = byRef(/7\(2\)\(b\)/);
  add('price-variants', 'Art 7(2)(b)', 'Variants shown separately with one standard option', '/prices', CITATIONS.variants, variants.length ? 'fail' : 'pass', variants.map(fmtIssue));
  const warnings = issues.filter((i) => i.severity === 'warning');
  if (warnings.length) add('price-warnings', 'Art 7(2)(c), 7(7)', 'Price list review points', '/prices', CITATIONS.speciesWeight, 'warn', warnings.map(fmtIssue));
  if (p.isMobile)
    add('mobile', 'Art 7(2)(m)', 'Mobile practice: factors that may increase the price stated', '/practice', CITATIONS.mobile, p.mobilePriceFactors ? 'pass' : 'fail',
      p.mobilePriceFactors ? [] : ['Describe the factors linked to mobile provision that may increase the price.']);

  const activePlans = b.carePlans.filter((c) => c.isActive !== false);
  const planLine = b.prices.find((e) => e.code === 'PET_CARE_PLAN_MONTHLY' && e.status === 'OFFERED');
  if (activePlans.length && !planLine)
    add('plan-line', 'Schedule 1', 'Price list shows "Pet care plan(s) (monthly cost)"', '/prices', CITATIONS.scheduleNames, 'fail', ['You offer pet care plans: price the Schedule 1 line and link to plan information.']);
  else if (!activePlans.length && planLine)
    add('plan-line', 'Schedule 1', 'Price list "Pet care plan(s)" line matches plans offered', '/care-plans', CITATIONS.scheduleNames, 'warn', ['The price list shows a pet care plan, but no active plan has been entered.']);

  // Art 8 — parasiticides
  const listed = selectParasiticidesForList(b.parasiticides);
  const paraIssues = listed.flatMap((x) => {
    const miss = parasiticideIssues(x);
    return miss.length ? [`${x.brandName || x.productName || 'Product'}: missing ${miss.join(', ')}`] : [];
  });
  const hasSales = b.parasiticides.some((x) => (x.unitsSoldLastFy ?? 0) > 0);
  add('parasiticides', 'Art 8', `Parasiticide price list complete (${listed.length} listed)`, '/parasiticides', CITATIONS.parasiticides,
    b.parasiticides.length === 0 ? 'warn' : paraIssues.length ? 'fail' : hasSales ? 'pass' : 'warn',
    b.parasiticides.length === 0
      ? ['No parasiticides entered. If the practice sells flea, tick or worming products, the Parasiticide Price List is required.']
      : [...paraIssues, ...(hasSales ? [] : ['Enter units sold last financial year so the "Most Common Parasiticides" can be determined.'])]);

  // Art 9 — pet care plans
  if (activePlans.length === 0) add('care-plans', 'Art 9', 'Pet Care Plan Standard Information', '/care-plans', CITATIONS.carePlans, 'na', ['No active pet care plans.']);
  else {
    const det = activePlans.flatMap((c) => carePlanIssues(c).map((x) => `${c.name}: ${x}`));
    add('care-plans', 'Art 9', `Pet Care Plan Standard Information (${activePlans.length} plan${activePlans.length > 1 ? 's' : ''})`, '/care-plans', CITATIONS.carePlans, det.length ? 'fail' : 'pass', det);
  }

  // Publication
  add('published', 'Art 7(3)(a), 8(1), 9(3)', 'Public price list page published', '/website', CITATIONS.priceList, p.isPublished ? 'pass' : 'fail',
    p.isPublished ? [] : ['Publish the hosted page (or publish the same data on your own site).']);

  const applicable = items.filter((i) => i.status !== 'na' && i.status !== 'warn');
  const passed = applicable.filter((i) => i.status === 'pass').length;
  const score = applicable.length ? Math.round((passed / applicable.length) * 100) : 0;
  return { items, passed, applicable: applicable.length, score, ready: items.every((i) => i.status !== 'fail') };
}
