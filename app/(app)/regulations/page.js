import Link from 'next/link';
import { query } from '@/lib/db';
import { human } from '@/lib/labels';
import { Pill, Empty } from '@/components/ui';

export const metadata = { title: 'Regulatory library — CyberLast' };
const PAGE = 50;
const VERIFY_TONE = { verified_primary_text: 'ok', verified_secondary: 'info', metadata_only: 'muted', needs_legal_review: 'warn' };

export default async function Regulations({ searchParams }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where = [];
  const args = [];
  const add = (sql, v) => { args.push(v); where.push(sql.replace('?', `$${args.length}`)); };
  if (sp.q) add("(title ilike ? or coalesce(title_original,'') ilike $1 or coalesce(reference_number,'') ilike $1)", `%${sp.q}%`);
  if (sp.country) add('country = ?', sp.country);
  if (sp.region) add('region = ?', sp.region);
  if (sp.domain) add('domain = ?', sp.domain);
  if (sp.binding) add('binding_level = ?', sp.binding);
  const w = where.length ? `where ${where.join(' and ')}` : '';
  // the q filter reuses $1 for its three columns, so it must be the first argument
  const [rows, [{ n }], facets] = await Promise.all([
    query(`select key, country, region, title, instrument_type, domain, binding_level, status, verification_status, date_adopted, legal_review_needed
           from instruments ${w} order by country, title limit ${PAGE} offset ${(page - 1) * PAGE}`, args),
    query(`select count(*)::int n from instruments ${w}`, args),
    query(`select 'country' f, country v from instruments group by 2 union all select 'region', region from instruments group by 2
           union all select 'domain', domain from instruments group by 2 union all select 'binding', binding_level from instruments where binding_level is not null group by 2 order by 1, 2`),
  ]);
  const opts = (f) => facets.filter((x) => x.f === f).map((x) => x.v);
  const qs = (p) => '?' + new URLSearchParams({ ...sp, page: String(p) }).toString();
  return (
    <>
      <div className="head"><div><h1>Regulatory library</h1><p className="sub">{n} instrument(s). Laws, regulations, standards and strategies with their verification status.</p></div>
        <Link className="btn ghost" href="/search">Search inside legal texts</Link></div>
      <form className="filters" role="search" aria-label="Filter instruments">
        <div><label htmlFor="q">Title / reference</label><input id="q" name="q" defaultValue={sp.q} /></div>
        {[['region', 'Region'], ['country', 'Country'], ['domain', 'Domain'], ['binding', 'Binding level']].map(([f, label]) => (
          <div key={f}><label htmlFor={f}>{label}</label><select id={f} name={f} defaultValue={sp[f] ?? ''}><option value="">All</option>{opts(f).map((v) => <option key={v} value={v}>{human(v)}</option>)}</select></div>
        ))}
        <button className="btn ghost" type="submit">Apply</button>
      </form>
      {rows.length === 0 ? <Empty>No instrument matches these filters.</Empty> : (
        <div className="tablewrap"><table>
          <thead><tr><th scope="col">Instrument</th><th scope="col">Country</th><th scope="col">Domain</th><th scope="col">Binding level</th><th scope="col">Status</th><th scope="col">Verification</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.key}>
              <td className="clip"><Link href={`/regulations/${encodeURIComponent(r.key)}`}>{r.title}</Link><div className="sub">{human(r.instrument_type)}{r.date_adopted && ` · ${r.date_adopted}`}</div></td>
              <td>{r.country}<div className="sub">{r.region}</div></td>
              <td>{human(r.domain)}</td><td>{human(r.binding_level)}</td><td>{human(r.status)}</td>
              <td><Pill tone={VERIFY_TONE[r.verification_status]}>{human(r.verification_status)}</Pill>{r.legal_review_needed && <div><Pill tone="warn">Legal review</Pill></div>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <nav className="pager" aria-label="Pages">
        {page > 1 && <Link className="btn ghost" href={qs(page - 1)}>Previous</Link>}
        <span className="sub">Page {page} of {Math.max(1, Math.ceil(n / PAGE))}</span>
        {page * PAGE < n && <Link className="btn ghost" href={qs(page + 1)}>Next</Link>}
      </nav>
    </>
  );
}
