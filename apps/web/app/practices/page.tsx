'use client';
import { useState } from 'react';
import { MAX_PRACTICES_PER_BUSINESS } from '@cma/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Card, Msg, Page, Text } from '@/components/ui';

export default function PracticesPage() {
  const { practices, reload, setPracticeId, can } = useAuth();
  const [f, setF] = useState({ name: '', addressLine1: '', town: '', postcode: '' });
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const { practice } = await api<{ practice: { id: string } }>('/api/practices', { body: f });
      await reload();
      setPracticeId(practice.id);
      setF({ name: '', addressLine1: '', town: '', postcode: '' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    }
  }
  async function remove(id: string, name: string) {
    if (!window.confirm(`Delete "${name}" and all of its prices, parasiticides and care plans? This cannot be undone.`)) return;
    try {
      await api(`/api/practices/${id}`, { method: 'DELETE' });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    }
  }
  return (
    <Page title="Practices">
      <Card title={`Your practices (${practices.length} of ${MAX_PRACTICES_PER_BUSINESS})`}>
        <table>
          <thead><tr><th>Name</th><th>Location</th><th>Public page slug</th><th /></tr></thead>
          <tbody>
            {practices.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td><td>{p.town}, {p.postcode}</td><td><code>{p.slug}</code> {p.isPublished ? '' : <span className="muted">(unpublished)</span>}</td>
                <td>{can('practice:delete') && <button className="danger" onClick={() => void remove(p.id, p.name)}>Delete</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {can('practice:create') && practices.length < MAX_PRACTICES_PER_BUSINESS && (
        <form className="card" onSubmit={create}>
          <h2>Add a practice</h2>
          <p className="muted">A new practice starts with all 36 Schedule 1 items, unpriced and marked not offered.</p>
          <div className="grid">
            <Text label="Trading name" value={f.name} onChange={set('name')} />
            <Text label="Address line 1" value={f.addressLine1} onChange={set('addressLine1')} />
            <Text label="Town" value={f.town} onChange={set('town')} />
            <Text label="Postcode" value={f.postcode} onChange={set('postcode')} />
          </div>
          <Msg error={error} />
          <p><button disabled={!f.name || !f.addressLine1 || !f.town || !f.postcode}>Add practice</button></p>
        </form>
      )}
      {!can('practice:create') && <p className="muted">Only owners and admins can add practices.</p>}
    </Page>
  );
}
