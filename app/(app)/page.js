import Link from 'next/link';
import { query, one } from '@/lib/db';
import { score, decision } from '@/lib/scoring';
import { GROUPS, inGroup } from '@/lib/groups';
import { TENDER_STATUS, SEVERITY_TONE, human, fmtDate } from '@/lib/labels';
import { Kpi, Pill, Decision, AssessmentBar, Legend, Empty } from '@/components/ui';

export const metadata = { title: 'Dashboard — CyberLast' };

const tone = (v) => (v == null ? 'muted' : v >= 80 ? 'ok' : v >= 50 ? 'warn' : 'bad');

export default async function Dashboard() {
  const [tenders, reqs, risks, stats, deadlines] = await Promise.all([
    query('select id, ref, title, client, country, status, deadline from tenders order by deadline nulls last, id'),
    query('select tender_id, assessment, req_type, priority, in_scope, classes from requirements'),
    query(`select k.id, k.title, k.severity, k.score, t.id tender_id, t.ref from risks k join tenders t on t.id=k.tender_id
           where k.severity in ('critical','high') order by k.score desc limit 6`),
    one(`select (select count(*) from actions where status in ('open','in_progress'))::int open_actions,
                (select count(*) from actions where status in ('open','in_progress') and pre_award_mandatory)::int pre_award,
                (select count(*) from reg_alerts where status='new')::int new_alerts,
                (select count(*) from instruments)::int instruments,
                (select count(distinct country) from instruments)::int countries,
                (select count(*) from ta_capa_actions where status not in ('verified_closed') and due_date < current_date)::int overdue_capa`),
    query(`select id, ref, title, 'Submission' what, deadline d from tenders where deadline between current_date and current_date + 30 and status in ('analysing','clarifying','bid')
           union all select id, ref, title, 'Clarifications', clarification_deadline from tenders where clarification_deadline between current_date and current_date + 30 and status in ('analysing','clarifying','bid')
           order by d limit 8`),
  ]);

  const byTender = Object.groupBy(reqs, (r) => r.tender_id);
  const rows = tenders.map((t) => {
    const rs = byTender[t.id] ?? [];
    const counts = {};
    for (const r of rs) if (r.in_scope) counts[r.assessment] = (counts[r.assessment] ?? 0) + 1;
    return { ...t, rs, counts, s: score(rs), d: decision(rs) };
  });
  const active = rows.filter((t) => ['analysing', 'clarifying', 'bid'].includes(t.status));
  const all = score(reqs);
  const blocking = rows.reduce((n, t) => n + t.d.blocking.length, 0);

  return (
    <>
      <div className="head">
        <div><h1>Compliance dashboard</h1><p className="sub">Tender portfolio, cyber legal compliance and remediation at a glance.</p></div>
        <Link className="btn" href="/tenders#new">New tender</Link>
      </div>

      <section className="kpis" aria-label="Key figures">
        <Kpi label="Active tenders" value={active.length} note={`${tenders.length} in total`} />
        <Kpi label="Avg. compliance" value={all.score == null ? '—' : `${all.score}%`} note={`${all.coverage ?? 0}% of requirements assessed`} tone={tone(all.score)} />
        <Kpi label="Blocking items" value={blocking} note="mandatory & non-compliant" tone={blocking ? 'bad' : undefined} />
        <Kpi label="Not assessed" value={all.notAssessed} note="need evidence or clarification" tone={all.notAssessed ? 'warn' : undefined} />
        <Kpi label="Open actions" value={stats.open_actions} note={`${stats.pre_award} required before award`} />
        <Kpi label="Regulatory alerts" value={stats.new_alerts} note={`${stats.instruments} instruments · ${stats.countries} countries`} tone={stats.new_alerts ? 'warn' : undefined} />
      </section>

      <section className="panel" aria-labelledby="pipe">
        <h2 id="pipe">Tender pipeline</h2>
        <div className="kanban">
          {TENDER_STATUS.map((st) => {
            const items = rows.filter((t) => t.status === st);
            return (
              <div className="col" key={st}>
                <h3><span>{human(st)}</span><span>{items.length}</span></h3>
                {items.map((t) => (
                  <Link className="card" key={t.id} href={`/tenders/${t.id}`}>
                    <strong>{t.ref}</strong>
                    <small>{t.title}</small>
                    <small>{t.deadline ? `Due ${fmtDate(t.deadline)}` : 'No deadline'} · <Decision value={t.d.decision} /></small>
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel" aria-labelledby="align">
        <div className="head" style={{ marginBottom: 8 }}>
          <h2 id="align" style={{ margin: 0 }}>Compliance alignment by area</h2>
          <Legend />
        </div>
        {rows.length === 0 ? <Empty>No tenders yet.</Empty> : (
          <div className="tablewrap">
            <table>
              <thead><tr><th scope="col">Tender</th><th scope="col">Decision</th><th scope="col">Overall</th>
                {Object.keys(GROUPS).map((g) => <th key={g} scope="col" className="num">{g}</th>)}
                <th scope="col">Status mix</th></tr></thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id}>
                    <td><Link href={`/tenders/${t.id}`}>{t.ref}</Link><div className="sub">{t.country}</div></td>
                    <td><Decision value={t.d.decision} /></td>
                    <td><Pill tone={tone(t.s.score)}>{t.s.score == null ? '—' : `${t.s.score}%`}</Pill><div className="sub">{t.s.coverage ?? 0}% assessed</div></td>
                    {Object.keys(GROUPS).map((g) => {
                      const gs = score(t.rs.filter((r) => inGroup(r, g)));
                      return <td key={g} className="num">{gs.total ? <Pill tone={tone(gs.score)}>{gs.score == null ? 'n/a' : `${gs.score}%`}</Pill> : <span className="sub">—</span>}</td>;
                    })}
                    <td style={{ minWidth: 140 }}><AssessmentBar counts={t.counts} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid g2">
        <section className="panel" aria-labelledby="risks">
          <h2 id="risks">Top risks</h2>
          {risks.length === 0 ? <Empty>No high or critical risks.</Empty> : (
            <table><tbody>{risks.map((k) => (
              <tr key={k.id}><td><Pill tone={SEVERITY_TONE[k.severity]}>{k.severity} · {k.score}</Pill></td>
                <td>{k.title}<div className="sub"><Link href={`/tenders/${k.tender_id}?tab=risks`}>{k.ref}</Link></div></td></tr>
            ))}</tbody></table>
          )}
        </section>
        <section className="panel" aria-labelledby="dl">
          <h2 id="dl">Deadlines in the next 30 days</h2>
          {deadlines.length === 0 ? <Empty>No upcoming deadlines.</Empty> : (
            <table><tbody>{deadlines.map((d, i) => (
              <tr key={i}><td className="num" style={{ width: 110 }}><strong>{fmtDate(d.d)}</strong></td>
                <td>{d.what}<div className="sub"><Link href={`/tenders/${d.id}`}>{d.ref}</Link> · {d.title}</div></td></tr>
            ))}</tbody></table>
          )}
          {stats.overdue_capa > 0 && <p className="notice bad"><Link href="/remediation">{stats.overdue_capa} organisation CAPA action(s) overdue</Link></p>}
        </section>
      </div>
    </>
  );
}
