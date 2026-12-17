import Link from 'next/link';
import { notFound } from 'next/navigation';
import { one } from '@/lib/db';
import { highlight, termCounts } from '@/lib/rules';

export const metadata = { title: 'Document review — CyberLast' };

const KINDS = [['obligation', 'Obligations'], ['advisory', 'Advisory'], ['vague', 'Vague / ambiguous']];

export default async function DocReview({ params }) {
  const { id, docId } = await params;
  const d = await one('select d.*, t.ref from tender_documents d join tenders t on t.id=d.tender_id where d.id=$1 and d.tender_id=$2', [Number(docId) || 0, Number(id) || 0]);
  if (!d) notFound();
  const counts = termCounts(d.text_content);
  const parts = highlight(d.text_content);
  const total = (k) => Object.values(counts[k]).reduce((a, b) => a + b, 0);
  return (
    <>
      <div className="head"><div>
        <p className="sub"><Link href="/tenders">Tenders</Link> / <Link href={`/tenders/${id}?tab=documents`}>{d.ref}</Link> / document</p>
        <h1>{d.filename}</h1>
        <p className="sub">{d.pages} page(s) · {d.n_requirements} requirement(s) extracted · <Link href={`/tenders/${id}?tab=matrix&q=`}>open matrix</Link></p>
      </div></div>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 260px' }}>
        <div className="review" tabIndex={0} aria-label="Document text with highlighted terms">
          {parts.map((p, i) => (p.kind ? <mark key={i} className={p.kind} title={p.kind}>{p.text}</mark> : p.text))}
        </div>
        <aside className="panel" aria-label="Term analysis">
          <h2>Term analysis</h2>
          {KINDS.map(([k, label]) => (
            <div key={k} style={{ marginBottom: 14 }}>
              <h3><mark className={k}>{label}</mark> · {total(k)}</h3>
              {Object.entries(counts[k]).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([term, n]) => (
                <div key={term} className="inline" style={{ justifyContent: 'space-between' }}><span>{term}</span><span className="sub">{n}</span></div>
              ))}
            </div>
          ))}
          <p className="sub">Vague terms weaken enforceability and should become clarification questions.</p>
        </aside>
      </div>
    </>
  );
}
