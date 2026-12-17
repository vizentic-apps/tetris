'use client';
import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { loginAction, createTender, uploadDocument } from '@/app/actions';
import { TENDER_KINDS } from '@/lib/labels';

export function Submit({ children, pendingText = 'Working…', className = 'btn' }) {
  const { pending } = useFormStatus();
  return <button className={className} type="submit" disabled={pending} aria-busy={pending}>{pending ? pendingText : children}</button>;
}

function Result({ state }) {
  if (state?.error) return <p className="notice bad" role="alert">{state.error}</p>;
  if (state?.ok) return <p className="notice ok" role="status">{state.ok}</p>;
  return null;
}

export function LoginForm() {
  const [state, action] = useActionState(loginAction, null);
  const [username, setUsername] = useState('');
  return (
    <form action={action} className="grid">
      <Result state={state} />
      <div><label htmlFor="u">Username</label><input id="u" name="username" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} /></div>
      <div><label htmlFor="p">Password</label><input id="p" name="password" type="password" autoComplete="current-password" required /></div>
      <Submit pendingText="Signing in…">Sign in</Submit>
    </form>
  );
}

export function TenderForm() {
  const [state, action] = useActionState(createTender, null);
  const v = state?.values ?? {};
  return (
    <form action={action}>
      <Result state={state} />
      <div className="form" key={state?.ts ?? 0}>
        <div><label htmlFor="ref">Reference *</label><input id="ref" name="ref" required maxLength={100} defaultValue={v.ref ?? ""} /></div>
        <div style={{ gridColumn: 'span 2' }}><label htmlFor="title">Title *</label><input id="title" name="title" required maxLength={500} defaultValue={v.title ?? ""} /></div>
        <div><label htmlFor="client">Client</label><input id="client" name="client" defaultValue={v.client ?? ""} /></div>
        <div><label htmlFor="country">Country</label><input id="country" name="country" defaultValue={v.country ?? ""} /></div>
        <div><label htmlFor="kind">Type</label><select id="kind" name="kind" defaultValue={v.kind ?? "AO"}>{TENDER_KINDS.map((k) => <option key={k}>{k}</option>)}</select></div>
        <div><label htmlFor="deadline">Submission deadline</label><input id="deadline" name="deadline" type="date" defaultValue={v.deadline ?? ""} /></div>
        <div><label htmlFor="cdl">Clarification deadline</label><input id="cdl" name="clarification_deadline" type="date" defaultValue={v.clarification_deadline ?? ""} /></div>
        <div style={{ gridColumn: '1 / -1' }}><label htmlFor="scope">Scope</label><textarea id="scope" name="scope" rows={2} defaultValue={v.scope ?? ""} /></div>
        <div><Submit pendingText="Creating…">Create tender</Submit></div>
      </div>
    </form>
  );
}

export function UploadForm({ tenderId, aiEnabled }) {
  const [state, action] = useActionState(uploadDocument, null);
  return (
    <form action={action}>
      <Result state={state} />
      <input type="hidden" name="tender_id" value={tenderId} />
      <div className="form">
        <div style={{ gridColumn: 'span 2' }}>
          <label htmlFor="file">Tender document (PDF, DOCX, TXT · max 40 MB)</label>
          <input id="file" name="file" type="file" accept=".pdf,.docx,.txt,.md" required />
        </div>
        <div><Submit pendingText="Reading and extracting…">Upload and extract</Submit></div>
      </div>
      <p className="sub" style={{ marginTop: 8 }}>
        {aiEnabled
          ? 'Requirements are extracted by Claude with page citations, then checked against the source text. Every extracted item starts as “Not assessed” for human review.'
          : 'AI extraction is off (no ANTHROPIC_API_KEY). Requirements are detected by rules (shall/must/doit/obligatoire…). Every item starts as “Not assessed” for human review.'}
      </p>
    </form>
  );
}
