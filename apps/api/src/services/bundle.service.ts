import type { Practice } from '@prisma/client';
import type { PracticeBundle, PublicUrls } from '@cma/shared';
import { config } from '../lib/config';
import { getPrisma } from '../lib/prisma';
import { HttpError } from '../lib/http';
import { toBundle } from './mappers';

/** Load every disclosure for a practice (by id or slug). Tenant checks are the caller's job. */
export async function loadBundle(where: { id: string } | { slug: string }): Promise<{ practice: Practice; bundle: PracticeBundle }> {
  const prisma = getPrisma();
  const practice = await prisma.practice.findUnique({ where });
  if (!practice) throw new HttpError(404, 'Practice not found');
  const [org, prices, parasiticides, carePlans, practiceCount] = await Promise.all([
    prisma.organisation.findUniqueOrThrow({ where: { id: practice.organisationId } }),
    prisma.priceItem.findMany({ where: { practiceId: practice.id }, orderBy: { sortOrder: 'asc' } }),
    prisma.parasiticide.findMany({ where: { practiceId: practice.id }, orderBy: { productName: 'asc' } }),
    prisma.carePlan.findMany({ where: { practiceId: practice.id }, orderBy: { name: 'asc' } }),
    prisma.practice.count({ where: { organisationId: practice.organisationId } }),
  ]);
  return { practice, bundle: toBundle(practice, org, prices, parasiticides, carePlans, practiceCount) };
}

export const publicBase = (slug: string) => `${config.publicBaseUrl}/public/${encodeURIComponent(slug)}`;

/** URLs of the hosted public pages. */
export function hostedUrls(slug: string): PublicUrls & { widgetScript: string; json: string } {
  const base = publicBase(slug);
  return {
    practiceInformation: `${base}/practice-information`,
    priceList: `${base}/prices`,
    parasiticidePriceList: `${base}/parasiticides`,
    petCarePlans: `${base}/care-plans`,
    widgetScript: `${base}/widget.js`,
    json: `${base}/prices.json`,
  };
}

/** Where each disclosure is published: the practice's own page if it set one, else our hosted page. */
export function publishedUrls(p: { slug: string; priceListPageUrl?: string | null; parasiticidePageUrl?: string | null; carePlanPageUrl?: string | null; practiceInfoPageUrl?: string | null }): PublicUrls {
  const h = hostedUrls(p.slug);
  return {
    practiceInformation: p.practiceInfoPageUrl || h.practiceInformation,
    priceList: p.priceListPageUrl || h.priceList,
    parasiticidePriceList: p.parasiticidePageUrl || h.parasiticidePriceList,
    petCarePlans: p.carePlanPageUrl || h.petCarePlans,
  };
}
