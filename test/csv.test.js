import test from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, toCSV, firstIdeaFor } from '../public/csv.js';

test('csv escapes quotes, commas, newlines and formulas', () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(csvCell(null), '');
  assert.equal(toCSV(['a', 'b'], [{ a: 1, b: 'x\ny' }]), 'a,b\r\n1,"x\ny"\r\n');
});

test('firstIdeaFor is stable and splits codes', () => {
  assert.equal(firstIdeaFor('TLV1'), firstIdeaFor('TLV1'));
  const ideas = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'].map(firstIdeaFor);
  assert.ok(ideas.includes('ryan') && ideas.includes('oz'));
});
