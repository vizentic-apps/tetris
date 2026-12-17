import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractByRules, classify, highlight } from './rules.js';

test('extracts obligations with page and section, skips plain text', () => {
  const pages = ['4.2.1 Security\nThe Contractor shall enforce MFA for remote access. The building is blue.', 'Le Titulaire doit héberger les journaux au Maroc. Il devrait fournir un SOC 24/7 si nécessaire.'];
  const r = extractByRules(pages);
  assert.equal(r.length, 3);
  assert.equal(r[0].page, 1);
  assert.equal(r[0].section, '4.2.1');
  assert.equal(r[0].req_type, 'mandatory');
  assert.equal(r[0].category, 'cybersecurity');
  assert.equal(r[2].req_type, 'optional');
  assert.match(r[2].ambiguity, /si nécessaire/);
});

test('classifies safety and cyber', () => {
  assert.equal(classify('SL4 consistent with SIL4').category, 'safety_and_cyber');
  assert.equal(classify('The trains shall be painted red').category, 'other');
});

test('highlight tags terms', () => {
  const kinds = highlight('It shall work and should be fast, etc.').filter((p) => p.kind).map((p) => p.kind);
  assert.deepEqual(kinds, ['obligation', 'advisory', 'vague']);
});
