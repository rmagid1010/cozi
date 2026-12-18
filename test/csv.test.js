import test from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, toCSV } from '../public/csv.js';

test('csv escapes quotes, commas, newlines and formulas', () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(csvCell(null), '');
  assert.equal(toCSV(['a', 'b'], [{ a: 1, b: 'x\ny' }]), 'a,b\r\n1,"x\ny"\r\n');
});
