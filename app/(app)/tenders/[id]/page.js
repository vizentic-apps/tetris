import Link from 'next/link';
import { notFound } from 'next/navigation';
import { query, one } from '@/lib/db';
import { score, decision } from '@/lib/scoring';
import { GROUPS, inGroup } from '@/lib/groups';
import { ASSESSMENTS, TENDER_STATUS, CLARIFICATION_STATUS, SEVERITY_TONE, human, fmtDate } from '@/lib/labels';
import { Pill, Assessment, Decision, AssessmentBar, Legend, ScoreBlock, Empty } from '@/components/ui';
import { Submit, UploadForm } from '@/components/forms';
import ActionTable from '@/components/ActionTable';
import {
  updateTenderStatus, updateRequirement, setRequirementScope, createAction, createClarification,
  updateClarification, toggleEvidence,
} from '@/app/actions';

const TABS = [['overview', 'Overview'], ['matrix', 'Compliance matrix'], ['risks', 'Risks'], ['actions', 'Actions'], ['clarifications', 'Clarifications'], ['evidence', 'Evidence'], ['documents', 'Documents']];
const CATEGORIES = ['cybersecurity', 'safety', 'safety_and_cyber', 'other'];

export async function generateMetadata({ params }) {
  const t = await one('select ref from tenders where id=$1', [Number((await params).id) || 0]);
  return { title: `${t?.ref ?? 'Tender'} — CyberLast` };
}

export default async function TenderPage({ params, searchParams }) {
  const tid = Number((await params).id);
  if (!Number.isSafeInteger(tid)) notFound();
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab : 'overview';
  const t = await one('select * from tenders where id=$1', [tid]);
  if (!t) notFound();
  const reqs = await query('select * from requirements where tender_id=$1 order by id', [tid]);
  const s = score(reqs);
  const d = decision(reqs);

  return (
    <>
      <div className="head">
        <div>
          <p className="sub"><Link href="/tenders">Tenders</Link> / {t.ref}</p>
          <h1>{t.title}</h1>
          <p className="sub">{[t.kind, t.client, t.country, t.deadline && `due ${fmtDate(t.deadline)}`, t.clarification_deadline && `clarifications by ${fmtDate(t.clarification_deadline)}`].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="inline">
          <form action={updateTenderStatus} className="inline">
            <input type="hidden" name="id" value={tid} />
            <label htmlFor="st" style={{ margin: 0 }}>Status</label>
            <select id="st" name="status" defaultValue={t.status}>{TENDER_STATUS.map((x) => <option key={x} value={x}>{human(x)}</option>)}</select>
            <Submit className="btn ghost" pendingText="Saving…">Save</Submit>
          </form>
          <a className="btn" href={`/tenders/${tid}/export`} download>Export matrix (CSV)</a>
        </div>
      </div>

      <nav className="tabs" aria-label="Tender sections">
        {TABS.map(([k, label]) => <Link key={k} href={`?tab=${k}`} aria-current={tab === k ? 'page' : undefined}>{label}</Link>)}
      </nav>

      {tab === 'overview' && <Overview tid={tid} reqs={reqs} s={s} d={d} t={t} />}
      {tab === 'matrix' && <Matrix tid={tid} reqs={reqs} sp={sp} />}
      {tab === 'risks' && <Risks tid={tid} />}
      {tab === 'actions' && <Actions tid={tid} />}
      {tab === 'clarifications' && <Clarifications tid={tid} />}
      {tab === 'evidence' && <Evidence tid={tid} />}
      {tab === 'documents' && <Documents tid={tid} />}
    </>
  );
}

async function Overview({ tid, reqs, s, d, t }) {
  const counts = {};
  for (const r of reqs) if (r.in_scope) counts[r.assessment] = (counts[r.assessment] ?? 0) + 1;
  const [risks, links] = await Promise.all([
    query('select likelihood, impact, count(*)::int n from risks where tender_id=$1 group by 1,2', [tid]),
    query(`select i.key, i.title, i.country, i.binding_level, count(*)::int n from requirement_links l join requirements r on r.id=l.requirement_id
           join instruments i on i.key=l.instrument_key where r.tender_id=$1 group by 1,2,3,4 order by n desc limit 10`, [tid]),
  ]);
  const heat = Object.fromEntries(risks.map((r) => [`${r.likelihood}-${r.impact}`, r.n]));
  const cellTone = (l, i) => (l * i >= 20 ? 'bad' : l * i >= 12 ? 'bad' : l * i >= 6 ? 'warn' : 'ok');
  return (
    <>
      <div className="grid g2">
        <section className="panel" aria-labelledby="sc">
          <h2 id="sc">Tender compliance</h2>
          <div className="inline" style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
            <ScoreBlock s={s} />
            <div style={{ textAlign: 'right' }}><Decision value={d.decision} large /><div className="sub" style={{ marginTop: 6 }}>
              {d.decision === 'NO_GO' ? `${d.blocking.length} mandatory requirement(s) non-compliant` : d.decision === 'REVIEW' ? `${d.open?.length ?? 0} requirement(s) still to assess` : 'All requirements assessed, no blocking item'}
            </div></div>
          </div>
          <div style={{ marginTop: 16 }}><AssessmentBar counts={counts} /></div>
          <div style={{ marginTop: 8 }}><Legend /></div>
          <p className="sub" style={{ marginTop: 12 }}>Score weights must/should/could as 3/2/1. Requirements not assessed are excluded and shown as coverage; a mandatory non-compliance is always blocking.</p>
        </section>
        <section className="panel" aria-labelledby="hm">
          <h2 id="hm">Risk heat map</h2>
          <div className="heat" role="table" aria-label="Risks by likelihood (rows) and impact (columns)">
            {[5, 4, 3, 2, 1].map((l) => [
              <div key={`l${l}`} className="ax" role="rowheader">{l}</div>,
              ...[1, 2, 3, 4, 5].map((i) => <div key={`${l}-${i}`} role="cell" className={heat[`${l}-${i}`] ? cellTone(l, i) : 'muted'} aria-label={`likelihood ${l}, impact ${i}: ${heat[`${l}-${i}`] ?? 0}`}>{heat[`${l}-${i}`] ?? ''}</div>),
            ])}
            <div className="ax" />{[1, 2, 3, 4, 5].map((i) => <div key={`x${i}`} className="ax">{i}</div>)}
          </div>
          <p className="sub">Rows: likelihood · Columns: impact</p>
        </section>
      </div>
      <div className="grid g2">
        <section className="panel" aria-labelledby="ar">
          <h2 id="ar">Alignment by area</h2>
          <table><tbody>{Object.keys(GROUPS).map((g) => {
            const rs = reqs.filter((r) => inGroup(r, g));
            const gs = score(rs);
            const c = {};
            for (const r of rs) if (r.in_scope) c[r.assessment] = (c[r.assessment] ?? 0) + 1;
            return <tr key={g}><th scope="row" style={{ textTransform: 'none', fontSize: 13, background: 'none' }}>{g}</th><td className="num">{gs.total ? (gs.score == null ? 'n/a' : `${gs.score}%`) : '—'}</td><td style={{ width: '45%' }}><AssessmentBar counts={c} /></td></tr>;
          })}</tbody></table>
        </section>
        <section className="panel" aria-labelledby="li">
          <h2 id="li">Most-cited legal instruments</h2>
          {links.length === 0 ? <Empty>No requirement is linked to an instrument yet.</Empty> : (
            <table><tbody>{links.map((l) => (
              <tr key={l.key}><td><Link href={`/regulations/${encodeURIComponent(l.key)}`}>{l.title}</Link><div className="sub">{l.country} · {human(l.binding_level)}</div></td><td className="num">{l.n}</td></tr>
            ))}</tbody></table>
          )}
        </section>
      </div>
      {t.scope && <section className="panel"><h2>Scope</h2><p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{t.scope}</p></section>}
    </>
  );
}

async function Matrix({ tid, reqs, sp }) {
  const q = (sp.q ?? '').toLowerCase();
  const list = reqs.filter((r) =>
    (!sp.assessment || r.assessment === sp.assessment) &&
    (!sp.category || r.category === sp.category) &&
    (!sp.type || r.req_type === sp.type) &&
    (sp.scope === 'all' || r.in_scope) &&
    (!q || `${r.req_ref} ${r.text} ${r.section ?? ''}`.toLowerCase().includes(q)));
  const ids = list.map((r) => r.id);
  const [links, responses] = ids.length ? await Promise.all([
    query(`select l.*, i.title from requirement_links l join instruments i on i.key=l.instrument_key where l.requirement_id = any($1)`, [ids]),
    query('select * from responses where requirement_id = any($1)', [ids]),
  ]) : [[], []];
  const linksBy = Object.groupBy(links, (l) => l.requirement_id);
  const respBy = Object.fromEntries(responses.map((r) => [r.requirement_id, r]));
  return (
    <>
      <form className="filters" role="search" aria-label="Filter requirements">
        <input type="hidden" name="tab" value="matrix" />
        <div><label htmlFor="q">Search</label><input id="q" name="q" defaultValue={sp.q} placeholder="Text, ref, section" /></div>
        <div><label htmlFor="fa">Assessment</label><select id="fa" name="assessment" defaultValue={sp.assessment ?? ''}><option value="">All</option>{Object.entries(ASSESSMENTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        <div><label htmlFor="fc">Category</label><select id="fc" name="category" defaultValue={sp.category ?? ''}><option value="">All</option>{CATEGORIES.map((c) => <option key={c} value={c}>{human(c)}</option>)}</select></div>
        <div><label htmlFor="ft">Type</label><select id="ft" name="type" defaultValue={sp.type ?? ''}><option value="">All</option>{['mandatory', 'optional', 'implied'].map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label htmlFor="fs">Scope</label><select id="fs" name="scope" defaultValue={sp.scope ?? ''}><option value="">In scope</option><option value="all">All</option></select></div>
        <button className="btn ghost" type="submit">Apply</button>
      </form>
      <p className="sub">{list.length} of {reqs.length} requirements</p>
      {list.length === 0 ? <Empty>No requirement matches. Upload a document in the Documents tab to extract requirements.</Empty> : (
        <div className="tablewrap">
          <table>
            <thead><tr><th scope="col">ID</th><th scope="col">Requirement</th><th scope="col">Source</th><th scope="col">Type</th><th scope="col">Legal / normative basis</th><th scope="col">Assessment</th></tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r.id} style={r.in_scope ? undefined : { opacity: 0.6 }}>
                <td style={{ whiteSpace: 'nowrap' }}><strong>{r.req_ref}</strong>{r.needs_reassessment && <div><Pill tone="warn">Reassess</Pill></div>}</td>
                <td className="clip">
                  {r.text}
                  <div>{r.classes.map((c) => <span key={c} className="tag">{human(c)}</span>)}</div>
                  {r.ambiguity && <div className="sub">⚠ {r.ambiguity}</div>}
                  {r.gap && <div className="sub"><strong>Gap:</strong> {r.gap}</div>}
                  <details style={{ marginTop: 6 }}>
                    <summary>Assess, plan, ask</summary>
                    <form action={updateRequirement} className="form" style={{ marginTop: 8 }}>
                      <input type="hidden" name="id" value={r.id} />
                      <div><label htmlFor={`a${r.id}`}>Assessment</label><select id={`a${r.id}`} name="assessment" defaultValue={r.assessment}>{Object.entries(ASSESSMENTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
                      <div><label htmlFor={`o${r.id}`}>Owner</label><input id={`o${r.id}`} name="owner" defaultValue={r.owner ?? ''} /></div>
                      <div style={{ gridColumn: '1 / -1' }}><label htmlFor={`g${r.id}`}>Gap</label><textarea id={`g${r.id}`} name="gap" rows={2} defaultValue={r.gap ?? ''} /></div>
                      <div style={{ gridColumn: '1 / -1' }}><label htmlFor={`m${r.id}`}>Mitigation</label><textarea id={`m${r.id}`} name="mitigation" rows={2} defaultValue={r.mitigation ?? ''} /></div>
                      <div style={{ gridColumn: '1 / -1' }}><label htmlFor={`e${r.id}`}>Evidence</label><input id={`e${r.id}`} name="evidence" defaultValue={r.evidence ?? ''} /></div>
                      <div><Submit pendingText="Saving…">Save assessment</Submit></div>
                    </form>
                    <form action={createAction} className="form" style={{ marginTop: 12 }}>
                      <input type="hidden" name="requirement_id" value={r.id} />
                      <div style={{ gridColumn: 'span 2' }}><label htmlFor={`na${r.id}`}>New remediation action</label><input id={`na${r.id}`} name="action" required /></div>
                      <div><label htmlFor={`nr${r.id}`}>Responsible</label><input id={`nr${r.id}`} name="responsible_role" /></div>
                      <div className="inline"><input id={`pa${r.id}`} type="checkbox" name="pre_award" style={{ width: 'auto' }} /><label htmlFor={`pa${r.id}`} style={{ margin: 0 }}>Before award</label></div>
                      <div><Submit className="btn ghost" pendingText="Adding…">Add action</Submit></div>
                    </form>
                    <form action={createClarification} className="form" style={{ marginTop: 12 }}>
                      <input type="hidden" name="requirement_id" value={r.id} />
                      <div style={{ gridColumn: 'span 3' }}><label htmlFor={`cq${r.id}`}>Clarification question to the client</label><input id={`cq${r.id}`} name="question" required /></div>
                      <div><Submit className="btn ghost" pendingText="Adding…">Add question</Submit></div>
                    </form>
                    <form action={setRequirementScope} style={{ marginTop: 12 }}>
                      <input type="hidden" name="id" value={r.id} /><input type="hidden" name="in_scope" value={String(!r.in_scope)} />
                      <Submit className="btn ghost" pendingText="Saving…">{r.in_scope ? 'Mark out of scope' : 'Bring back in scope'}</Submit>
                    </form>
                    {respBy[r.id] && <div style={{ marginTop: 12 }}><strong>Proposed response ({human(respBy[r.id].statement)}):</strong> {respBy[r.id].executive_answer}</div>}
                  </details>
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>{r.doc}{r.page && <div className="sub">p. {r.page}</div>}{r.section && <div className="sub">§ {r.section}</div>}</td>
                <td>{r.req_type}{r.priority && <div className="sub">{r.priority}</div>}</td>
                <td style={{ minWidth: 180 }}>{(linksBy[r.id] ?? []).map((l) => (
                  <div key={l.instrument_key + l.relation} style={{ marginBottom: 4 }}>
                    <Link href={`/regulations/${encodeURIComponent(l.instrument_key)}`}>{l.title}</Link>{l.clause && ` — ${l.clause}`}
                    <div className="sub">{human(l.obligation_type ?? l.relation)} · {l.basis} · {l.confidence} confidence</div>
                  </div>
                ))}{!linksBy[r.id] && <span className="sub">Not traced</span>}</td>
                <td><Assessment value={r.assessment} />{r.owner && <div className="sub">{r.owner}</div>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}

async function Risks({ tid }) {
  const risks = await query(`select k.*, r.req_ref from risks k left join requirements r on r.id=k.requirement_id where k.tender_id=$1 order by k.score desc`, [tid]);
  if (!risks.length) return <Empty>No risks recorded for this tender.</Empty>;
  return (
    <div className="tablewrap"><table>
      <thead><tr><th scope="col">Severity</th><th scope="col">Risk</th><th scope="col">Category</th><th scope="col" className="num">L × I</th><th scope="col">Requirement</th><th scope="col">Owner</th></tr></thead>
      <tbody>{risks.map((k) => (
        <tr key={k.id}><td><Pill tone={SEVERITY_TONE[k.severity]}>{k.severity}</Pill></td><td className="clip"><strong>{k.title}</strong>{k.description && <div className="sub">{k.description}</div>}</td>
          <td>{human(k.category)}</td><td className="num">{k.likelihood} × {k.impact} = {k.score}</td><td>{k.req_ref}</td><td>{k.owner}</td></tr>
      ))}</tbody>
    </table></div>
  );
}

async function Actions({ tid }) {
  const actions = await query(`select a.*, r.req_ref from actions a left join requirements r on r.id=a.requirement_id where a.tender_id=$1 order by a.phase, a.id`, [tid]);
  if (!actions.length) return <Empty>No remediation actions yet. Add one from a requirement in the compliance matrix.</Empty>;
  return <ActionTable actions={actions} />;
}

async function Clarifications({ tid }) {
  const rows = await query(`select c.*, r.req_ref from clarifications c left join requirements r on r.id=c.requirement_id where c.tender_id=$1 order by c.created_at`, [tid]);
  if (!rows.length) return <Empty>No clarification questions yet. Add one from a requirement in the compliance matrix.</Empty>;
  return (
    <div className="tablewrap"><table>
      <thead><tr><th scope="col">Question</th><th scope="col">Requirement</th><th scope="col">Client answer / status</th></tr></thead>
      <tbody>{rows.map((c) => (
        <tr key={c.id}>
          <td className="clip"><strong>{c.question}</strong>{c.theme && <div className="sub">{c.theme}</div>}{c.rationale && <div className="sub">Why: {c.rationale}</div>}{c.recommended_position && <div className="sub">Position: {c.recommended_position}</div>}</td>
          <td>{c.req_ref}</td>
          <td style={{ minWidth: 260 }}><form action={updateClarification} className="grid" style={{ gap: 6 }}>
            <input type="hidden" name="id" value={c.id} />
            <label htmlFor={`ca${c.id}`} className="skip">Client answer</label>
            <textarea id={`ca${c.id}`} name="client_answer" rows={2} defaultValue={c.client_answer ?? ''} placeholder="Client answer" />
            <div className="inline"><label htmlFor={`cs${c.id}`} className="skip">Status</label>
              <select id={`cs${c.id}`} name="status" defaultValue={c.status}>{CLARIFICATION_STATUS.map((s) => <option key={s}>{s}</option>)}</select>
              <Submit className="btn ghost" pendingText="…">Save</Submit></div>
          </form></td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

async function Evidence({ tid }) {
  const rows = await query(`select e.*, r.req_ref from evidence e left join requirements r on r.id=e.requirement_id where e.tender_id=$1 order by e.available, e.id`, [tid]);
  if (!rows.length) return <Empty>No evidence items recorded for this tender.</Empty>;
  return (
    <div className="tablewrap"><table>
      <thead><tr><th scope="col">Evidence</th><th scope="col">Kind</th><th scope="col">Requirement</th><th scope="col">Availability</th></tr></thead>
      <tbody>{rows.map((e) => (
        <tr key={e.id}>
          <td className="clip">{e.description}{e.reference && <div className="sub">Ref: {e.reference}</div>}</td>
          <td>{e.kind}</td><td>{e.req_ref}</td>
          <td><form action={toggleEvidence} className="inline"><input type="hidden" name="id" value={e.id} /><input type="hidden" name="available" value={String(!e.available)} />
            <Pill tone={e.available ? 'ok' : 'bad'}>{e.available ? 'Available' : 'Missing'}</Pill>
            <Submit className="btn ghost" pendingText="…">{e.available ? 'Mark missing' : 'Mark available'}</Submit></form></td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

async function Documents({ tid }) {
  const docs = await query('select id, filename, pages, bytes, extractor, n_requirements, uploaded_by, uploaded_at from tender_documents where tender_id=$1 order by uploaded_at desc', [tid]);
  return (
    <>
      <section className="panel"><h2>Upload a tender document</h2><UploadForm tenderId={tid} aiEnabled={Boolean(process.env.ANTHROPIC_API_KEY)} /></section>
      {docs.length === 0 ? <Empty>No documents uploaded yet.</Empty> : (
        <div className="tablewrap"><table>
          <thead><tr><th scope="col">Document</th><th scope="col" className="num">Pages</th><th scope="col">Extracted by</th><th scope="col" className="num">Requirements</th><th scope="col">Uploaded</th></tr></thead>
          <tbody>{docs.map((d) => (
            <tr key={d.id}><td><Link href={`/tenders/${tid}/documents/${d.id}`}>{d.filename}</Link><div className="sub">{Math.round(d.bytes / 1024)} KB</div></td>
              <td className="num">{d.pages}</td><td>{d.extractor === 'rules' ? 'Rules' : d.extractor}</td><td className="num">{d.n_requirements}</td>
              <td>{fmtDate(d.uploaded_at)}<div className="sub">{d.uploaded_by}</div></td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
