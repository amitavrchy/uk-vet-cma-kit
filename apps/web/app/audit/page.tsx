'use client';
import { usePracticeData } from '@/lib/usePracticeData';
import { NoPractice } from '../NoPractice';

interface Entry { id: string; createdAt: string; entityType: string; action: string; source: string; actor: string; changes: { field: string; from: unknown; to: unknown }[] }

export default function AuditPage() {
  const { practiceId, data, error } = usePracticeData<Entry[]>('/audit');
  if (!practiceId) return <NoPractice />;
  return (
    <>
      <h1>Change log</h1>
      <p>Every price, ownership and practice-info change is recorded here.</p>
      {error && <p className="error">{error}</p>}
      <table>
        <thead><tr><th>When</th><th>What</th><th>Source</th><th>Changes</th></tr></thead>
        <tbody>
          {(data ?? []).map((e) => (
            <tr key={e.id}>
              <td>{new Date(e.createdAt).toLocaleString('en-GB')}</td>
              <td>{e.entityType} {e.action}</td>
              <td>{e.source} / {e.actor}</td>
              <td>{e.changes.map((c) => `${c.field}: ${JSON.stringify(c.from)} → ${JSON.stringify(c.to)}`).join('; ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
