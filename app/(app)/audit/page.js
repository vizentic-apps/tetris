import { query } from '@/lib/db';
import { human } from '@/lib/labels';
import { Empty } from '@/components/ui';

export const metadata = { title: 'Audit trail — CyberLast' };
const ts = (d) => new Date(d).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

export default async function Audit() {
  const [app, db] = await Promise.all([
    query('select * from ta_audit_log order by at desc limit 200'),
    query('select id, tbl, row_pk, op, actor, at from audit_log order by at desc limit 200'),
  ]);
  return (
    <>
      <div className="head"><div><h1>Audit trail</h1><p className="sub">Who did what, from the application and from database triggers. Latest 200 of each.</p></div></div>
      <div className="grid g2">
        <section><h2>User actions</h2>
          {app.length === 0 ? <Empty>No user actions recorded yet.</Empty> : (
            <div className="tablewrap"><table><thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">Action</th><th scope="col">Entity</th></tr></thead>
              <tbody>{app.map((a) => <tr key={a.id}><td style={{ whiteSpace: 'nowrap' }}>{ts(a.at)}</td><td>{a.actor_id}<div className="sub">{a.actor_type}</div></td><td>{human(a.action)}</td><td>{a.entity_type} #{a.entity_id}<div className="sub">{Object.keys(a.detail).length ? JSON.stringify(a.detail).slice(0, 140) : ''}</div></td></tr>)}</tbody></table></div>
          )}</section>
        <section><h2>Database changes</h2>
          {db.length === 0 ? <Empty>No database changes recorded.</Empty> : (
            <div className="tablewrap"><table><thead><tr><th scope="col">When</th><th scope="col">Table</th><th scope="col">Operation</th><th scope="col">Row</th></tr></thead>
              <tbody>{db.map((a) => <tr key={a.id}><td style={{ whiteSpace: 'nowrap' }}>{ts(a.at)}</td><td>{a.tbl}</td><td>{a.op}</td><td>{a.row_pk}<div className="sub">{a.actor}</div></td></tr>)}</tbody></table></div>
          )}</section>
      </div>
    </>
  );
}
