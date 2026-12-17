'use server';
import { createHash } from 'node:crypto';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { query, one, tx } from '@/lib/db';
import { login, logout, requireUser, audit } from '@/lib/auth';
import { parseDocument, extractRequirements } from '@/lib/extract';
import { ASSESSMENTS, TENDER_STATUS, TENDER_KINDS, ACTION_STATUS, CLARIFICATION_STATUS, ALERT_STATUS } from '@/lib/labels';

const str = (fd, k, max = 4000) => {
  const v = String(fd.get(k) ?? '').trim();
  return v ? v.slice(0, max) : null;
};
const id = (fd, k = 'id') => {
  const n = Number(fd.get(k));
  if (!Number.isSafeInteger(n) || n <= 0) throw new Error('Invalid id');
  return n;
};
const oneOf = (v, allowed) => {
  if (!allowed.includes(v)) throw new Error('Invalid value');
  return v;
};

export async function loginAction(_prev, fd) {
  const ok = await login(str(fd, 'username', 200) ?? '', String(fd.get('password') ?? ''));
  if (!ok) return { error: 'Wrong username or password.' };
  redirect('/');
}

export async function logoutAction() {
  await logout();
  redirect('/login');
}

export async function createTender(_prev, fd) {
  const user = await requireUser();
  const ref = str(fd, 'ref', 100);
  const title = str(fd, 'title', 500);
  const values = Object.fromEntries([...fd.entries()].filter(([k]) => !k.startsWith('$')));
  if (!ref || !title) return { error: 'Reference and title are required.', values, ts: Date.now() };
  const kind = oneOf(str(fd, 'kind') ?? 'AO', TENDER_KINDS);
  const row = await one(
    `insert into tenders (ref, title, client, country, kind, scope, deadline, clarification_deadline)
     values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (ref) do nothing returning id`,
    [ref, title, str(fd, 'client', 300), str(fd, 'country', 100), kind, str(fd, 'scope'), str(fd, 'deadline', 10), str(fd, 'clarification_deadline', 10)],
  );
  if (!row) return { error: `A tender with reference "${ref}" already exists.`, values, ts: Date.now() };
  await audit(user, 'create', 'tender', row.id, { ref });
  redirect(`/tenders/${row.id}?tab=documents`);
}

export async function updateTenderStatus(fd) {
  const user = await requireUser();
  const tid = id(fd);
  const status = oneOf(str(fd, 'status'), TENDER_STATUS);
  await query('update tenders set status=$2, updated_at=now() where id=$1', [tid, status]);
  await audit(user, 'update_status', 'tender', tid, { status });
  revalidatePath(`/tenders/${tid}`);
}

export async function updateRequirement(fd) {
  const user = await requireUser();
  const rid = id(fd);
  const assessment = oneOf(str(fd, 'assessment'), Object.keys(ASSESSMENTS));
  const row = await one(
    `update requirements set assessment=$2, gap=$3, mitigation=$4, owner=$5, evidence=$6, needs_reassessment=false
     where id=$1 returning tender_id`,
    [rid, assessment, str(fd, 'gap'), str(fd, 'mitigation'), str(fd, 'owner', 200), str(fd, 'evidence')],
  );
  if (!row) throw new Error('Requirement not found');
  await audit(user, 'assess', 'requirement', rid, { assessment });
  revalidatePath(`/tenders/${row.tender_id}`);
}

export async function setRequirementScope(fd) {
  const user = await requireUser();
  const rid = id(fd);
  const inScope = fd.get('in_scope') === 'true';
  const row = await one('update requirements set in_scope=$2 where id=$1 returning tender_id', [rid, inScope]);
  await audit(user, inScope ? 'include' : 'exclude', 'requirement', rid);
  revalidatePath(`/tenders/${row.tender_id}`);
}

export async function createAction(fd) {
  const user = await requireUser();
  const rid = id(fd, 'requirement_id');
  const action = str(fd, 'action');
  if (!action) throw new Error('Action is required');
  const req = await one('select tender_id, coalesce(gap, left(text, 300)) gap from requirements where id=$1', [rid]);
  const row = await one(
    `insert into actions (tender_id, requirement_id, gap, action, responsible_role, timeline, phase, pre_award_mandatory)
     values ($1,$2,$3,$4,$5,$6,'1_pre_submission',$7) returning id`,
    [req.tender_id, rid, req.gap, action, str(fd, 'responsible_role', 200), str(fd, 'timeline', 200), fd.get('pre_award') === 'on'],
  );
  await audit(user, 'create', 'action', row.id, { requirement_id: rid });
  revalidatePath(`/tenders/${req.tender_id}`);
}

export async function createClarification(fd) {
  const user = await requireUser();
  const rid = id(fd, 'requirement_id');
  const question = str(fd, 'question');
  if (!question) throw new Error('Question is required');
  const req = await one('select tender_id from requirements where id=$1', [rid]);
  const row = await one(
    `insert into clarifications (tender_id, requirement_id, question) values ($1,$2,$3) returning id`,
    [req.tender_id, rid, question],
  );
  await audit(user, 'create', 'clarification', row.id, { requirement_id: rid });
  revalidatePath(`/tenders/${req.tender_id}`);
}

export async function updateActionStatus(fd) {
  const user = await requireUser();
  const aid = id(fd);
  const status = oneOf(str(fd, 'status'), ACTION_STATUS);
  const row = await one('update actions set status=$2 where id=$1 returning tender_id', [aid, status]);
  await audit(user, 'update_status', 'action', aid, { status });
  revalidatePath(`/tenders/${row.tender_id}`);
  revalidatePath('/remediation');
}

export async function updateClarification(fd) {
  const user = await requireUser();
  const cid = id(fd);
  const status = oneOf(str(fd, 'status'), CLARIFICATION_STATUS);
  const row = await one(
    'update clarifications set status=$2, client_answer=coalesce($3, client_answer) where id=$1 returning tender_id',
    [cid, status, str(fd, 'client_answer')],
  );
  await audit(user, 'update', 'clarification', cid, { status });
  revalidatePath(`/tenders/${row.tender_id}`);
}

export async function toggleEvidence(fd) {
  const user = await requireUser();
  const eid = id(fd);
  const available = fd.get('available') === 'true';
  const row = await one(
    'update evidence set available=$2, reference=coalesce($3, reference) where id=$1 returning tender_id',
    [eid, available, str(fd, 'reference', 500)],
  );
  await audit(user, 'update', 'evidence', eid, { available });
  revalidatePath(`/tenders/${row.tender_id}`);
}

export async function updateAlertStatus(fd) {
  const user = await requireUser();
  const aid = id(fd);
  const status = oneOf(str(fd, 'status'), ALERT_STATUS);
  await query('update reg_alerts set status=$2 where id=$1', [aid, status]);
  await audit(user, 'update_status', 'reg_alert', aid, { status });
  revalidatePath('/alerts');
}

const MAX_UPLOAD = 40 * 1024 * 1024;

export async function uploadDocument(_prev, fd) {
  const user = await requireUser();
  const tid = id(fd, 'tender_id');
  const file = fd.get('file');
  if (!file || typeof file === 'string' || !file.size) return { error: 'Choose a file to upload.' };
  if (file.size > MAX_UPLOAD) return { error: 'File is larger than 40 MB.' };
  const filename = file.name.replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(0, 200);
  const buffer = Buffer.from(await file.arrayBuffer());
  const sha256 = createHash('sha256').update(buffer).digest('hex');
  if (await one('select 1 from tender_documents where tender_id=$1 and sha256=$2', [tid, sha256])) {
    return { error: 'This exact file was already uploaded to this tender.' };
  }
  let pages, result;
  try {
    pages = await parseDocument(buffer, filename);
    result = await extractRequirements(pages);
  } catch (err) {
    console.error('upload failed', err);
    return { error: err.message || 'Could not read this document.' };
  }
  const offsets = [];
  let pos = 0;
  for (const p of pages) { offsets.push(pos); pos += p.length + 2; }
  const docLabel = filename.replace(/\.[^.]+$/, '');
  const n = await tx(async (q) => {
    const [doc] = await q(
      `insert into tender_documents (tender_id, filename, sha256, bytes, pages, text_content, page_offsets, extractor, uploaded_by)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
      [tid, filename, sha256, buffer.length, pages.length, pages.join('\n\n'), offsets, result.extractor, user.username],
    );
    const [{ n: start }] = await q(`select count(*)::int n from requirements where tender_id=$1 and req_ref like 'AUTO-%'`, [tid]);
    let i = start;
    for (const r of result.requirements) {
      i += 1;
      await q(
        `insert into requirements (tender_id, req_ref, text, category, in_scope, classes, req_type, priority, doc, page, section, ambiguity,
                                   cyber_obligation, safety_obligation)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [tid, `AUTO-${String(i).padStart(3, '0')}`, r.text, r.category, r.category !== 'other', r.classes, r.req_type, r.priority,
         docLabel, r.page ? String(r.page) : null, r.section, r.ambiguity,
         r.category.includes('cyber'), r.category.includes('safety')],
      );
    }
    await q('update tender_documents set n_requirements=$2 where id=$1', [doc.id, result.requirements.length]);
    await q(`update tenders set source_files = array_append(coalesce(source_files,'{}'), $2), updated_at=now() where id=$1`, [tid, filename]);
    return result.requirements.length;
  });
  await audit(user, 'upload', 'tender', tid, { filename, sha256, extractor: result.extractor, requirements: n });
  revalidatePath(`/tenders/${tid}`);
  return { ok: `${filename}: ${pages.length} page(s) read, ${n} requirement(s) extracted (${result.extractor === 'rules' ? 'rule-based' : 'AI'}). Review them in the matrix.` };
}
