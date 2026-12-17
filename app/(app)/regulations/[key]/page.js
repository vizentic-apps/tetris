import Link from 'next/link';
import { notFound } from 'next/navigation';
import { query, one } from '@/lib/db';
import { human, fmtDate } from '@/lib/labels';
import { Pill, Assessment, Empty } from '@/components/ui';

export const metadata = { title: 'Instrument — CyberLast' };

const FIELDS = [['Country', 'country'], ['Region', 'region'], ['Type', 'instrument_type'], ['Domain', 'domain'], ['Binding level', 'binding_level'], ['Status', 'status'],
  ['Issuing body', 'issuing_body'], ['Reference', 'reference_number'], ['Adopted', 'date_adopted'], ['Published', 'date_published'], ['Effective', 'date_effective'],
  ['Last amended', 'date_last_amended'], ['Language', 'language'], ['Railway relevance', 'railway_relevance'], ['Cyber authority', 'cyber_authority'], ['Verification', 'verification_status'], ['Confidence', 'confidence'], ['Version', 'version']];

const safeUrl = (u) => (/^https?:\/\//i.test(u ?? '') ? u : null);

export default async function Instrument({ params }) {
  const key = decodeURIComponent((await params).key);
  const i = await one('select * from instruments where key=$1', [key]);
  if (!i) notFound();
  const [docs, rels, reqs] = await Promise.all([
    query('select id, url, kind, pages, fetched_at, error, is_current, (select count(*) from chunks c where c.document_id=d.id)::int passages from documents d where instrument_key=$1 order by is_current desc, fetched_at desc', [key]),
    query(`select r.relation, r.note, r.from_key, r.to_key, a.title from_title, b.title to_title from instrument_relations r
           join instruments a on a.key=r.from_key join instruments b on b.key=r.to_key where r.from_key=$1 or r.to_key=$1`, [key]),
    query(`select q.id, q.req_ref, q.text, q.assessment, t.id tender_id, t.ref, l.clause, l.obligation_type from requirement_links l
           join requirements q on q.id=l.requirement_id join tenders t on t.id=q.tender_id where l.instrument_key=$1 order by t.ref, q.id`, [key]),
  ]);
  return (
    <>
      <div className="head"><div>
        <p className="sub"><Link href="/regulations">Regulatory library</Link> / {i.country}</p>
        <h1>{i.title}</h1>
        {i.title_original && i.title_original !== i.title && <p className="sub">{i.title_original}</p>}
      </div>
        <div className="inline">{safeUrl(i.official_url) && <a className="btn ghost" href={i.official_url} target="_blank" rel="noopener noreferrer">Official source ↗</a>}
          <Link className="btn ghost" href={`/search?country=${encodeURIComponent(i.country)}`}>Search texts in {i.country}</Link></div>
      </div>
      <div className="grid g2">
        <section className="panel"><h2>Summary</h2>
          <p style={{ whiteSpace: 'pre-wrap' }}>{i.summary || <span className="sub">No summary.</span>}</p>
          {i.scope && <><h3>Scope</h3><p style={{ whiteSpace: 'pre-wrap' }}>{i.scope}</p></>}
          {i.obligations && <><h3>Key obligations</h3><p style={{ whiteSpace: 'pre-wrap' }}>{i.obligations}</p></>}
          {i.penalties && <><h3>Penalties</h3><p style={{ whiteSpace: 'pre-wrap' }}>{i.penalties}</p></>}
          {i.legal_review_needed && <p className="notice warn">Flagged for legal review: interpretations need a lawyer's validation.</p>}
        </section>
        <section className="panel"><h2>Metadata</h2>
          <table><tbody>{FIELDS.filter(([, f]) => i[f] != null && i[f] !== '').map(([label, f]) => (
            <tr key={f}><th scope="row" style={{ background: 'none', width: 160 }}>{label}</th><td>{human(String(i[f]))}</td></tr>
          ))}<tr><th scope="row" style={{ background: 'none' }}>Updated</th><td>{fmtDate(i.updated_at)}</td></tr></tbody></table>
          {i.source_citation && <p className="sub">Source: {i.source_citation}</p>}
        </section>
      </div>
      <section className="panel"><h2>Source documents</h2>
        {docs.length === 0 ? <Empty>No text fetched for this instrument.</Empty> : (
          <table><thead><tr><th scope="col">Document</th><th scope="col">Kind</th><th scope="col" className="num">Pages</th><th scope="col" className="num">Passages</th><th scope="col">Fetched</th></tr></thead>
            <tbody>{docs.map((d) => (
              <tr key={d.id}><td className="clip">{safeUrl(d.url) ? <a href={d.url} target="_blank" rel="noopener noreferrer">{d.url}</a> : d.url}
                {!d.is_current && <div><Pill>superseded</Pill></div>}{d.error && <div className="sub">Error: {d.error}</div>}</td>
                <td>{d.kind}</td><td className="num">{d.pages}</td><td className="num">{d.passages}</td><td>{fmtDate(d.fetched_at)}</td></tr>
            ))}</tbody></table>
        )}
      </section>
      <div className="grid g2">
        <section className="panel"><h2>Related instruments</h2>
          {rels.length === 0 ? <Empty>None recorded.</Empty> : <ul>{rels.map((r, n) => {
            const other = r.from_key === key ? [r.to_key, r.to_title] : [r.from_key, r.from_title];
            return <li key={n}>{r.from_key === key ? human(r.relation) : `${human(r.relation)} (inverse)`}: <Link href={`/regulations/${encodeURIComponent(other[0])}`}>{other[1]}</Link>{r.note && <span className="sub"> — {r.note}</span>}</li>;
          })}</ul>}
        </section>
        <section className="panel"><h2>Tender requirements citing it</h2>
          {reqs.length === 0 ? <Empty>No tender requirement is linked to this instrument.</Empty> : (
            <table><tbody>{reqs.map((r) => (
              <tr key={r.id}><td><Link href={`/tenders/${r.tender_id}?tab=matrix&q=${encodeURIComponent(r.req_ref)}`}>{r.ref} · {r.req_ref}</Link><div className="sub">{r.text.slice(0, 160)}</div></td><td><Assessment value={r.assessment} /></td></tr>
            ))}</tbody></table>
          )}
        </section>
      </div>
    </>
  );
}
