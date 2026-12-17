import { query } from '@/lib/db';
import { human, fmtDate } from '@/lib/labels';
import { Pill, Empty } from '@/components/ui';
import ActionTable from '@/components/ActionTable';

export const metadata = { title: 'Remediation — CyberLast' };
const PRIORITY_TONE = { critical: 'bad', high: 'bad', medium: 'warn', low: 'ok' };

export default async function Remediation({ searchParams }) {
  const sp = await searchParams;
  const status = ['open', 'in_progress', 'done', 'cancelled'].includes(sp.status) ? sp.status : null;
  const [actions, capa] = await Promise.all([
    query(`select a.*, t.ref, r.req_ref from actions a join tenders t on t.id=a.tender_id left join requirements r on r.id=a.requirement_id
           where ($1::text is null and a.status in ('open','in_progress')) or a.status=$1 order by a.pre_award_mandatory desc, a.phase, a.id`, [status]),
    query(`select *, due_date < current_date and status <> 'verified_closed' overdue from ta_capa_actions order by status = 'verified_closed', due_date`),
  ]);
  return (
    <>
      <div className="head"><div><h1>Remediation</h1><p className="sub">Corrective actions from all tenders, and the organisation's CAPA plan.</p></div>
        <form className="filters" style={{ margin: 0 }}><div><label htmlFor="status">Tender actions</label>
          <select id="status" name="status" defaultValue={status ?? ''}><option value="">Open and in progress</option>{['open', 'in_progress', 'done', 'cancelled'].map((s) => <option key={s} value={s}>{human(s)}</option>)}</select></div>
          <button className="btn ghost" type="submit">Apply</button></form>
      </div>
      <section aria-labelledby="ta" style={{ marginBottom: 24 }}><h2 id="ta">Tender actions ({actions.length})</h2>
        {actions.length === 0 ? <Empty>No actions with this status.</Empty> : <ActionTable actions={actions} showTender />}</section>
      <section aria-labelledby="capa"><h2 id="capa">Organisation CAPA</h2>
        {capa.length === 0 ? <Empty>No CAPA actions.</Empty> : (
          <div className="tablewrap"><table>
            <thead><tr><th scope="col">Action</th><th scope="col">Domain</th><th scope="col">Priority</th><th scope="col">Owner</th><th scope="col">Due</th><th scope="col">Status</th></tr></thead>
            <tbody>{capa.map((c) => (
              <tr key={c.id}><td className="clip">{c.title}{c.source_ref && <div className="sub">{c.source_ref}</div>}</td><td>{human(c.domain)}</td>
                <td><Pill tone={PRIORITY_TONE[c.priority]}>{c.priority}</Pill></td><td>{c.owner_name}</td>
                <td>{fmtDate(c.due_date)}{c.overdue && <div><Pill tone="bad">Overdue</Pill></div>}</td><td>{human(c.status)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </>
  );
}
