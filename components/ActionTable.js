import Link from 'next/link';
import { ACTION_STATUS, human } from '@/lib/labels';
import { Pill } from '@/components/ui';
import { Submit } from '@/components/forms';
import { updateActionStatus } from '@/app/actions';

export default function ActionTable({ actions, showTender }) {
  return (
    <div className="tablewrap"><table>
      <thead><tr>{showTender && <th scope="col">Tender</th>}<th scope="col">Phase</th><th scope="col">Action</th><th scope="col">Responsible</th><th scope="col">Verification</th><th scope="col">Status</th></tr></thead>
      <tbody>{actions.map((a) => (
        <tr key={a.id}>
          {showTender && <td><Link href={`/tenders/${a.tender_id}?tab=actions`}>{a.ref}</Link></td>}
          <td>{human(a.phase)}{a.pre_award_mandatory && <div><Pill tone="warn">Before award</Pill></div>}</td>
          <td className="clip"><strong>{a.action}</strong><div className="sub">Gap: {a.gap}</div>{a.req_ref && <div className="sub">Requirement {a.req_ref}</div>}</td>
          <td>{a.responsible_role}<div className="sub">{a.timeline}</div></td>
          <td>{a.verification_method}{a.evidence_required && <div className="sub">{a.evidence_required}</div>}</td>
          <td><form action={updateActionStatus} className="inline"><input type="hidden" name="id" value={a.id} />
            <label htmlFor={`as${a.id}`} className="skip">Status</label>
            <select id={`as${a.id}`} name="status" defaultValue={a.status}>{ACTION_STATUS.map((s) => <option key={s} value={s}>{human(s)}</option>)}</select>
            <Submit className="btn ghost" pendingText="…">Save</Submit></form></td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

