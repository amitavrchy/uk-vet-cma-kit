'use client';
import { useState } from 'react';
import { getScheduleService, formatPence, type CsvColumnMapping, type CsvFieldDef, type FieldChange } from '@cma/shared';
import { api, downloadFile } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { Card, Msg, NoPractice, Page, ReadOnlyNote } from '@/components/ui';

interface Presets { presets: { id: string; label: string; note: string }[]; fields: CsvFieldDef[]; disclaimer: string }
interface Preview {
  headers: string[]; mapping: CsvColumnMapping; errors: { line: number; message: string }[]; warnings: { line: number; message: string }[]; unmatched: { line: number; code: string; name: string }[];
  rowCount: number; counts: { added: number; changed: number; unchanged: number; removed: number }; canApply: boolean;
  rows: { status: 'added' | 'changed' | 'unchanged' | 'removed'; code: string; variant: string; changes: FieldChange[]; lines: number[] }[];
}
const CORE: string[] = ['code', 'name', 'variant', 'status', 'price', 'priceExVat', 'vatRate', 'band', 'isOoh', 'oohPrice', 'durationMinutes', 'additionalAnimalPrice', 'infoUrl', 'thirdPartyName', 'thirdPartyUrl'];

const show = (v: unknown) => (v === null || v === undefined ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));

export default function ImportPage() {
  const { practiceId, can } = useAuth();
  const base = `/api/practices/${practiceId}/prices`;
  const { data: meta } = useLoad<Presets>(practiceId ? `${base}/import/presets` : null);
  const [csv, setCsv] = useState('');
  const [preset, setPreset] = useState('generic');
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [removeMissing, setRemoveMissing] = useState(false);
  const [allFields, setAllFields] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [busy, setBusy] = useState(false);
  const canEdit = can('practice:write');
  if (!practiceId) return <NoPractice />;

  async function runPreview(m: CsvColumnMapping | null, p = preset, rm = removeMissing, text = csv) {
    setMsg({});
    setBusy(true);
    try {
      const r = await api<Preview>(`${base}/import/preview`, { body: { csv: text, preset: p, mapping: m ?? undefined, removeMissing: rm } });
      setPreview(r);
      setMapping(r.mapping);
    } catch (e) {
      setPreview(null);
      setMsg({ error: e instanceof Error ? e.message : 'Preview failed' });
    } finally {
      setBusy(false);
    }
  }
  async function onFile(f: File | undefined) {
    if (!f) return;
    const text = await f.text();
    setCsv(text);
    setMapping(null);
    await runPreview(null, preset, removeMissing, text);
  }
  async function apply() {
    if (!window.confirm('Apply this import? Every change is written to the change log.')) return;
    setBusy(true);
    try {
      const r = await api<{ counts: { written: number } }>(`${base}/import/apply`, { body: { csv, preset, mapping: mapping ?? undefined, removeMissing } });
      setMsg({ ok: `Imported: ${r.counts.written} item(s) written.` });
      setPreview(null);
    } catch (e) {
      setMsg({ error: e instanceof Error ? [e.message, ...((e as { details?: string[] }).details ?? [])].join(' — ') : 'Import failed' });
    } finally {
      setBusy(false);
    }
  }
  const fields = (meta?.fields ?? []).filter((f) => allFields || CORE.includes(f.field));

  return (
    <Page title="CSV import / export" actions={<button className="secondary" onClick={() => void downloadFile(`${base}/export.csv`, 'price-list.csv')}>Export current price list (CSV)</button>}>
      <ReadOnlyNote show={!canEdit} />
      <Card title="1. Choose your file and PMS format">
        <p className="notice">{meta?.disclaimer}</p>
        <div className="row">
          <select value={preset} onChange={(e) => { setPreset(e.target.value); setMapping(null); if (csv) void runPreview(null, e.target.value); }}>
            {meta?.presets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <input type="file" accept=".csv,text/csv" onChange={(e) => void onFile(e.target.files?.[0])} />
        </div>
        <p className="muted">{meta?.presets.find((p) => p.id === preset)?.note}</p>
        <details><summary>…or paste CSV text</summary>
          <textarea rows={6} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder="code,price&#10;FIRST_CONSULTATION,52.00" />
          <button className="secondary" disabled={!csv || busy} onClick={() => void runPreview(null)}>Preview pasted CSV</button>
        </details>
        <p>Rows match on the Schedule 1 code, or on the exact Schedule 1 name. Unknown codes are listed as errors and nothing is imported until they are fixed.</p>
      </Card>

      {preview && mapping && (
        <Card title="2. Check the column mapping">
          <div className="grid">
            {fields.map((f) => (
              <label key={f.field} className="field">
                <span>{f.label}</span>
                <select value={mapping[f.field] ?? ''} onChange={(e) => { const m = { ...mapping }; if (e.target.value) m[f.field] = e.target.value; else delete m[f.field]; setMapping(m); }}>
                  <option value="">— not in file —</option>
                  {preview.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="row">
            <button className="secondary" onClick={() => setAllFields(!allFields)}>{allFields ? 'Show core fields only' : 'Show all fields (bands, components…)'}</button>
            <label className="check"><input type="checkbox" checked={removeMissing} onChange={(e) => { setRemoveMissing(e.target.checked); void runPreview(mapping, preset, e.target.checked); }} /> Treat items missing from the file as removed (set to Not offered / delete variants)</label>
            <button disabled={busy} onClick={() => void runPreview(mapping)}>Refresh preview</button>
          </div>
        </Card>
      )}

      {preview && (
        <Card title="3. Diff preview (nothing has been changed yet)" tone={preview.errors.length ? 'bad' : 'ok'}>
          <p>
            <strong className="ok">{preview.counts.added} added</strong> · <strong>{preview.counts.changed} changed</strong> · {preview.counts.unchanged} unchanged · <strong className="error">{preview.counts.removed} removed</strong> · <strong className={preview.errors.length ? 'error' : ''}>{preview.errors.length} error(s)</strong> · {preview.rowCount} rows read
          </p>
          {preview.errors.length > 0 && <><strong className="error">Errors — fix the file or mapping:</strong><ul>{preview.errors.slice(0, 30).map((e, i) => <li key={i} className="error">{e.line ? `Line ${e.line}: ` : ''}{e.message}</li>)}</ul></>}
          {preview.warnings.length > 0 && <><strong>Warnings:</strong><ul>{preview.warnings.slice(0, 15).map((e, i) => <li key={i}>{e.line ? `Line ${e.line}: ` : ''}{e.message}</li>)}</ul></>}
          <table>
            <thead><tr><th>Status</th><th>Service</th><th>Changes</th></tr></thead>
            <tbody>
              {preview.rows.filter((r) => r.status !== 'unchanged').map((r, i) => (
                <tr key={i} className={`diff-${r.status}`}>
                  <td>{r.status}</td>
                  <td>{getScheduleService(r.code)?.name ?? r.code}{r.variant ? ` — ${r.variant}` : ''}</td>
                  <td>{r.changes.map((c) => <div key={c.field}><code>{c.field}</code>: {c.field.toLowerCase().includes('pence') && typeof c.from !== 'object' ? `${c.from == null ? '—' : formatPence(c.from as number)} → ${c.to == null ? '—' : formatPence(c.to as number)}` : `${show(c.from)} → ${show(c.to)}`}</div>)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p><button disabled={!canEdit || !preview.canApply || busy} onClick={() => void apply()}>Apply import (audit source: csv)</button></p>
        </Card>
      )}
      <Msg error={msg.error} ok={msg.ok} />
    </Page>
  );
}
