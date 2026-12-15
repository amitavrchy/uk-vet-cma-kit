'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatPence, parsePriceToPence, type Citation } from '@cma/shared';

export function Cite({ c }: { c: Citation }) {
  return (
    <a className="cite" href={c.url} target="_blank" rel="noopener noreferrer" title="Official source">
      [{c.label}]
    </a>
  );
}

export function Page({ title, cite, children, actions }: { title: string; cite?: Citation | Citation[]; children: React.ReactNode; actions?: React.ReactNode }) {
  const cites = cite ? (Array.isArray(cite) ? cite : [cite]) : [];
  return (
    <>
      <div className="pagehead">
        <h1>
          {title} {cites.map((c) => <Cite key={c.label} c={c} />)}
        </h1>
        <div>{actions}</div>
      </div>
      {children}
    </>
  );
}

export function Msg({ error, ok }: { error?: string | null; ok?: string | null }) {
  if (error) return <p className="error" role="alert">{error}</p>;
  if (ok) return <p className="ok" role="status">{ok}</p>;
  return null;
}

export function Card({ title, children, tone }: { title?: React.ReactNode; children: React.ReactNode; tone?: 'warn' | 'ok' | 'bad' }) {
  return (
    <section className={`card ${tone ?? ''}`}>
      {title ? <h2>{title}</h2> : null}
      {children}
    </section>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function Text({ label, value, onChange, hint, type = 'text', disabled, placeholder }: { label: string; value: string | null | undefined; onChange: (v: string) => void; hint?: string; type?: string; disabled?: boolean; placeholder?: string }) {
  return (
    <Field label={label} hint={hint}>
      <input type={type} value={value ?? ''} disabled={disabled} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

export function Area({ label, value, onChange, hint, disabled }: { label: string; value: string | null | undefined; onChange: (v: string) => void; hint?: string; disabled?: boolean }) {
  return (
    <Field label={label} hint={hint}>
      <textarea rows={3} value={value ?? ''} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

export function Check({ label, checked, onChange, disabled }: { label: string; checked: boolean | undefined; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="check">
      <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );
}

export function Select<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <Field label={label}>
      <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Field>
  );
}

/** £ input bound to integer pence. */
export function Pence({ label, value, onChange, disabled, compact }: { label?: string; value: number | null | undefined; onChange: (v: number | null) => void; disabled?: boolean; compact?: boolean }) {
  const [text, setText] = useState(value === null || value === undefined ? '' : (value / 100).toFixed(2));
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setText(value === null || value === undefined ? '' : (value / 100).toFixed(2));
    setBad(false);
  }, [value]);
  const input = (
    <span className="money">
      <span>£</span>
      <input
        inputMode="decimal"
        value={text}
        disabled={disabled}
        aria-invalid={bad}
        className={bad ? 'invalid' : ''}
        onChange={(e) => {
          setText(e.target.value);
          if (e.target.value.trim() === '') {
            setBad(false);
            onChange(null);
            return;
          }
          const p = parsePriceToPence(e.target.value);
          setBad(p === null || p < 0);
          if (p !== null && p >= 0) onChange(p);
        }}
      />
    </span>
  );
  return compact || !label ? input : <Field label={label}>{input}</Field>;
}

export function Num({ label, value, onChange, disabled, hint }: { label: string; value: number | null | undefined; onChange: (v: number | null) => void; disabled?: boolean; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      <input type="number" min={0} value={value ?? ''} disabled={disabled} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />
    </Field>
  );
}

export const money = formatPence;

export function Badge({ status }: { status: 'pass' | 'fail' | 'warn' | 'na' }) {
  const label = { pass: 'Complete', fail: 'Action needed', warn: 'Review', na: 'N/A' }[status];
  return <span className={`badge ${status}`}>{label}</span>;
}

export function NoPractice() {
  return <p className="notice">No practice selected. Add one under <Link href="/practices">Practices</Link> (or ask an admin to assign you to a practice).</p>;
}

export function ReadOnlyNote({ show }: { show: boolean }) {
  return show ? <p className="notice">You have view-only access: changes are disabled.</p> : null;
}
