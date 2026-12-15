'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { usePracticeData } from '@/lib/usePracticeData';
import { NoPractice } from '../NoPractice';

interface Business { id: string; legalName: string; companyNumber: string | null; isPartOfGroup: boolean; groupName: string | null; ultimateOwner: string | null }
interface Practice { id: string; name: string; business: Business }

export default function OwnershipPage() {
  const { practiceId, data, error, reload } = usePracticeData<Practice>('');
  const [form, setForm] = useState<Partial<Business>>({});
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => { if (data) setForm(data.business); }, [data]);
  if (!practiceId) return <NoPractice />;

  async function save() {
    if (!data) return;
    const { legalName, companyNumber, isPartOfGroup, groupName, ultimateOwner } = form;
    await api(`/api/businesses/${data.business.id}/ownership`, { method: 'PUT', body: JSON.stringify({ legalName, companyNumber, isPartOfGroup, groupName, ultimateOwner }) });
    setMsg('Saved (recorded in change log)');
    await reload();
  }

  const text = (k: keyof Business, label: string) => (
    <p><label>{label}<br /><input value={(form[k] as string) ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></label></p>
  );

  return (
    <>
      <h1>Ownership information</h1>
      <p>Shown on your homepage and embedded in website metadata (see <a href="/website">Website &amp; widget</a>).</p>
      {error && <p className="error">{error}</p>}
      {text('legalName', 'Legal owner')}
      {text('companyNumber', 'Companies House number')}
      <p><label><input type="checkbox" checked={!!form.isPartOfGroup} onChange={(e) => setForm({ ...form, isPartOfGroup: e.target.checked })} /> Part of a larger group</label></p>
      {text('groupName', 'Group name')}
      {text('ultimateOwner', 'Ultimate owner')}
      <button onClick={() => void save()}>Save</button> {msg}
    </>
  );
}
