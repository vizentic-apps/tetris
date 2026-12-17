import Link from 'next/link';
import { query } from '@/lib/db';
import { human } from '@/lib/labels';
import { Empty } from '@/components/ui';

export const metadata = { title: 'Legal text search — CyberLast' };

function Snippet({ text }) {
  return text.split(/(«[^»]*»)/).map((p, i) => (p.startsWith('«') ? <mark key={i} className="obligation">{p.slice(1, -1)}</mark> : p));
}

export default async function Search({ searchParams }) {
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().slice(0, 300);
  const [facets, results] = await Promise.all([
    query(`select 'country' f, country v from instruments group by 2 union all select 'domain', domain from instruments group by 2 order by 1, 2`),
    q ? query('select * from search_text($1, 50, $2, $3)', [q, sp.country || null, sp.domain || null]) : [],
  ]);
  const opts = (f) => facets.filter((x) => x.f === f).map((x) => x.v);
  return (
    <>
      <div className="head"><div><h1>Legal text search</h1><p className="sub">Full-text search across the passages of every fetched law, regulation and standard. Supports "exact phrases", OR, and -exclusions.</p></div></div>
      <form className="filters" role="search" aria-label="Search legal texts">
        <div style={{ flex: 1, minWidth: 260 }}><label htmlFor="q">Search terms</label><input id="q" name="q" defaultValue={q} placeholder='e.g. "incident notification" 72 hours' /></div>
        <div><label htmlFor="country">Country</label><select id="country" name="country" defaultValue={sp.country ?? ''}><option value="">All</option>{opts('country').map((v) => <option key={v}>{v}</option>)}</select></div>
        <div><label htmlFor="domain">Domain</label><select id="domain" name="domain" defaultValue={sp.domain ?? ''}><option value="">All</option>{opts('domain').map((v) => <option key={v} value={v}>{human(v)}</option>)}</select></div>
        <button className="btn" type="submit">Search</button>
      </form>
      {!q ? <Empty>Enter search terms to find obligations in legal texts.</Empty> : results.length === 0 ? <Empty>No passage matches “{q}”.</Empty> : (
        <>
          <p className="sub">{results.length} best-matching passage(s){results.length === 50 && ' (top 50 shown)'}</p>
          {results.map((r, i) => (
            <article key={i} className="panel">
              <h3><Link href={`/regulations/${encodeURIComponent(r.instrument_key)}`}>{r.title}</Link> <span className="sub">· {r.country}</span></h3>
              <p style={{ margin: 0 }}><Snippet text={r.content} /></p>
            </article>
          ))}
        </>
      )}
    </>
  );
}
