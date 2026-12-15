'use client';
import { useEffect, useState } from 'react';
import { CITATIONS, SOURCES, type OohProviderInfo, type PssAccreditation, type StaffQualification } from '@cma/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { Area, Card, Check, Msg, NoPractice, Page, ReadOnlyNote, Select, Text } from '@/components/ui';

interface P {
  name: string; slug: string; websiteUrl: string | null; phone: string | null; email: string | null; addressLine1: string; addressLine2: string | null; town: string; county: string | null; postcode: string;
  openingHours: string | null; rcvsPracticeId: string | null; speciesTreated: string[]; isMobile: boolean; mobilePriceFactors: string | null; staffQualifications: StaffQualification[]; pssAccreditations: PssAccreditation[];
  oohArrangement: 'IN_HOUSE' | 'OUTSOURCED' | 'NONE'; oohProvider: OohProviderInfo | null; priceListPageUrl: string | null; parasiticidePageUrl: string | null; carePlanPageUrl: string | null; practiceInfoPageUrl: string | null;
  isPublished: boolean; homepageLinkConfirmed: boolean;
}
const EMPTY_OOH: OohProviderInfo = { tradingName: '', phone: '', website: '', address: '', openingTimes: '', servicesDescription: '', priceListUrl: '' };

export default function PracticePage() {
  const { practiceId, can, reload } = useAuth();
  const { data, error } = useLoad<{ practice: P }>(practiceId ? `/api/practices/${practiceId}` : null);
  const [f, setF] = useState<P | null>(null);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  useEffect(() => setF(data?.practice ?? null), [data]);
  if (!practiceId) return <NoPractice />;
  if (!f) return <Page title="Practice information"><Msg error={error} /></Page>;
  const canEdit = can('practice:write');
  const set = <K extends keyof P>(k: K, v: P[K]) => setF({ ...f, [k]: v });
  const ooh = f.oohProvider ?? EMPTY_OOH;

  async function save() {
    setMsg({});
    try {
      const body = { ...f, speciesTreated: f!.speciesTreated, oohProvider: f!.oohArrangement === 'OUTSOURCED' ? f!.oohProvider ?? EMPTY_OOH : null };
      const { practice } = await api<{ practice: P }>(`/api/practices/${practiceId}`, { method: 'PUT', body });
      setF(practice);
      setMsg({ ok: 'Saved' });
      await reload();
    } catch (e) {
      setMsg({ error: e instanceof Error ? `${e.message}` : 'Failed' });
    }
  }
  return (
    <Page title="Practice information" cite={[CITATIONS.practiceInfo, CITATIONS.rcvs]}>
      <ReadOnlyNote show={!canEdit} />
      <Card title="Basic information">
        <div className="grid">
          <Text label="Trading name" value={f.name} onChange={(v) => set('name', v)} disabled={!canEdit} />
          <Text label="Public page slug" value={f.slug} onChange={(v) => set('slug', v)} disabled={!canEdit} hint="Used in the hosted page URL" />
          <Text label="Website URL" value={f.websiteUrl} onChange={(v) => set('websiteUrl', v)} disabled={!canEdit} />
          <Text label="Telephone" value={f.phone} onChange={(v) => set('phone', v)} disabled={!canEdit} />
          <Text label="Email" value={f.email} onChange={(v) => set('email', v)} disabled={!canEdit} />
          <Text label="Address line 1" value={f.addressLine1} onChange={(v) => set('addressLine1', v)} disabled={!canEdit} />
          <Text label="Address line 2" value={f.addressLine2} onChange={(v) => set('addressLine2', v)} disabled={!canEdit} />
          <Text label="Town" value={f.town} onChange={(v) => set('town', v)} disabled={!canEdit} />
          <Text label="County" value={f.county} onChange={(v) => set('county', v)} disabled={!canEdit} />
          <Text label="Postcode" value={f.postcode} onChange={(v) => set('postcode', v)} disabled={!canEdit} />
          <Text label="RCVS practice ID (optional)" value={f.rcvsPracticeId} onChange={(v) => set('rcvsPracticeId', v)} disabled={!canEdit} />
          <Text label="Types of pets treated (comma separated)" value={f.speciesTreated.join(', ')} onChange={(v) => set('speciesTreated', v.split(',').map((s) => s.trim()).filter(Boolean))} disabled={!canEdit} />
        </div>
        <Area label="Opening hours" value={f.openingHours} onChange={(v) => set('openingHours', v)} disabled={!canEdit} />
        <Check label="Mobile practice" checked={f.isMobile} onChange={(v) => set('isMobile', v)} disabled={!canEdit} />
        {f.isMobile && <Area label="Factors linked to mobile provision that may increase prices (Art 7(2)(m))" value={f.mobilePriceFactors} onChange={(v) => set('mobilePriceFactors', v)} disabled={!canEdit} />}
      </Card>

      <Card title="Veterinary team qualifications">
        <p className="muted">Professional veterinary qualifications of long-term veterinary staff. Names are optional.</p>
        {f.staffQualifications.map((s, i) => (
          <div className="row" key={i}>
            <input placeholder="Role" value={s.role} disabled={!canEdit} onChange={(e) => set('staffQualifications', f.staffQualifications.map((x, n) => (n === i ? { ...x, role: e.target.value } : x)))} />
            <input placeholder="Name (optional)" value={s.name ?? ''} disabled={!canEdit} onChange={(e) => set('staffQualifications', f.staffQualifications.map((x, n) => (n === i ? { ...x, name: e.target.value } : x)))} />
            <input placeholder="Qualifications" value={s.qualifications} disabled={!canEdit} onChange={(e) => set('staffQualifications', f.staffQualifications.map((x, n) => (n === i ? { ...x, qualifications: e.target.value } : x)))} />
            <button className="danger" disabled={!canEdit} onClick={() => set('staffQualifications', f.staffQualifications.filter((_, n) => n !== i))}>Remove</button>
          </div>
        ))}
        <button className="secondary" disabled={!canEdit} onClick={() => set('staffQualifications', [...f.staffQualifications, { role: 'Veterinary Surgeon', name: '', qualifications: '' }])}>Add person</button>
      </Card>

      <Card title="RCVS Practice Standards Scheme (PSS)">
        <p className="muted">Accreditations and awards. The public page links to <a href={SOURCES.rcvsPss.url} target="_blank" rel="noopener noreferrer">RCVS PSS information</a>.</p>
        {f.pssAccreditations.map((s, i) => (
          <div className="row" key={i}>
            <input placeholder="Title" value={s.title} disabled={!canEdit} onChange={(e) => set('pssAccreditations', f.pssAccreditations.map((x, n) => (n === i ? { ...x, title: e.target.value } : x)))} />
            <select value={s.kind} disabled={!canEdit} onChange={(e) => set('pssAccreditations', f.pssAccreditations.map((x, n) => (n === i ? { ...x, kind: e.target.value as 'AWARD' | 'ACCREDITATION' } : x)))}><option value="ACCREDITATION">Accreditation</option><option value="AWARD">Award</option></select>
            <button className="danger" disabled={!canEdit} onClick={() => set('pssAccreditations', f.pssAccreditations.filter((_, n) => n !== i))}>Remove</button>
          </div>
        ))}
        <button className="secondary" disabled={!canEdit} onClick={() => set('pssAccreditations', [...f.pssAccreditations, { title: '', kind: 'ACCREDITATION', detail: null }])}>Add accreditation or award</button>
      </Card>

      <Card title="Out-of-hours care">
        <Select label="Arrangement" value={f.oohArrangement} disabled={!canEdit} onChange={(v) => set('oohArrangement', v)} options={[['IN_HOUSE', 'We provide our own out-of-hours care'], ['OUTSOURCED', 'Outsourced to another provider'], ['NONE', 'No out-of-hours service']]} />
        {f.oohArrangement === 'OUTSOURCED' && (
          <div className="grid">
            <Text label="Provider trading name" value={ooh.tradingName} onChange={(v) => set('oohProvider', { ...ooh, tradingName: v })} disabled={!canEdit} />
            <Text label="Telephone" value={ooh.phone} onChange={(v) => set('oohProvider', { ...ooh, phone: v })} disabled={!canEdit} />
            <Text label="Website" value={ooh.website} onChange={(v) => set('oohProvider', { ...ooh, website: v })} disabled={!canEdit} />
            <Text label="Address" value={ooh.address} onChange={(v) => set('oohProvider', { ...ooh, address: v })} disabled={!canEdit} />
            <Text label="Opening times" value={ooh.openingTimes} onChange={(v) => set('oohProvider', { ...ooh, openingTimes: v })} disabled={!canEdit} />
            <Text label="Services provided" value={ooh.servicesDescription} onChange={(v) => set('oohProvider', { ...ooh, servicesDescription: v })} disabled={!canEdit} />
            <Text label="Link to their price list" value={ooh.priceListUrl} onChange={(v) => set('oohProvider', { ...ooh, priceListUrl: v })} disabled={!canEdit} />
          </div>
        )}
      </Card>

      <Card title="Publishing">
        <p className="muted">If you publish these disclosures on your own website, enter the page URLs (they are used in the RCVS export). Otherwise the hosted pages are used.</p>
        <div className="grid">
          <Text label="Price list page URL" value={f.priceListPageUrl} onChange={(v) => set('priceListPageUrl', v)} disabled={!canEdit} />
          <Text label="Parasiticide price list URL" value={f.parasiticidePageUrl} onChange={(v) => set('parasiticidePageUrl', v)} disabled={!canEdit} />
          <Text label="Pet care plans URL" value={f.carePlanPageUrl} onChange={(v) => set('carePlanPageUrl', v)} disabled={!canEdit} />
          <Text label="Practice information URL" value={f.practiceInfoPageUrl} onChange={(v) => set('practiceInfoPageUrl', v)} disabled={!canEdit} />
        </div>
        <Check label="Publish the hosted public pages and widget" checked={f.isPublished} onChange={(v) => set('isPublished', v)} disabled={!canEdit} />
        <Check label="I have added the Prices link, ownership banner and metadata to my website homepage" checked={f.homepageLinkConfirmed} onChange={(v) => set('homepageLinkConfirmed', v)} disabled={!canEdit} />
      </Card>
      <Msg error={msg.error} ok={msg.ok} />
      <button onClick={() => void save()} disabled={!canEdit}>Save practice information</button>
    </Page>
  );
}
