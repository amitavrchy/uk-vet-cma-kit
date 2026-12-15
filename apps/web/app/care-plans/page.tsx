'use client';
import { useState } from 'react';
import { CITATIONS, SAVINGS_CLAIM_TYPES, SAVINGS_USES, STATEMENTS, formatPence, type CarePlanInfo, type CarePlanItem, type SavingsResult } from '@cma/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { Area, Card, Check, Msg, NoPractice, Num, Page, Pence, ReadOnlyNote, Select, Text } from '@/components/ui';

type Plan = CarePlanInfo & { id: string; missing: string[]; savings: SavingsResult | null };
const BLANK_ITEM: CarePlanItem = { name: '', accessCount: 1, unlimited: false, oneOffInLifetime: false, timeframe: 'Per 12-month plan year', standalonePricePence: null, isParasiticide: false, savingsUse: 'RECURRING', assumedAnnualUses: null };
const BLANK: Partial<CarePlanInfo> = { name: '', items: [], monthlyPricePence: null, annualPricePence: null, contractDurationMonths: 12, autoRenews: false, noticePeriodDays: null, cancellationFeesSummary: '', includesParasiticides: false, includedParasiticides: [], parasiticideAnnualPricePence: null, savingsClaim: 'NONE', isActive: true };

const USE_LABEL: Record<string, string> = { RECURRING: 'Counts every year', ONE_OFF: 'One-off (lifetime) — only in the "including one-off" comparison', RECURRING_NOT_FIRST_YEAR: 'Counts only in the excluding-one-off comparison', EXCLUDED: 'Not counted (needs extra payment / discount)' };

function PlanForm({ init, canEdit, onSave, onCancel }: { init: Partial<CarePlanInfo>; canEdit: boolean; onSave: (d: Partial<CarePlanInfo>) => Promise<void>; onCancel: () => void }) {
  const [d, setD] = useState<Partial<CarePlanInfo>>({ ...BLANK, ...init });
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof CarePlanInfo>(k: K, v: CarePlanInfo[K] | null) => setD((p) => ({ ...p, [k]: v }));
  const items = d.items ?? [];
  const setItem = (i: number, patch: Partial<CarePlanItem>) => set('items', items.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  return (
    <div className="card">
      <div className="grid">
        <Text label="Plan name" value={d.name} onChange={(v) => set('name', v)} disabled={!canEdit} />
        <Text label="Species (optional)" value={d.species} onChange={(v) => set('species', v)} disabled={!canEdit} />
        <Pence label="Total price per month" value={d.monthlyPricePence} onChange={(v) => set('monthlyPricePence', v)} disabled={!canEdit} />
        <Pence label="Total price per year (blank = 12 × monthly)" value={d.annualPricePence} onChange={(v) => set('annualPricePence', v)} disabled={!canEdit} />
        <Num label="Contract duration (months)" value={d.contractDurationMonths} onChange={(v) => set('contractDurationMonths', v)} disabled={!canEdit} />
        <Num label="Notice period (days)" value={d.noticePeriodDays} onChange={(v) => set('noticePeriodDays', v)} disabled={!canEdit} />
        <Text label="Terms link (optional)" value={d.termsUrl} onChange={(v) => set('termsUrl', v)} disabled={!canEdit} />
      </div>
      <Area label="Description (optional)" value={d.description} onChange={(v) => set('description', v)} disabled={!canEdit} />
      <Area label="Cancellation fees (write 'None' if there are none)" value={d.cancellationFeesSummary} onChange={(v) => set('cancellationFeesSummary', v)} disabled={!canEdit} />
      <Check label="Renews automatically" checked={d.autoRenews} onChange={(v) => set('autoRenews', v)} disabled={!canEdit} />
      <Check label="Plan is active (published)" checked={d.isActive} onChange={(v) => set('isActive', v)} disabled={!canEdit} />

      <h3>Included products and services</h3>
      <table>
        <thead><tr><th>Item</th><th>Times at no extra charge</th><th>Time frame</th><th>Standalone price</th><th>Savings treatment</th><th /></tr></thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i}>
              <td><input value={it.name} disabled={!canEdit} onChange={(e) => setItem(i, { name: e.target.value })} />
                <div><Check label="Used once in a pet's lifetime" checked={it.oneOffInLifetime} disabled={!canEdit} onChange={(v) => setItem(i, { oneOffInLifetime: v, savingsUse: v ? 'ONE_OFF' : it.savingsUse === 'ONE_OFF' ? 'RECURRING' : it.savingsUse })} />
                  <Check label="Parasiticide" checked={it.isParasiticide} disabled={!canEdit} onChange={(v) => setItem(i, { isParasiticide: v })} /></div></td>
              <td><input type="number" min={0} style={{ width: 70 }} value={it.accessCount ?? ''} disabled={!canEdit || it.unlimited} onChange={(e) => setItem(i, { accessCount: e.target.value === '' ? null : Number(e.target.value) })} />
                <Check label="Unlimited" checked={it.unlimited} disabled={!canEdit} onChange={(v) => setItem(i, { unlimited: v })} /></td>
              <td><input value={it.timeframe} disabled={!canEdit} onChange={(e) => setItem(i, { timeframe: e.target.value })} /></td>
              <td>{it.isParasiticide ? <span className="muted">uses the 12-month parasiticide price below</span> : <Pence compact value={it.standalonePricePence} disabled={!canEdit} onChange={(v) => setItem(i, { standalonePricePence: v })} />}</td>
              <td><select value={it.savingsUse} disabled={!canEdit} onChange={(e) => setItem(i, { savingsUse: e.target.value as CarePlanItem['savingsUse'] })}>{SAVINGS_USES.map((u) => <option key={u} value={u}>{USE_LABEL[u]}</option>)}</select></td>
              <td><button className="danger" disabled={!canEdit} onClick={() => set('items', items.filter((_, n) => n !== i))}>×</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className="secondary" disabled={!canEdit} onClick={() => set('items', [...items, { ...BLANK_ITEM }])}>Add item</button>

      <h3>Parasiticides in the plan</h3>
      <Check label="This plan includes parasiticides" checked={d.includesParasiticides} onChange={(v) => set('includesParasiticides', v)} disabled={!canEdit} />
      {d.includesParasiticides && (
        <>
          <Text label="Which parasiticides are included (comma separated)" value={d.includedParasiticides?.join(', ')} onChange={(v) => set('includedParasiticides', v.split(',').map((s) => s.trim()).filter(Boolean))} disabled={!canEdit} />
          <div className="grid">
            <Pence label="Indicative standalone 12-month parasiticide price (incl. dispensing fees)" value={d.parasiticideAnnualPricePence} onChange={(v) => set('parasiticideAnnualPricePence', v)} disabled={!canEdit} />
            <Text label="Describe the single typical example (do not name a product)" value={d.parasiticideExampleDescription} onChange={(v) => set('parasiticideExampleDescription', v)} disabled={!canEdit} />
          </div>
          <p className="muted">The public page links to your parasiticide price list and shows: {STATEMENTS.carePlanParasiticideAdvice}</p>
        </>
      )}
      <h3>Savings claim</h3>
      <Select label="Claim" value={d.savingsClaim ?? 'NONE'} disabled={!canEdit} onChange={(v) => set('savingsClaim', v)} options={SAVINGS_CLAIM_TYPES.map((c) => [c, { NONE: 'No savings claim', GENERAL: 'General claim ("save money")', QUANTIFIED: 'Quantified claim ("save £X")' }[c]] as const)} />
      <p className="muted">Any savings claim must be shown with the comparison that excludes services needed only once in a pet's lifetime, with equal prominence (Art 9(7); Annex 2). The public page does this automatically.</p>
      <Msg error={err} />
      <div className="row">
        <button disabled={!canEdit} onClick={() => onSave(d).catch((e) => setErr(e instanceof Error ? e.message : 'Failed'))}>Save plan</button>
        <button className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

export default function CarePlansPage() {
  const { practiceId, can } = useAuth();
  const url = `/api/practices/${practiceId}/care-plans`;
  const { data, error, reload } = useLoad<{ items: Plan[] }>(practiceId ? url : null);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const canEdit = can('practice:write');
  if (!practiceId) return <NoPractice />;
  const save = (id: string | 'new') => async (d: Partial<CarePlanInfo>) => {
    const { id: _i, ...rest } = d as Plan;
    const { missing: _m, savings: _s, ...body } = rest as Partial<Plan>;
    if (id === 'new') await api(url, { body });
    else await api(`${url}/${id}`, { method: 'PATCH', body });
    setEditing(null);
    await reload();
  };
  async function del(p: Plan) {
    if (!window.confirm(`Delete plan "${p.name}"?`)) return;
    await api(`${url}/${p.id}`, { method: 'DELETE' });
    await reload();
  }
  return (
    <Page title="Pet care plans" cite={[CITATIONS.carePlans, CITATIONS.savings]} actions={canEdit && <button onClick={() => setEditing('new')}>Add plan</button>}>
      <ReadOnlyNote show={!canEdit} />
      <Msg error={error} />
      {editing === 'new' && <PlanForm init={BLANK} canEdit={canEdit} onSave={save('new')} onCancel={() => setEditing(null)} />}
      {data?.items.map((p) => (
        editing === p.id ? <PlanForm key={p.id} init={p} canEdit={canEdit} onSave={save(p.id)} onCancel={() => setEditing(null)} /> : (
          <Card key={p.id} title={<>{p.name} {p.isActive === false && <span className="badge na">inactive</span>}</>} tone={p.missing.length ? 'warn' : 'ok'}>
            <p>{formatPence(p.monthlyPricePence)} / month · {formatPence(p.annualPricePence ?? (p.monthlyPricePence ? p.monthlyPricePence * 12 : null))} / year · {p.items.length} item(s)</p>
            {p.savings && <p>Savings excluding one-off services: <strong>{formatPence(p.savings.excludingOneOff.savingPence)}</strong>{p.savings.includingOneOff ? ` · including one-offs: ${formatPence(p.savings.includingOneOff.savingPence)}` : ''}</p>}
            {p.missing.length > 0 && <><strong className="error">Missing required information:</strong><ul>{p.missing.map((m, i) => <li key={i} className="error">{m}</li>)}</ul></>}
            <div className="row"><button className="secondary" onClick={() => setEditing(p.id)}>Edit</button>{canEdit && <button className="danger" onClick={() => void del(p)}>Delete</button>}</div>
          </Card>
        )
      ))}
      {data?.items.length === 0 && editing !== 'new' && <p className="muted">No pet care plans. If you offer none, you do not need to publish plan information.</p>}
    </Page>
  );
}
