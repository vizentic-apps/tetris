import { test } from 'node:test';
import assert from 'node:assert/strict';
import { score, decision } from './scoring.js';

const r = (assessment, extra = {}) => ({ assessment, req_type: 'mandatory', priority: 'must', in_scope: true, ...extra });

test('not-assessed requirements are excluded from the score but lower coverage', () => {
  const s = score([r('compliant'), r('insufficient_evidence'), r('to_be_clarified'), r('not_applicable')]);
  assert.equal(s.score, 100);
  assert.equal(s.coverage, 33);
  assert.equal(s.notAssessed, 2);
});

test('weights by priority', () => {
  const s = score([r('compliant', { priority: 'must' }), r('non_compliant', { priority: 'could' })]);
  assert.equal(s.score, 75);
});

test('empty set has no score', () => {
  assert.equal(score([]).score, null);
});

test('mandatory non-compliance is blocking', () => {
  const d = decision([r('compliant'), r('non_compliant')]);
  assert.equal(d.decision, 'NO_GO');
  assert.equal(d.blocking.length, 1);
});

test('optional non-compliance is not blocking; open items force review', () => {
  assert.equal(decision([r('non_compliant', { req_type: 'optional' }), r('compliant')]).decision, 'GO');
  assert.equal(decision([r('compliant'), r('to_be_clarified')]).decision, 'REVIEW');
});
