import { query, one } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { ASSESSMENTS } from '@/lib/labels';

const cell = (v) => {
  let s = Array.isArray(v) ? v.join('; ') : String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // neutralise spreadsheet formulas
  return `"${s.replaceAll('"', '""')}"`;
};

export async function GET(_req, { params }) {
  if (!(await currentUser())) return new Response('Unauthorized', { status: 401 });
  const tid = Number((await params).id);
  const t = Number.isSafeInteger(tid) && await one('select ref from tenders where id=$1', [tid]);
  if (!t) return new Response('Not found', { status: 404 });
  const rows = await query(
    `select r.*, (select string_agg(i.title || coalesce(' — ' || l.clause, ''), ' | ') from requirement_links l join instruments i on i.key=l.instrument_key where l.requirement_id=r.id) basis,
            (select string_agg(e.description || case when e.available then ' (available)' else ' (missing)' end, ' | ') from evidence e where e.requirement_id=r.id) ev
       from requirements r where r.tender_id=$1 order by r.id`, [tid]);
  const head = ['ID', 'Source document', 'Page', 'Section', 'Requirement', 'Category', 'Classes', 'Type', 'Priority', 'In scope', 'Legal / normative basis', 'Assessment', 'Gap', 'Mitigation', 'Evidence', 'Owner', 'Ambiguity'];
  const lines = [head.map(cell).join(',')];
  for (const r of rows) {
    lines.push([r.req_ref, r.doc, r.page, r.section, r.text, r.category, r.classes, r.req_type, r.priority, r.in_scope ? 'yes' : 'no',
      r.basis, ASSESSMENTS[r.assessment]?.label ?? r.assessment, r.gap, r.mitigation, r.ev ?? r.evidence, r.owner, r.ambiguity].map(cell).join(','));
  }
  const name = `${t.ref.replace(/[^\w.-]+/g, '_')}-compliance-matrix.csv`;
  return new Response('\uFEFF' + lines.join('\r\n'), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${name}"` },
  });
}
