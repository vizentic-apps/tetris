import Link from 'next/link';
import { query } from '@/lib/db';
import { score, decision } from '@/lib/scoring';
import { human, fmtDate } from '@/lib/labels';
import { Pill, Decision, AssessmentBar, Empty } from '@/components/ui';
import { TenderForm } from '@/components/forms';

export const metadata = { title: 'Tenders — CyberLast' };

export default async function Tenders() {
  const [tenders, reqs] = await Promise.all([
    query(`select t.*, (select count(*) from tender_documents d where d.tender_id=t.id)::int docs from tenders t order by t.updated_at desc`),
    query('select tender_id, assessment, req_type, priority, in_scope from requirements'),
  ]);
  const byTender = Object.groupBy(reqs, (r) => r.tender_id);
  return (
    <>
      <div className="head"><div><h1>Tenders</h1><p className="sub">Each tender has its compliance matrix, risks, actions and clarifications.</p></div></div>
      <div className="tablewrap" style={{ marginBottom: 24 }}>
        {tenders.length === 0 ? <Empty>No tenders yet. Create one below.</Empty> : (
          <table>
            <thead><tr><th scope="col">Reference</th><th scope="col">Title</th><th scope="col">Client / country</th><th scope="col">Status</th><th scope="col">Deadline</th><th scope="col">Compliance</th><th scope="col">Decision</th><th scope="col">Mix</th></tr></thead>
            <tbody>
              {tenders.map((t) => {
                const rs = byTender[t.id] ?? [];
                const s = score(rs);
                const counts = {};
                for (const r of rs) if (r.in_scope) counts[r.assessment] = (counts[r.assessment] ?? 0) + 1;
                return (
                  <tr key={t.id}>
                    <td><Link href={`/tenders/${t.id}`}><strong>{t.ref}</strong></Link><div className="sub">{t.kind}</div></td>
                    <td className="clip">{t.title}</td>
                    <td>{t.client}<div className="sub">{t.country}</div></td>
                    <td><Pill tone="info">{human(t.status)}</Pill></td>
                    <td>{fmtDate(t.deadline)}</td>
                    <td className="num">{s.score == null ? '—' : `${s.score}%`}<div className="sub">{rs.length} req.</div></td>
                    <td><Decision value={decision(rs).decision} /></td>
                    <td style={{ minWidth: 120 }}><AssessmentBar counts={counts} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <section className="panel" id="new" aria-labelledby="newh">
        <h2 id="newh">New tender</h2>
        <TenderForm />
      </section>
    </>
  );
}
