'use client';
import Link from 'next/link';
import type { ChecklistResult } from '@cma/shared';
import { SOURCES } from '@cma/shared';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { Badge, Card, Cite, NoPractice, Page } from '@/components/ui';

interface Deadline { articles: string; title: string; date: string; daysRemaining: number; provisional?: boolean; note?: string }
interface Dash { practices: { id: string; name: string; score: number; ready: boolean; failing: number; isPublished: boolean }[]; deadlines: Deadline[] }

const fmtDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export default function Dashboard() {
  const { practiceId, practice, setPracticeId } = useAuth();
  const dash = useLoad<Dash>('/api/dashboard');
  const comp = useLoad<{ checklist: ChecklistResult }>(practiceId ? `/api/practices/${practiceId}/compliance` : null);

  return (
    <Page title="Compliance dashboard">
      <Card title="Deadlines">
        <div className="countdown">
          {dash.data?.deadlines.map((d) => (
            <div key={d.articles}>
              <div className="num">{d.daysRemaining > 0 ? d.daysRemaining : d.daysRemaining === 0 ? 'Today' : 'Passed'}</div>
              <div>{d.daysRemaining > 0 ? 'days remaining' : ''}</div>
              <strong>{d.articles}</strong>: {fmtDate(d.date)}{d.provisional ? ' (provisional)' : ''}
              <div className="muted" style={{ maxWidth: 360 }}>{d.title}</div>
              {d.note && <div className="muted" style={{ maxWidth: 360 }}>{d.note}</div>}
            </div>
          ))}
        </div>
        <p className="muted">
          Small businesses must comply from the next working day after 22 March 2027 (England &amp; Wales bank holidays excluded).{' '}
          <a href={SOURCES.smallBusinessGuidance.url} target="_blank" rel="noopener noreferrer">GOV.UK small business guidance</a>. Not legal advice.
        </p>
      </Card>

      <Card title="Practices">
        {dash.error && <p className="error">{dash.error}</p>}
        <table>
          <thead><tr><th>Practice</th><th>Readiness</th><th>Open issues</th><th>Public page</th></tr></thead>
          <tbody>
            {dash.data?.practices.map((p) => (
              <tr key={p.id}>
                <td><button className="secondary" onClick={() => setPracticeId(p.id)}>{p.name}</button></td>
                <td style={{ minWidth: 160 }}><div className="bar"><div style={{ width: `${p.score}%` }} /></div>{p.score}%{p.ready ? ' — ready' : ''}</td>
                <td>{p.failing}</td>
                <td>{p.isPublished ? <Badge status="pass" /> : <Badge status="fail" />}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {dash.data?.practices.length === 0 && <p className="muted">No practices yet — <Link href="/practices">add your first practice</Link>.</p>}
      </Card>

      {!practiceId ? <NoPractice /> : (
        <Card title={`Checklist — ${practice?.name ?? ''}`}>
          {comp.error && <p className="error">{comp.error}</p>}
          {comp.data && <p>Readiness: <strong>{comp.data.checklist.score}%</strong> ({comp.data.checklist.passed}/{comp.data.checklist.applicable} checks passed). This checks completeness of the data in this tool, not the content of your own website.</p>}
          <table>
            <thead><tr><th>Requirement</th><th>Status</th><th>Details</th></tr></thead>
            <tbody>
              {comp.data?.checklist.items.map((i) => (
                <tr key={i.id}>
                  <td><Link href={i.href}>{i.title}</Link> <Cite c={i.citation} /><div className="muted">{i.article}</div></td>
                  <td><Badge status={i.status} /></td>
                  <td>{i.details.length ? <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>{i.details.slice(0, 6).map((d, n) => <li key={n}>{d}</li>)}{i.details.length > 6 && <li>…and {i.details.length - 6} more</li>}</ul> : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </Page>
  );
}
