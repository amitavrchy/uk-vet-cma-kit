'use client';
import { useState } from 'react';
import { GENERIC_MAPPING, type CsvColumnMapping } from '@cma/shared';
import { api, API_URL } from '@/lib/api';
import { usePracticeId } from '@/lib/usePracticeData';
import { NoPractice } from '../NoPractice';

const FIELDS = Object.keys(GENERIC_MAPPING) as (keyof CsvColumnMapping)[];

export default function ImportPage() {
  const [csv, setCsv] = useState('');
  const [mapping, setMapping] = useState<CsvColumnMapping>({ ...GENERIC_MAPPING });
  const [result, setResult] = useState<unknown>(null);
  const practiceId = usePracticeId();

  if (!practiceId) return <NoPractice />;

  async function run(dryRun: boolean) {
    try {
      setResult(await api(`/api/practices/${practiceId}/prices/import`, { method: 'POST', body: JSON.stringify({ csv, mapping, dryRun }) }));
    } catch (e) {
      setResult((e as Error).message);
    }
  }

  return (
    <>
      <h1>CSV import / export</h1>
      <p>
        <a href={`${API_URL}/api/practices/${practiceId}/prices/export.csv`}>Download current price list (CSV)</a>
      </p>
      <h2>Column mapping</h2>
      <p>Map your PMS export headers to our fields. Required: code, name, price.</p>
      <table><tbody>
        {FIELDS.map((f) => (
          <tr key={f}><td>{f}</td><td><input value={mapping[f] ?? ''} onChange={(e) => setMapping({ ...mapping, [f]: e.target.value })} /></td></tr>
        ))}
      </tbody></table>
      <h2>CSV</h2>
      <input type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); }} />
      <textarea rows={8} style={{ width: '100%' }} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder="code,name,price,category" />
      <p><button onClick={() => void run(true)}>Preview (dry run)</button> <button onClick={() => void run(false)}>Import</button></p>
      {result !== null && <pre>{typeof result === 'string' ? result : JSON.stringify(result, null, 2)}</pre>}
      {/* TODO: PMS presets (RxWorks, Teleos, Provet Cloud, Robovet…), header auto-detect, diff preview table */}
    </>
  );
}
