import { ASSESSMENTS, DECISION, human } from '@/lib/labels';

export function Pill({ tone = 'muted', children }) {
  return <span className={`pill ${tone}`}>{children}</span>;
}

export function Assessment({ value }) {
  const a = ASSESSMENTS[value] ?? { label: human(value), tone: 'muted' };
  return <Pill tone={a.tone}>{a.label}</Pill>;
}

export function Decision({ value, large }) {
  const d = DECISION[value];
  return <span className={`pill ${large ? 'decision ' : ''}${d.tone}`}>{d.label}</span>;
}

export function Kpi({ label, value, note, tone }) {
  return (
    <div className={`kpi ${tone ?? ''}`}>
      <div className="l">{label}</div>
      <div className="v">{value ?? '—'}</div>
      {note && <div className="n">{note}</div>}
    </div>
  );
}

// Stacked bar of assessment counts: { compliant: n, ... }
export function AssessmentBar({ counts }) {
  const order = ['compliant', 'partially_compliant', 'non_compliant', 'to_be_clarified', 'insufficient_evidence'];
  const total = order.reduce((s, k) => s + (counts[k] ?? 0), 0);
  if (!total) return <span className="sub">No requirements</span>;
  const label = order.filter((k) => counts[k]).map((k) => `${ASSESSMENTS[k].label}: ${counts[k]}`).join(', ');
  return (
    <div className="bar" role="img" aria-label={label} title={label}>
      {order.map((k) => counts[k] ? <span key={k} className={`s-${ASSESSMENTS[k].tone}`} style={{ width: `${(counts[k] / total) * 100}%` }} /> : null)}
    </div>
  );
}

export function Legend() {
  return (
    <div className="legend" aria-hidden="true">
      {['compliant', 'partially_compliant', 'non_compliant', 'to_be_clarified', 'insufficient_evidence'].map((k) => (
        <span key={k}><i className={`s-${ASSESSMENTS[k].tone}`} />{ASSESSMENTS[k].label}</span>
      ))}
    </div>
  );
}

export function ScoreBlock({ s }) {
  return (
    <div>
      <div className="score">{s.score == null ? '—' : `${s.score}%`}</div>
      <div className="sub">compliance on {s.assessed}/{s.total} assessed ({s.coverage ?? 0}% coverage)</div>
    </div>
  );
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>;
}
