'use client';
import { useEffect, useState } from 'react';
import { daysUntil, smallBusinessComplianceDate } from '@cma/shared';
import { api, getPracticeId, setPracticeId } from '@/lib/api';

interface Practice { id: string; name: string; slug: string }

export default function Dashboard() {
  const deadline = smallBusinessComplianceDate();
  const [practices, setPractices] = useState<Practice[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelected(getPracticeId());
    api<Practice[]>('/api/practices').then(setPractices).catch((e) => setError((e as Error).message));
  }, []);

  return (
    <>
      <h1>Dashboard</h1>
      <div className="card">
        <strong>{daysUntil(deadline)} days</strong> until the CMA small-business compliance date ({deadline}):
        ownership info, practice info, price list, parasiticide price list and pet-care-plan info.
      </div>
      <h2>Practices</h2>
      {error && <p className="error">API unavailable: {error}</p>}
      <ul>
        {practices.map((p) => (
          <li key={p.id}>
            {p.name} ({p.slug}){' '}
            {selected === p.id ? <em>selected</em> : (
              <button onClick={() => { setPracticeId(p.id); setSelected(p.id); }}>Select</button>
            )}
          </li>
        ))}
      </ul>
      {/* TODO: compliance checklist (all 36 priced? ownership complete? widget linked from homepage?) */}
    </>
  );
}
