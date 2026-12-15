'use client';
import { useState } from 'react';
import { formatPence, parsePriceToPence } from '@cma/shared';
import { api } from '@/lib/api';
import { usePracticeData } from '@/lib/usePracticeData';
import { NoPractice } from '../NoPractice';

interface Plan { id: string; name: string; monthlyPricePence: number; inclusions: string[] }

export default function CarePlansPage() {
  const { practiceId, data, error, reload } = usePracticeData<Plan[]>('/care-plans');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [inclusions, setInclusions] = useState('');

  if (!practiceId) return <NoPractice />;

  async function add() {
    await api(`/api/practices/${practiceId}/care-plans`, {
      method: 'POST',
      body: JSON.stringify({ name, monthlyPricePence: parsePriceToPence(price), inclusions: inclusions.split(',').map((s) => s.trim()).filter(Boolean) }),
    });
    setName(''); setPrice(''); setInclusions('');
    await reload();
  }

  return (
    <>
      <h1>Pet care plans</h1>
      {error && <p className="error">{error}</p>}
      <ul>{(data ?? []).map((p) => <li key={p.id}><strong>{p.name}</strong> — {formatPence(p.monthlyPricePence)}/month: {p.inclusions.join(', ')}</li>)}</ul>
      <div className="card">
        <input placeholder="Plan name" value={name} onChange={(e) => setName(e.target.value)} />{' '}
        <input placeholder="£/month" value={price} onChange={(e) => setPrice(e.target.value)} />{' '}
        <input placeholder="Inclusions, comma separated" value={inclusions} onChange={(e) => setInclusions(e.target.value)} />{' '}
        <button onClick={() => void add()}>Add plan</button>
      </div>
    </>
  );
}
