'use client';
import { Fragment, useState } from 'react';
import {
  CITATIONS, PRICE_BANDS, SCHEDULE_CATEGORIES, SCHEDULE_SERVICES, STATEMENTS, SURGICAL_COMPONENTS, formatEntryPrice, getScheduleService, type EntryIssue, type PriceListEntry,
} from '@cma/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { Card, Check, Msg, NoPractice, Num, Page, Pence, ReadOnlyNote, Select, Text } from '@/components/ui';

type Item = PriceListEntry & { id: string };
interface Resp { items: Item[]; issues: EntryIssue[]; stats: { total: number; offered: number; referred: number; notOffered: number; errorCount: number } }

function Editor({ item, base, issues, canEdit, onSaved, onDeleted, url }: { item: Item; base: boolean; issues: EntryIssue[]; canEdit: boolean; onSaved: () => void; onDeleted: () => void; url: string }) {
  const svc = getScheduleService(item.code)!;
  const [d, setD] = useState<Item>(item);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const set = <K extends keyof Item>(k: K, v: Item[K]) => setD((p) => ({ ...p, [k]: v }));
  const offered = d.status === 'OFFERED';
  const by = d.pricingMode === 'BY_SPECIES_WEIGHT';
  const req = svc.requiredInfo;

  async function save() {
    setMsg({});
    try {
      const { id: _id, code: _c, sortOrder: _s, ...body } = d;
      await api(`${url}/${item.id}`, { method: 'PATCH', body: { ...body, variant: base ? undefined : d.variant } });
      setMsg({ ok: 'Saved' });
      onSaved();
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : 'Failed' });
    }
  }
  async function del() {
    if (!window.confirm(`Delete variant "${item.variant}"?`)) return;
    try {
      await api(`${url}/${item.id}`, { method: 'DELETE' });
      onDeleted();
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : 'Failed' });
    }
  }
  return (
    <div className="card" style={{ margin: '.4rem 0' }}>
      {svc.definition && <p className="muted">Schedule guidance: {svc.definition}</p>}
      <div className="grid">
        {!base && <Text label="Variant label (Art 7(2)(b))" value={d.variant} onChange={(v) => set('variant', v)} disabled={!canEdit} />}
        <Select label="Status" value={d.status} disabled={!canEdit} onChange={(v) => set('status', v)} options={[['OFFERED', 'Offered'], ['NOT_OFFERED', 'Not offered'], ['REFERRED', 'Not offered — referred to a third party']]} />
        {offered && <Select label="Pricing" value={d.pricingMode} disabled={!canEdit} onChange={(v) => set('pricingMode', v)} options={[['SINGLE', 'One price'], ['BY_SPECIES_WEIGHT', 'By species / weight (Art 7(2)(c))']]} />}
      </div>
      {offered && !by && (
        <div className="row"><Pence label="Price (inc. VAT)" value={d.pricePence} onChange={(v) => set('pricePence', v)} disabled={!canEdit} /><Pence label="Out-of-hours price (if different)" value={d.oohPricePence} onChange={(v) => set('oohPricePence', v)} disabled={!canEdit} /></div>
      )}
      {offered && by && (
        <table>
          <thead><tr><th>Category</th><th>Price (inc. VAT)</th><th>Out-of-hours (if different)</th></tr></thead>
          <tbody>
            {PRICE_BANDS.map((b) => (
              <tr key={b.key}>
                <td>{b.label}</td>
                <td><Pence compact value={d.bandPrices[b.key]} disabled={!canEdit} onChange={(v) => set('bandPrices', { ...d.bandPrices, ...(v === null ? (({ [b.key]: _x, ...rest }) => rest)(d.bandPrices) : { [b.key]: v }) })} /></td>
                <td><Pence compact value={d.oohBandPrices[b.key]} disabled={!canEdit} onChange={(v) => set('oohBandPrices', { ...d.oohBandPrices, ...(v === null ? (({ [b.key]: _x, ...rest }) => rest)(d.oohBandPrices) : { [b.key]: v }) })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {offered && (
        <div className="grid">
          {req.includes('DURATION_MINUTES') && <Num label="Standard appointment duration (minutes)" value={d.durationMinutes} onChange={(v) => set('durationMinutes', v)} disabled={!canEdit} />}
          {req.includes('ADDITIONAL_ANIMAL_CHARGE') && <Pence label="Charge per additional animal on the certificate" value={d.additionalAnimalPricePence} onChange={(v) => set('additionalAnimalPricePence', v)} disabled={!canEdit} />}
          {req.includes('PLAN_INFO_LINK') && <Text label="Link to pet care plan information" value={d.infoUrl} onChange={(v) => set('infoUrl', v)} disabled={!canEdit} />}
          {req.includes('THIRD_PARTY_PROVIDER') && <Text label="Third-party provider name (if provided by a third party)" value={d.thirdPartyName} onChange={(v) => set('thirdPartyName', v)} disabled={!canEdit} />}
          {req.includes('THIRD_PARTY_PROVIDER') && <Text label="Third-party provider link" value={d.thirdPartyUrl} onChange={(v) => set('thirdPartyUrl', v)} disabled={!canEdit} />}
        </div>
      )}
      {d.status === 'REFERRED' && (
        <div className="grid">
          <Text label="Third party you refer owners to" value={d.thirdPartyName} onChange={(v) => set('thirdPartyName', v)} disabled={!canEdit} />
          <Text label="Their website link" value={d.thirdPartyUrl} onChange={(v) => set('thirdPartyUrl', v)} disabled={!canEdit} />
        </div>
      )}
      {offered && req.includes('COMPONENT_CHECKBOXES') && (
        <fieldset>
          <legend>Included in the price shown (Art 7(2)(e)) — tick or leave unticked for every component</legend>
          {SURGICAL_COMPONENTS.map((c) => (
            <Check key={c.key} label={c.label} checked={d.components[c.key]} disabled={!canEdit} onChange={(v) => set('components', { ...d.components, [c.key]: v })} />
          ))}
          <p className="muted">Unset components are treated as "not set" and flagged by the checklist; an unticked box means not included.</p>
        </fieldset>
      )}
      {!base && offered && <Check label="This is the standard option (Art 7(2)(b))" checked={d.isStandardOption} onChange={(v) => set('isStandardOption', v)} disabled={!canEdit} />}
      {issues.map((i, n) => <p key={n} className={i.severity === 'error' ? 'error' : 'muted'}>{i.severity === 'error' ? '⚠ ' : 'ℹ '}{i.message} <span className="muted">({i.ref})</span></p>)}
      <Msg error={msg.error} ok={msg.ok} />
      <div className="row">
        <button onClick={() => void save()} disabled={!canEdit}>Save</button>
        {!base && <button className="danger" onClick={() => void del()} disabled={!canEdit}>Delete variant</button>}
      </div>
    </div>
  );
}

export default function PricesPage() {
  const { practiceId, can } = useAuth();
  const url = `/api/practices/${practiceId}/prices`;
  const { data, error, reload } = useLoad<Resp>(practiceId ? url : null);
  const [open, setOpen] = useState<string | null>(null);
  const [variantFor, setVariantFor] = useState<string | null>(null);
  const [variantName, setVariantName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const canEdit = can('practice:write');
  if (!practiceId) return <NoPractice />;

  async function addVariant(code: string) {
    setErr(null);
    try {
      await api(url, { body: { code, variant: variantName, status: 'OFFERED' } });
      setVariantFor(null);
      setVariantName('');
      await reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    }
  }
  const issuesFor = (i: Item) => (data?.issues ?? []).filter((x) => x.code === i.code && (x.variant === i.variant || (x.variant === '' && i.variant === '')));

  return (
    <Page title="Price list — the 36 Schedule 1 items" cite={[CITATIONS.priceList, CITATIONS.scheduleNames]}>
      <ReadOnlyNote show={!canEdit} />
      <Card>
        <p>Service names are fixed to the exact Schedule 1 wording (Art 7(2)(a)). Prices include VAT. Items marked <strong>*</strong> need the Art 7(2)(e) component checkboxes; items marked <strong>**</strong> need the third-party provider name and link where applicable.</p>
        <p className="muted">{STATEMENTS.typicalCase}</p>
        {data && <p><strong>{data.stats.offered}</strong> offered · <strong>{data.stats.referred}</strong> referred · <strong>{data.stats.notOffered}</strong> not offered · <span className={data.stats.errorCount ? 'error' : 'ok'}>{data.stats.errorCount} open issue(s)</span></p>}
        <Msg error={error ?? err} />
      </Card>
      {SCHEDULE_CATEGORIES.map((cat) => (
        <Fragment key={cat.key}>
          <h2>{cat.number}. {cat.name}{cat.note ? <span className="muted"> ({cat.note})</span> : null}</h2>
          <table>
            <thead><tr><th>Service</th><th>Status / price</th><th /></tr></thead>
            <tbody>
              {SCHEDULE_SERVICES.filter((s) => s.category === cat.key).map((svc) => {
                const items = (data?.items ?? []).filter((i) => i.code === svc.code);
                return items.map((it) => {
                  const iss = issuesFor(it);
                  const isOpen = open === it.id;
                  return (
                    <Fragment key={it.id}>
                      <tr className={`price-row ${isOpen ? 'open' : ''}`}>
                        <td>{svc.name}{svc.marker}{it.variant ? <> — <em>{it.variant}</em></> : null}{iss.some((x) => x.severity === 'error') && <span className="badge fail" style={{ marginLeft: 6 }}>{iss.filter((x) => x.severity === 'error').length} issue(s)</span>}</td>
                        <td>{formatEntryPrice(it)}</td>
                        <td className="row">
                          <button className="secondary" onClick={() => setOpen(isOpen ? null : it.id)}>{isOpen ? 'Close' : 'Edit'}</button>
                          {it.variant === '' && canEdit && <button className="secondary" onClick={() => { setVariantFor(variantFor === svc.code ? null : svc.code); setVariantName(''); }}>+ Variant</button>}
                        </td>
                      </tr>
                      {variantFor === svc.code && it.variant === '' && (
                        <tr><td colSpan={3}>
                          <div className="row"><input placeholder={`Variant of "${svc.name}"`} value={variantName} onChange={(e) => setVariantName(e.target.value)} /><button disabled={!variantName.trim()} onClick={() => void addVariant(svc.code)}>Add variant</button></div>
                          <p className="muted">Variants display as separate lines; mark exactly one offered option as the standard (Art 7(2)(b)).</p>
                        </td></tr>
                      )}
                      {isOpen && <tr><td colSpan={3}><Editor key={`${it.id}-${it.status}-${JSON.stringify(it)}`} item={it} base={it.variant === ''} issues={iss} canEdit={canEdit} url={url} onSaved={() => void reload()} onDeleted={() => { setOpen(null); void reload(); }} /></td></tr>}
                    </Fragment>
                  );
                });
              })}
            </tbody>
          </table>
        </Fragment>
      ))}
    </Page>
  );
}
