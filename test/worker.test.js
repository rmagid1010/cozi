import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCodes, csvCell, toCSV, validBatch } from '../src/worker.js';

test('parseCodes reads CODE=idea pairs, case-insensitive', () => {
  const m = parseCodes(' ab12=ryan, CD34=OZ ,EF56, ,GH78=bogus');
  assert.equal(m.get('AB12'), 'ryan');
  assert.equal(m.get('CD34'), 'oz');
  assert.equal(m.get('EF56'), 'ryan');
  assert.equal(m.get('GH78'), 'ryan');
  assert.equal(m.size, 4);
  assert.equal(parseCodes(undefined).size, 0);
});

test('csv escapes quotes, commas, newlines and formulas', () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(csvCell(null), '');
  assert.equal(toCSV(['a', 'b'], [{ a: 1, b: 'x\ny' }]), 'a,b\r\n1,"x\ny"\r\n');
});

test('validBatch accepts a good batch and rejects bad ones', () => {
  const codes = parseCodes('AB12=oz');
  const good = { batch: 'b-12345678', session: 's-12345678', code: 'ab12', first: 'oz', idea: 'oz', step: 'swipe', fields: [['threshold_noise', 4]] };
  assert.equal(validBatch(good, codes), null);
  assert.equal(validBatch({ ...good, code: 'nope' }, codes), 'bad code');
  assert.equal(validBatch({ ...good, idea: 'x' }, codes), 'bad idea');
  assert.equal(validBatch({ ...good, fields: [] }, codes), 'bad fields');
  assert.equal(validBatch({ ...good, fields: [['Bad Name', 1]] }, codes), 'bad field name');
  assert.equal(validBatch({ ...good, fields: [['x', 'y'.repeat(3000)]] }, codes), 'value too long');
});
