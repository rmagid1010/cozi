import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCodes, codeAllowed, validBatch, summarize } from '../src/worker.js';

const batch = (o = {}) => ({
  batch: 'b0000000-1', session: 's0000000-1', code: 'TLV1', version: '0.2.0', step: 'seq',
  fields: [['seq', '6'], ['survey_version', 'seq:1']], ...o
});

test('invite codes: parsed from the secret, empty means any code', () => {
  const codes = parseCodes(' tlv1, TLV2=ryan ,,');
  assert.deepEqual([...codes], ['TLV1', 'TLV2']);
  assert.ok(codeAllowed('tlv1', codes));
  assert.ok(!codeAllowed('NOPE', codes));
  assert.ok(codeAllowed('ANYTHING', parseCodes(undefined)));
});

test('validBatch accepts a normal batch and rejects bad input', () => {
  const none = new Set();
  assert.equal(validBatch(batch(), none), null);
  assert.equal(validBatch(batch(), new Set(['OTHER'])), 'unknown code');
  assert.equal(validBatch(null, none), 'bad body');
  assert.equal(validBatch(batch({ session: 'x' }), none), 'bad session');
  assert.equal(validBatch(batch({ version: 'v1' }), none), 'bad version');
  assert.equal(validBatch(batch({ step: 'DROP TABLE' }), none), 'bad step');
  assert.equal(validBatch(batch({ fields: [] }), none), 'bad fields');
  assert.equal(validBatch(batch({ fields: [['Bad-Name', '1']] }), none), 'bad field name');
  assert.equal(validBatch(batch({ fields: [['ok', 'x'.repeat(2001)]] }), none), 'value too long');
  assert.equal(validBatch(batch({ fields: Array.from({ length: 81 }, (_, i) => ['f' + i, '1']) }), none), 'bad fields');
});

test('summarize: funnel, picture change, UMUX-Lite, NPS, meet, consistency', () => {
  const rows = [];
  const add = (sid, step, f) => { for (const [k, v] of Object.entries(f)) rows.push({ session_id: sid, step, field: k, value: String(v) }); };
  add('a', 'start', { consent: 'yes' });
  add('a', 'swipe', { consistency_same: 'yes' });
  add('a', 'seq', { seq: 6 });
  add('a', 'matches', { picture_before: 2 });
  add('a', 'picture_after', { picture_after: 4 });
  add('a', 'meet', { meet: 'yes', csat_match: 5 });
  add('a', 'end', { umux_capabilities: 7, umux_ease: 7, nps: 10 });
  add('a', 'open', { total_ms: 300000 });
  add('b', 'start', { consent: 'yes' });
  add('b', 'swipe', { consistency_same: 'no' });
  add('b', 'seq', { seq: 4 });
  add('b', 'matches', { picture_before: 3 });
  add('b', 'picture_after', { picture_after: 3 });
  add('b', 'meet', { meet: 'no', csat_match: 2 });
  add('b', 'end', { umux_capabilities: 1, umux_ease: 1, nps: 3 });
  add('c', 'start', { consent: 'yes' });
  const s = summarize(rows);
  assert.equal(s.sessions, 3);
  assert.equal(s.funnel.start, 3);
  assert.equal(s.funnel.end, 2);
  assert.equal(s.completion_rate_pct, 67);
  assert.equal(s.seq_mean_1_to_7, 5);
  assert.equal(s.picture_change_mean, 1);
  assert.equal(s.picture_improved_pct, 50);
  assert.equal(s.meet_yes_pct, 50);
  assert.equal(s.csat_satisfied_pct, 50);
  assert.equal(s.umux_lite_mean_0_to_100, 50);
  assert.equal(s.nps, 0);
  assert.equal(s.nps_responses, 2);
  assert.equal(s.swipe_consistency_pct, 50);
  assert.equal(s.median_minutes, 5);
});

test('summarize: no rows gives empty scores, not errors', () => {
  const s = summarize([]);
  assert.equal(s.sessions, 0);
  assert.equal(s.nps, null);
  assert.equal(s.completion_rate_pct, null);
});

test('without a database (preview links), saves answer 503 and invites still work', async () => {
  const { default: worker } = await import('../src/worker.js');
  const env = { SAVES: 'open', EXPORT_SECRET: 'k', ASSETS: { fetch: () => new Response('asset') } };
  const save = await worker.fetch(new Request('https://x/api/save', { method: 'POST', body: JSON.stringify(batch()) }), env);
  assert.equal(save.status, 503);
  const invite = await worker.fetch(new Request('https://x/api/invite?code=ANY'), env);
  assert.equal(invite.status, 200);
  const summary = await worker.fetch(new Request('https://x/api/summary', { headers: { authorization: 'Bearer k' } }), env);
  assert.equal(summary.status, 503);
});

test('saving is closed unless SAVES is "open": answers 200 and never touches the database', async () => {
  const { default: worker } = await import('../src/worker.js');
  const DB = new Proxy({}, { get() { throw new Error('database was used'); } });
  for (const SAVES of [undefined, '', 'closed']) {
    const res = await worker.fetch(new Request('https://x/api/save', { method: 'POST', body: JSON.stringify(batch()) }), { SAVES, DB });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, saved: false });
  }
});
