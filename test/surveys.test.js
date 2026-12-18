import test from 'node:test';
import assert from 'node:assert/strict';
import { SURVEYS, umuxLite, umuxLiteSus, npsScore } from '../public/surveys.js';

test('surveys: unique ids, names the Worker accepts, sane scales', () => {
  const ids = new Set();
  for (const [key, s] of Object.entries(SURVEYS)) {
    assert.ok(Number.isInteger(s.version) && s.version >= 1, key);
    for (const q of s.questions) {
      assert.ok(!ids.has(q.id), 'duplicate ' + q.id); ids.add(q.id);
      assert.match(q.id, /^[a-z0-9_]{1,48}$/);
      assert.ok(['scale', 'choice', 'text'].includes(q.type));
      assert.ok(q.text.length > 5);
      if (q.type === 'scale') assert.ok(q.max > q.min && q.low && q.high, q.id);
      if (q.type === 'choice') assert.ok(q.options.length >= 2, q.id);
      if (q.type === 'text') assert.ok(!q.required, 'free text should stay optional: ' + q.id);
    }
  }
  for (const id of ['seq', 'picture_before', 'picture_after', 'csat_match', 'umux_capabilities', 'umux_ease', 'nps']) assert.ok(ids.has(id), id);
});

test('UMUX-Lite and NPS formulas', () => {
  assert.equal(umuxLite(7, 7), 100);
  assert.equal(umuxLite(1, 1), 0);
  assert.equal(umuxLite(4, 4), 50);
  assert.equal(Math.round(umuxLiteSus(7, 7) * 10) / 10, 87.9);
  assert.equal(npsScore([]), null);
  assert.equal(npsScore([10, 9, 8, 7, 6]), 20);
  assert.equal(npsScore([0, 0, 10]), -33);
});
