import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../public/match.js';

import { PROFILES } from '../public/profiles.js';

const basics = (o = {}) => ({ minRent: 0, maxRent: 6000, areas: ['Any area'], moveIn: 'flexible', ...o });
const person = (o = {}) => ({
  id: 'x', name: 'Test', area: 'Florentin', rent: 3000, moveIn: '2027-02',
  oz: { cleanliness: 4, guests: 4, noise: 4, space: 4 },
  ...o
});

// ---------- profile data ----------
test('profiles: about 12, valid fields, ages 21-28, thresholds in range', () => {
  assert.ok(PROFILES.length >= 10 && PROFILES.length <= 14);
  const ids = new Set();
  for (const p of PROFILES) {
    assert.ok(!ids.has(p.id)); ids.add(p.id);
    assert.ok(p.age >= 21 && p.age <= 28, p.name);
    assert.ok(M.AREAS.includes(p.area), p.area);
    assert.match(p.moveIn, /^\d{4}-\d{2}$/);
    for (const t of M.TOPICS) assert.ok(p.oz[t] >= 1 && p.oz[t] <= 9, p.name + ' ' + t);
  }
  assert.ok(new Set(PROFILES.map((p) => p.gender)).size >= 2);
});

test('budget bands are ordered and cover every profile rent', () => {
  for (let i = 1; i < M.BUDGETS.length; i++) assert.ok(M.BUDGETS[i].max > M.BUDGETS[i - 1].max);
  for (const p of PROFILES) assert.ok(p.rent <= M.BUDGETS[M.BUDGETS.length - 1].max);
});

// ---------- filters ----------
test('filters: rent, area, move-in within 2 months', () => {
  const p = person();
  assert.equal(M.filterProfiles(basics(), [p]).length, 1);
  assert.equal(M.filterProfiles(basics({ maxRent: 2999 }), [p]).length, 0);
  assert.equal(M.filterProfiles(basics({ areas: ['Jaffa'] }), [p]).length, 0);
  assert.equal(M.filterProfiles(basics({ areas: ['Jaffa', 'Florentin'] }), [p]).length, 1);
  assert.equal(M.filterProfiles(basics({ moveIn: '2027-03' }), [p]).length, 1);
  assert.equal(M.filterProfiles(basics({ moveIn: '2027-04' }), [p]).length, 1);
  assert.equal(M.filterProfiles(basics({ moveIn: '2027-05' }), [p]).length, 0);
  assert.equal(M.filterProfiles(basics({ moveIn: '2026-12' }), [p]).length, 1);
});

test('suggestLoosen names the filter that frees the most people', () => {
  const ps = [person({ id: 'a', area: 'Jaffa' }), person({ id: 'b', area: 'Bavli' }), person({ id: 'c', rent: 9000 })];
  const s = M.suggestLoosen(basics({ areas: ['Florentin'], maxRent: 4000 }), ps);
  assert.equal(s.key, 'area');
  assert.equal(s.count, 2);
  const r = M.suggestLoosen(basics({ maxRent: 4000 }), ps);
  assert.deepEqual([r.key, r.rent], ['rent', 9000]);
  assert.match(M.loosenText(r), /₪9,000/);
});

// ---------- Oz threshold search ----------
test('search: starts mid-scale and finds every threshold in 3-4 answers', () => {
  for (let t = 1; t <= 9; t++) {
    const s = M.newSearch();
    assert.equal(M.searchNext(s), 5);
    let n = 0;
    while (!M.searchDone(s)) {
      const level = M.searchNext(s);
      M.searchAnswer(s, level, level >= t);
      n++;
    }
    assert.equal(s.lo, t, 'threshold ' + t);
    assert.ok(n >= 3 && n <= 4, `t=${t} took ${n}`);
  }
});

test('search: inconsistent answers stay in range', () => {
  const s = M.newSearch();
  M.searchAnswer(s, 5, true);
  M.searchAnswer(s, 3, false);
  M.searchAnswer(s, 4, true);
  M.searchAnswer(s, 4, false); // contradicts
  assert.ok(s.lo >= 1 && s.lo <= 9 && s.lo === s.hi);
});

function seeded(seed) {
  let x = seed;
  return () => ((x = (x * 16807) % 2147483647) / 2147483647);
}

test('plan: at most 17 answers, interleaved topics, one repeat of an earlier scene', () => {
  for (let seed = 1; seed < 200; seed++) {
    const truth = { cleanliness: (seed % 9) + 1, guests: ((seed * 3) % 9) + 1, noise: ((seed * 5) % 9) + 1, space: ((seed * 7) % 9) + 1 };
    const plan = M.newPlan(seeded(seed));
    let q;
    while ((q = M.planNext(plan))) M.planAnswer(plan, q.level >= truth[q.topic]);
    assert.ok(plan.answers.length <= 17 && plan.answers.length >= 13);
    assert.deepEqual(M.planThresholds(plan), truth);
    // first four questions cover all four topics
    assert.equal(new Set(plan.answers.slice(0, 4).map((a) => a.topic)).size, 4);
    const reps = plan.answers.filter((a) => a.repeat);
    assert.equal(reps.length, 1);
    assert.equal(plan.answers[plan.answers.length - 1].repeat, true);
    const c = M.planConsistency(plan);
    assert.equal(c.same, true);
  }
});

test('plan: a changed repeat answer is recorded and does not change the threshold', () => {
  const plan = M.newPlan(seeded(3));
  let q;
  while ((q = M.planNext(plan))) M.planAnswer(plan, q.repeat ? !plan.answers[plan.repeatOf].bothers : q.level >= 4);
  assert.equal(M.planConsistency(plan).same, false);
  for (const t of M.TOPICS) assert.equal(M.planThresholds(plan)[t], 4);
});

test('plan survives JSON round-trip (stored in localStorage)', () => {
  let plan = M.newPlan(seeded(9));
  for (let i = 0; i < 5; i++) { M.planAnswer(plan, i % 2 === 0); plan = JSON.parse(JSON.stringify(plan)); }
  assert.equal(plan.answers.length, 5);
});

// ---------- Oz matching ----------
test('oz: match % = 100 - average gap as a share of 8', () => {
  const p = person();
  assert.equal(M.ozMatch({ cleanliness: 4, guests: 4, noise: 4, space: 4 }, p).pct, 100);
  // gaps 1,2,3,0 -> avg 1.5 -> 100 - 18.75 = 81.25 -> 81
  const m = M.ozMatch({ cleanliness: 5, guests: 6, noise: 1, space: 4 }, p);
  assert.equal(m.pct, 81);
  assert.equal(m.hidden, false);
  assert.equal(m.talk, 'Noise: Test is bothered later than you (3 levels apart).');
  assert.equal(m.closeOn, 'Close on: mess in the kitchen, things in the living room.');
});

test('oz: a gap of 4 or more on any topic hides the person', () => {
  const p = person();
  assert.equal(M.ozMatch({ cleanliness: 8, guests: 4, noise: 4, space: 4 }, p).hidden, true);
  assert.equal(M.ozMatch({ cleanliness: 7, guests: 4, noise: 4, space: 4 }, p).hidden, false);
  // "never" (9) counts as level 9
  assert.equal(M.ozMatch({ cleanliness: 9, guests: 4, noise: 4, space: 4 }, person({ oz: { cleanliness: 5, guests: 4, noise: 4, space: 4 } })).hidden, true);
  const r = M.rankOz(basics(), { cleanliness: 9, guests: 9, noise: 9, space: 9 }, [p]);
  assert.equal(r.matches.length, 0);
  assert.ok(r.message.length > 0);
});

test('oz: ranking filters on basics, sorts by closeness, deterministic', () => {
  const th = { cleanliness: 5, guests: 5, noise: 5, space: 5 };
  const a = M.rankOz(basics(), th, PROFILES);
  const b = M.rankOz(basics(), th, [...PROFILES].reverse());
  assert.ok(a.matches.length > 0);
  assert.deepEqual(a.matches.map((m) => m.profile.id), b.matches.map((m) => m.profile.id));
  for (let i = 1; i < a.matches.length; i++) assert.ok(a.matches[i - 1].pct >= a.matches[i].pct);
  for (const m of a.matches) assert.ok(m.gaps.every((g) => g.gap < 4));
  const none = M.rankOz(basics({ areas: ['Rothschild'] }), th, PROFILES);
  assert.equal(none.matches.length, 0);
  assert.equal(none.loosen.key, 'area');
});
