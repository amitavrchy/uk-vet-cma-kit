'use client';
import { useState } from 'react';
import { CITATIONS, MOST_COMMON_MIN_PRODUCTS, MOST_COMMON_UNIT_THRESHOLD, SOURCES, STATEMENTS, vatFromGross, type ParasiticideInfo } from '@cma/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { Card, Check, Msg, NoPractice, Num, Page, Pence, ReadOnlyNote, Text, money } from '@/components/ui';

type Row = ParasiticideInfo & { id: string; isMostCommon: boolean; isPublished: boolean; missing: string[] };
const BLANK: Partial<ParasiticideInfo> = { productName: '', brandName: '', isOwnBrand: false, activeIngredients: [], amount: '', strength: '', pricePence: null, vatPence: null, additionalChargesPence: null, additionalChargesDescription: '', unitsSoldLastFy: null, alwaysShow: false };

function Form({ init, onSave, onCancel, canEdit }: { init: Partial<ParasiticideInfo>; onSave: (d: Partial<ParasiticideInfo>) => Promise<void>; onCancel: () => void; canEdit: boolean }) {
  const [d, setD] = useState<Partial<ParasiticideInfo>>(init);
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof ParasiticideInfo>(k: K, v: ParasiticideInfo[K] | null) => setD((p) => ({ ...p, [k]: v }));
  return (
    <div className="card">
      <div className="grid">
        <Text label="Full authorised product name" value={d.productName} onChange={(v) => set('productName', v)} disabled={!canEdit} />
        <Text label="Brand name" value={d.brandName} onChange={(v) => set('brandName', v)} disabled={!canEdit} />
        <Text label="Active ingredient(s), comma separated" value={d.activeIngredients?.join(', ')} onChange={(v) => set('activeIngredients', v.split(',').map((s) => s.trim()).filter(Boolean))} disabled={!canEdit} />
        <Text label="Amount (volume or number of tablets)" value={d.amount} onChange={(v) => set('amount', v)} disabled={!canEdit} />
        <Text label="Strength and dosage size" value={d.strength} onChange={(v) => set('strength', v)} disabled={!canEdit} />
        <Text label="Species (optional)" value={d.species} onChange={(v) => set('species', v)} disabled={!canEdit} />
        <Pence label="Price inc. VAT" value={d.pricePence} onChange={(v) => setD((p) => ({ ...p, pricePence: v, vatPence: v === null ? null : vatFromGross(v) }))} disabled={!canEdit} />
        <Pence label="VAT amount (auto at 20%; edit if different)" value={d.vatPence} onChange={(v) => set('vatPence', v)} disabled={!canEdit} />
        <Pence label="Additional charge required to buy (e.g. dispensing fee)" value={d.additionalChargesPence} onChange={(v) => set('additionalChargesPence', v)} disabled={!canEdit} />
        <Text label="What the additional charge is" value={d.additionalChargesDescription} onChange={(v) => set('additionalChargesDescription', v)} disabled={!canEdit} />
        <Num label="Units sold last financial year" value={d.unitsSoldLastFy} onChange={(v) => set('unitsSoldLastFy', v)} disabled={!canEdit} hint="Decides whether it is a Most Common Parasiticide. Not published." />
      </div>
      <Check label="Own Brand Medicine" checked={d.isOwnBrand} onChange={(v) => set('isOwnBrand', v)} disabled={!canEdit} />
      <Check label="Always show on the list" checked={d.alwaysShow} onChange={(v) => set('alwaysShow', v)} disabled={!canEdit} />
      <Msg error={err} />
      <div className="row">
        <button disabled={!canEdit} onClick={() => onSave(d).catch((e) => setErr(e instanceof Error ? e.message : 'Failed'))}>Save</button>
        <button className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

export default function ParasiticidesPage() {
  const { practiceId, can } = useAuth();
  const url = `/api/practices/${practiceId}/parasiticides`;
  const { data, error, reload } = useLoad<{ items: Row[] }>(practiceId ? url : null);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const canEdit = can('practice:write');
  if (!practiceId) return <NoPractice />;
  const save = (id: string | 'new') => async (d: Partial<ParasiticideInfo>) => {
    const { id: _i, ...body } = d as Row;
    if (id === 'new') await api(url, { body });
    else await api(`${url}/${id}`, { method: 'PATCH', body });
    setEditing(null);
    await reload();
  };
  async function del(r: Row) {
    if (!window.confirm(`Delete ${r.productName}?`)) return;
    await api(`${url}/${r.id}`, { method: 'DELETE' });
    await reload();
  }
  return (
    <Page title="Parasiticide price list" cite={[CITATIONS.parasiticides, CITATIONS.mostCommon]} actions={canEdit && <button onClick={() => setEditing('new')}>Add product</button>}>
      <ReadOnlyNote show={!canEdit} />
      <Card>
        <p><strong>Required statement (shown prominently on the public list):</strong> {STATEMENTS.parasiticideAdvice}</p>
        <p className="muted">The list also links to the <a href={SOURCES.vmdRegister.url} target="_blank" rel="noopener noreferrer">VMD Register of Online Retailers</a>.</p>
        <p className="muted">"Most Common Parasiticides": every product with at least {MOST_COMMON_UNIT_THRESHOLD} units sold in the previous financial year or, if fewer than {MOST_COMMON_MIN_PRODUCTS} products qualify, the top {MOST_COMMON_MIN_PRODUCTS} by sales. Enter sales volumes and the published list is selected automatically (products marked "Always show" are kept).</p>
        <Msg error={error} />
      </Card>
      {editing === 'new' && <Form init={BLANK} canEdit={canEdit} onSave={save('new')} onCancel={() => setEditing(null)} />}
      <table>
        <thead><tr><th>Product</th><th>Price</th><th>Units sold</th><th>Published</th><th>Missing information</th><th /></tr></thead>
        <tbody>
          {data?.items.map((r) => (
            <tr key={r.id}>
              <td colSpan={editing === r.id ? 6 : 1}>
                {editing === r.id ? <Form init={r} canEdit={canEdit} onSave={save(r.id)} onCancel={() => setEditing(null)} /> : <><strong>{r.productName}</strong><div className="muted">{r.brandName}{r.isOwnBrand ? ' · Own Brand Medicine' : ''} · {r.activeIngredients.join(', ')}</div></>}
              </td>
              {editing !== r.id && <>
                <td>{money(r.pricePence)} <div className="muted">VAT {money(r.vatPence)}</div></td>
                <td>{r.unitsSoldLastFy ?? '—'}{r.isMostCommon ? <div className="muted">most common</div> : null}</td>
                <td>{r.isPublished ? 'Yes' : 'No'}</td>
                <td className="error">{r.missing.join(', ')}</td>
                <td className="row"><button className="secondary" onClick={() => setEditing(r.id)}>Edit</button>{canEdit && <button className="danger" onClick={() => void del(r)}>Delete</button>}</td>
              </>}
            </tr>
          ))}
        </tbody>
      </table>
      {data?.items.length === 0 && <p className="muted">No products yet.</p>}
    </Page>
  );
}
