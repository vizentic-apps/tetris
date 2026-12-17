export const ASSESSMENTS = {
  compliant: { label: 'Compliant', tone: 'ok' },
  partially_compliant: { label: 'Partial', tone: 'warn' },
  non_compliant: { label: 'Non-compliant', tone: 'bad' },
  to_be_clarified: { label: 'To clarify', tone: 'info' },
  insufficient_evidence: { label: 'Not assessed', tone: 'muted' },
  not_applicable: { label: 'N/A', tone: 'muted' },
};
export const TENDER_STATUS = ['analysing', 'clarifying', 'bid', 'submitted', 'won', 'lost', 'no_bid'];
export const TENDER_KINDS = ['AO', 'RFP', 'RFI', 'RFQ', 'ITT', 'EOI', 'other'];
export const ACTION_STATUS = ['open', 'in_progress', 'done', 'cancelled'];
export const CLARIFICATION_STATUS = ['draft', 'sent', 'answered', 'closed'];
export const ALERT_STATUS = ['new', 'acknowledged', 'reassessed'];
export const SEVERITY_TONE = { critical: 'bad', high: 'bad', medium: 'warn', low: 'ok' };
export const DECISION = {
  GO: { label: 'GO', tone: 'ok' },
  NO_GO: { label: 'NO-GO', tone: 'bad' },
  REVIEW: { label: 'REVIEW', tone: 'warn' },
};
export const human = (s) => (s ? String(s).replace(/^\d_/, '').replaceAll('_', ' ') : '');
export const fmtDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
