'use client';
import { useState } from 'react';
import { formatPence, parsePriceToPence, STANDARD_SERVICES } from '@cma/shared';
import { api } from '@/lib/api';
import { usePracticeData } from '@/lib/usePracticeData';
import { NoPractice } from './NoPractice';

interface Item { id: string; code: string; name: string; qualifier: string | null; priceType: string; pricePence: number | null }

/** Inline price editor. Every save goes through the audited PUT endpoint. */
export function PriceTable({ category }: { category: 'STANDARD' | 'PARASITICIDE' }) {
  const { practiceId, data, error, reload } = usePracticeData<Item[]>(`/prices?category=${category}`);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);

  if (!practiceId) {
    return (
      <>
        <NoPractice />
        {category === 'STANDARD' && (
          <>
            <h2>Template preview ({STANDARD_SERVICES.length} services)</h2>
            <ul>{STANDARD_SERVICES.map((s) => <li key={s.code}>{s.group}: {s.name}{s.qualifier ? ` (${s.qualifier})` : ''}</li>)}</ul>
          </>
        )}
      </>
    );
  }

  async function save(item: Item) {
    const raw = drafts[item.id];
    const pricePence = parsePriceToPence(raw);
    if (raw && pricePence === null) return setMsg(`Invalid price "${raw}"`);
    await api(`/api/practices/${practiceId}/prices/${item.id}`, { method: 'PUT', body: JSON.stringify({ pricePence }) });
    setMsg(`Saved ${item.name}`);
    await reload();
  }

  return (
    <>
      {error && <p className="error">{error}</p>}
      {msg && <p>{msg}</p>}
      <table>
        <thead><tr><th>Service</th><th>Type</th><th>Current</th><th>New price (£)</th><th /></tr></thead>
        <tbody>
          {(data ?? []).map((i) => (
            <tr key={i.id}>
              <td>{i.name}{i.qualifier ? ` (${i.qualifier})` : ''}</td>
              <td>{i.priceType}</td>
              <td>{formatPence(i.pricePence)}</td>
              <td><input value={drafts[i.id] ?? ''} placeholder="e.g. 48.00" onChange={(e) => setDrafts({ ...drafts, [i.id]: e.target.value })} /></td>
              <td><button onClick={() => void save(i)}>Save</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* TODO: add/remove custom items, price type + range editing, bulk save, "unsaved changes" guard */}
    </>
  );
}
