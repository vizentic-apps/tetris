// Deterministic compliance scoring. No AI involved.
// Score = weighted mean over ASSESSED requirements only; coverage is reported next to it.
// "Not assessed" (insufficient evidence, to be clarified) is never counted as compliant.

export const ASSESSMENT_VALUE = {
  compliant: 1,
  partially_compliant: 0.5,
  non_compliant: 0,
};
export const NOT_ASSESSED = new Set(['insufficient_evidence', 'to_be_clarified']);
export const PRIORITY_WEIGHT = { must: 3, should: 2, could: 1 };

const weightOf = (r) => PRIORITY_WEIGHT[r.priority] ?? (r.req_type === 'mandatory' ? 3 : 1);

export function score(requirements) {
  const inScope = requirements.filter((r) => r.in_scope !== false && r.assessment !== 'not_applicable');
  const assessed = inScope.filter((r) => r.assessment in ASSESSMENT_VALUE);
  const w = assessed.reduce((s, r) => s + weightOf(r), 0);
  const v = assessed.reduce((s, r) => s + weightOf(r) * ASSESSMENT_VALUE[r.assessment], 0);
  return {
    score: w ? Math.round((v / w) * 100) : null,
    coverage: inScope.length ? Math.round((assessed.length / inScope.length) * 100) : null,
    assessed: assessed.length,
    total: inScope.length,
    notAssessed: inScope.filter((r) => NOT_ASSESSED.has(r.assessment)).length,
  };
}

// Blocking rule: a mandatory requirement confirmed non-compliant can't be offset by other scores.
export function decision(requirements) {
  const inScope = requirements.filter((r) => r.in_scope !== false);
  const blocking = inScope.filter((r) => r.req_type === 'mandatory' && r.assessment === 'non_compliant');
  if (blocking.length) return { decision: 'NO_GO', blocking };
  const open = inScope.filter((r) => NOT_ASSESSED.has(r.assessment));
  if (open.length) return { decision: 'REVIEW', blocking: [], open };
  return { decision: inScope.length ? 'GO' : 'REVIEW', blocking: [], open: [] };
}
