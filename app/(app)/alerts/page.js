import Link from 'next/link';
import { query } from '@/lib/db';
import { ALERT_STATUS, human, fmtDate } from '@/lib/labels';
import { Pill, Empty } from '@/components/ui';
import { Submit } from '@/components/forms';
import { updateAlertStatus } from '@/app/actions';

export const metadata = { title: 'Regulatory alerts — CyberLast' };

export default async function Alerts() {
  const alerts = await query(`select a.*, i.title, i.country from reg_alerts a join instruments i on i.key=a.instrument_key order by a.status='new' desc, a.created_at desc`);
  const tenders = Object.fromEntries((await query('select ref, id from tenders')).map((t) => [t.ref, t.id]));
  return (
    <>
      <div className="head"><div><h1>Regulatory alerts</h1><p className="sub">Changes detected in legal instruments, with the tenders they affect. Historical assessments are never rewritten: affected requirements are flagged for reassessment.</p></div></div>
      {alerts.length === 0 ? <Empty>No alerts.</Empty> : (
        <div className="tablewrap"><table>
          <thead><tr><th scope="col">Instrument</th><th scope="col">Change</th><th scope="col">Affected tenders</th><th scope="col">Detected</th><th scope="col">Status</th></tr></thead>
          <tbody>{alerts.map((a) => (
            <tr key={a.id}>
              <td className="clip"><Link href={`/regulations/${encodeURIComponent(a.instrument_key)}`}>{a.title}</Link><div className="sub">{a.country}</div></td>
              <td>{Object.entries(a.change).map(([k, v]) => <div key={k}><span className="tag">{human(k)}</span>{typeof v === 'boolean' ? '' : ` ${JSON.stringify(v).slice(0, 120)}`}</div>)}</td>
              <td>{a.affected_tenders.length ? a.affected_tenders.map((r) => tenders[r] ? <div key={r}><Link href={`/tenders/${tenders[r]}?tab=matrix`}>{r}</Link></div> : <div key={r}>{r}</div>) : <span className="sub">None</span>}</td>
              <td>{fmtDate(a.created_at)}</td>
              <td><form action={updateAlertStatus} className="inline"><input type="hidden" name="id" value={a.id} />
                <Pill tone={a.status === 'new' ? 'warn' : 'muted'}>{human(a.status)}</Pill>
                <label htmlFor={`al${a.id}`} className="skip">Status</label>
                <select id={`al${a.id}`} name="status" defaultValue={a.status}>{ALERT_STATUS.map((s) => <option key={s}>{s}</option>)}</select>
                <Submit className="btn ghost" pendingText="…">Save</Submit></form></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
