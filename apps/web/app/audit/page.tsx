'use client';
import { useCallback, useEffect, useState } from 'react';
import { AUDIT_ACTIONS, AUDIT_ENTITY_TYPES, AUDIT_SOURCES, type AuditRow, type FieldChange } from '@cma/shared';
import { api, downloadFile } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Card, Msg, Page } from '@/components/ui';

const show = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));

export default function AuditPage() {
  const { practices } = useAuth();
  const [f, setF] = useState({ practiceId: '', entityType: '', action: '', source: '', actor: '', from: '', to: '' });
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const qs = useCallback((extra: Record<string, string> = {}) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...f, ...extra })) if (v) p.set(k, k === 'from' || k === 'to' ? new Date(v).toISOString() : v);
    return p.toString();
  }, [f]);

  const load = useCallback(async (append = false, cursor?: string) => {
    try {
      const r = await api<{ items: AuditRow[]; nextCursor: string | null }>(`/api/audit?${qs({ limit: '50', ...(cursor ? { cursor } : {}) })}`);
      setRows((prev) => (append ? [...prev, ...r.items] : r.items));
      setNext(r.nextCursor);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    }
  }, [qs]);
  useEffect(() => { void load(); }, [load]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  return (
    <Page title="Change log" actions={<button className="secondary" onClick={() => downloadFile(`/api/audit/export.csv?${qs()}`, 'change-log.csv').catch((e) => setError(e.message))}>Export CSV</button>}>
      <Card title="Filters">
        <div className="row">
          <select value={f.practiceId} onChange={set('practiceId')}><option value="">All practices</option>{practices.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <select value={f.entityType} onChange={set('entityType')}><option value="">All records</option>{AUDIT_ENTITY_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          <select value={f.action} onChange={set('action')}><option value="">All actions</option>{AUDIT_ACTIONS.map((t) => <option key={t}>{t}</option>)}</select>
          <select value={f.source} onChange={set('source')}><option value="">All sources</option>{AUDIT_SOURCES.map((t) => <option key={t}>{t}</option>)}</select>
          <input placeholder="Who (email)" value={f.actor} onChange={set('actor')} />
          <label>From <input type="date" value={f.from} onChange={set('from')} /></label>
          <label>To <input type="date" value={f.to} onChange={set('to')} /></label>
        </div>
      </Card>
      <Msg error={error} />
      <table>
        <thead><tr><th>When</th><th>Who</th><th>Practice</th><th>Record</th><th>Action</th><th>Changes (before → after)</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td style={{ whiteSpace: 'nowrap' }}>{new Date(r.createdAt as string).toLocaleString('en-GB')}</td>
              <td>{r.actorEmail ?? 'system'}<div className="muted">{r.source}</div></td>
              <td>{r.practiceName ?? '—'}</td>
              <td>{r.entityType}<div className="muted">{r.entityLabel}</div></td>
              <td>{r.action}</td>
              <td>{(r.changes as FieldChange[]).slice(0, 8).map((c) => <div key={c.field}><code>{c.field}</code>: {show(c.from)} → {show(c.to)}</div>)}{(r.changes as FieldChange[]).length > 8 && <div className="muted">…{(r.changes as FieldChange[]).length - 8} more</div>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="muted">No entries match.</p>}
      {next && <p><button className="secondary" onClick={() => void load(true, next)}>Load more</button></p>}
    </Page>
  );
}
