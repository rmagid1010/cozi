import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../public/match.js';

import { PROFILES } from '../public/profiles.js';

const basics = (o = {}) => ({ minRent: 0, maxRent: 6000, areas: ['Any area'], moveIn: 'flexible', ...o });
const habits = (o = {}) => ({ bedtime: 24, quiet: 1, guests: 1, dishes: 1, shabbat: null, ...o });
const person = (o = {}) => ({
  id: 'x', name: 'Test', area: 'Florentin', rent: 3000, moveIn: '2027-02', smokes: false, smokingOk: true, pets: false, petsOk: true, kitchen: 'happy',
  ryan: { bedtime: 24, quiet: 1, guests: 1, dishes: 1, shabbat: 1 },
  oz: { cleanliness: 4, guests: 4, noise: 4, space: 4 },
  ...o
});

// ---------- profile data ----------
test('profiles: about 12, valid fields, ages 21-28, choices and thresholds in range', () => {
  assert.ok(PROFILES.length >= 10 && PROFILES.length <= 14);
  const ids = new Set();
  for (const p of PROFILES) {
    assert.ok(!ids.has(p.id)); ids.add(p.id);
    assert.ok(p.age >= 21 && p.age <= 28, p.name);
    assert.ok(M.AREAS.includes(p.area), p.area);
    assert.ok(['need', 'happy', 'not'].includes(p.kitchen));
    for (const t of M.TOPICS) assert.ok(p.oz[t] >= 1 && p.oz[t] <= 9, p.name + ' ' + t);
    for (const k of ['morning', 'evening', 'night', 'kitchen', 'guests', 'weekend']) assert.ok(p.day[k].length > 10);
    assert.ok([0, 1, 2].includes(p.playOut) && p.playOutWhy.length > 5);
    if (p.pets) assert.ok(['cat', 'dog'].includes(p.pet), p.name);
  }
  assert.ok(new Set(PROFILES.map((p) => p.gender)).size >= 2);
});

test('profiles: thresholds agree with stated habits', () => {
  // dishes / guests / quiet on 0..2 should map to the matching scene thresholds
  const band = { 0: [1, 3], 1: [3, 6], 2: [6, 9] };
  for (const p of PROFILES) {
    const check = (h, t) => assert.ok(p.oz[t] >= band[p.ryan[h]][0] && p.oz[t] <= band[p.ryan[h]][1], `${p.name} ${h}=${p.ryan[h]} vs ${t}=${p.oz[t]}`);
    check('dishes', 'cleanliness');
    check('guests', 'guests');
    check('quiet', 'noise');
  }
});

// ---------- filters ----------
test('filters: rent, area, move-in, smoking, pets, kosher', () => {
  const p = person();
  assert.equal(M.filterProfiles(basics(), [p]).length, 1);
  assert.equal(M.filterProfiles(basics({ maxRent: 2999 }), [p]).length, 0);
  assert.equal(M.filterProfiles(basics({ areas: ['Jaffa'] }), [p]).length, 0);
  assert.equal(M.filterProfiles(basics({ areas: ['Jaffa', 'Florentin'] }), [p]).length, 1);
  assert.equal(M.filterProfiles(basics({ moveIn: '2027-03' }), [p]).length, 1);
  assert.equal(M.filterProfiles(basics({ moveIn: '2027-04' }), [p]).length, 1);
  assert.equal(M.filterProfiles(basics({ moveIn: '2027-05' }), [p]).length, 0);
  assert.equal(M.filterProfiles(basics({ smokes: true }), [person({ smokingOk: false })]).length, 0);
  assert.equal(M.filterProfiles(basics({ pets: true }), [person({ petsOk: false })]).length, 0);
  assert.equal(M.filterProfiles(basics({ kitchen: 'need' }), [person({ kitchen: 'not' })]).length, 0);
  assert.equal(M.filterProfiles(basics({ kitchen: 'need' }), [person({ kitchen: 'happy' })]).length, 1);
  assert.equal(M.filterProfiles(basics({ kitchen: null }), [person({ kitchen: 'not' })]).length, 1);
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

// ---------- Ryan matching ----------
test('ryan: line-up works from budget, area and move-in alone', () => {
  const r = M.rankRyan(basics(), null, [], PROFILES);
  assert.equal(r.matches.length, PROFILES.length); // flexible, any area, high budget: everyone
  for (const m of r.matches) {
    assert.match(m.matchOn, /^Match: /);
    assert.match(m.talk, /^Talk about: /);
    assert.equal(m.asks.length, 3);
  }
  // budget band and move-in distance change the %
  const p = person({ rent: 2800, moveIn: '2027-03' });
  assert.equal(M.ryanMatch(basics({ minRent: 3000, maxRent: 3500, moveIn: '2027-03' }), null, p).pct, 90);
  assert.equal(M.ryanMatch(basics({ moveIn: '2027-01' }), null, p).pct, 75);
  assert.equal(M.ryanMatch(basics(), null, p).pct, 100);
});

test('ryan: before fine-tuning, talk about what stands out about the person', () => {
  const cat = person({ pets: true, pet: 'cat' });
  assert.equal(M.ryanMatch(basics(), null, cat).talk, 'Talk about: the cat');
  const party = person({ ryan: { bedtime: 25, quiet: 2, guests: 2, dishes: 1, shabbat: 2 } });
  assert.equal(M.ryanMatch(basics(), null, party).talk, 'Talk about: guests');
});

test('ryan: fine-tuning re-ranks and explanations come from the comparison', () => {
  const p = person({ name: 'Noa', ryan: { bedtime: 26, quiet: 1, guests: 2, dishes: 1, shabbat: 2 } });
  const m = M.ryanMatch(basics(), { bedtime: 23, quiet: 1, guests: 0 }, p);
  assert.equal(m.matchOn, 'Match: a mix of quiet and social, budget');
  assert.equal(m.talk, 'Talk about: bedtime');
  assert.equal(m.asks[0], 'What time does the flat get quiet on weeknights?');
  assert.ok(m.pct < 100);
  const early = person({ id: 'a', ryan: { bedtime: 23, quiet: 0, guests: 0, dishes: 0, shabbat: 2 } });
  const late = person({ id: 'b', ryan: { bedtime: 26, quiet: 2, guests: 2, dishes: 2, shabbat: 2 } });
  assert.deepEqual(M.rankRyan(basics(), null, [], [late, early]).matches.map((x) => x.profile.id), ['a', 'b']);
  assert.deepEqual(M.rankRyan(basics(), { bedtime: 26, quiet: 2, guests: 2 }, [], [early, late]).matches.map((x) => x.profile.id), ['b', 'a']);
});

test('ryan: skipping kosher or Shabbat never lowers a match', () => {
  const h = { bedtime: 24, quiet: 1, guests: 1, dishes: 1 };
  for (const p of PROFILES) {
    const skipped = M.ryanMatch(basics(), { ...h, shabbat: null, kitchen: null }, p).pct;
    for (const k of ['need', 'happy', 'not']) {
      if (!M.kosherCompatible(k, p.kitchen)) continue;
      for (const sh of [0, 1, 2]) {
        assert.ok(skipped >= M.ryanMatch(M.withFineTune(basics(), { ...h, kitchen: k }), { ...h, shabbat: sh, kitchen: k }, p).pct, p.name);
      }
    }
  }
});

test('ryan: fine-tune filters (smoking, pets, kosher) and deal-breakers', () => {
  assert.equal(M.rankRyan(basics(), { smokes: true }, [], [person({ smokingOk: false })]).matches.length, 0);
  assert.equal(M.rankRyan(basics(), { pets: true }, [], [person({ petsOk: false })]).matches.length, 0);
  assert.equal(M.rankRyan(basics(), { kitchen: 'need' }, [], [person({ kitchen: 'not' })]).matches.length, 0);
  const ps = [person({ id: 'a', pets: true }), person({ id: 'b', smokes: true })];
  const r = M.rankRyan(basics(), {}, ['pets', 'smoking'], ps);
  assert.equal(r.matches.length, 0);
  assert.ok(['db:pets', 'db:smoking'].includes(r.loosen.key));
  assert.match(r.message, /Untick/);
  assert.equal(M.rankRyan(basics(), { dishes: 0 }, ['cleaning'], [person({ ryan: { ...person().ryan, dishes: 2 } })]).matches.length, 0);
  // unanswered questions make their deal-breakers no-ops
  assert.equal(M.rankRyan(basics(), {}, ['shabbat', 'cleaning'], [person()]).matches.length, 1);
});

test('ryan: ranking is deterministic, best first', () => {
  const h = { bedtime: 24, quiet: 1, guests: 1, dishes: 1 };
  const a = M.rankRyan(basics({ moveIn: '2027-02' }), h, [], PROFILES);
  const b = M.rankRyan(basics({ moveIn: '2027-02' }), h, [], [...PROFILES].reverse());
  assert.deepEqual(a.matches.map((m) => m.profile.id), b.matches.map((m) => m.profile.id));
  for (let i = 1; i < a.matches.length; i++) assert.ok(a.matches[i - 1].pct >= a.matches[i].pct);
});

test('ryan: day differences are marked only for answered questions', () => {
  const p = person({ name: 'Noa', smokes: true, ryan: { bedtime: 25, quiet: 2, guests: 1, dishes: 1, shabbat: 1 } });
  const none = M.dayDifferences(basics(), null, p);
  assert.equal(Object.values(none).flat().length, 0);
  const d = M.dayDifferences(basics(), { bedtime: 24, quiet: 1, smokes: false }, p);
  assert.equal(d.night.length, 1);
  assert.equal(d.evening.length, 1);
  assert.equal(d.morning.length, 1);
  assert.equal(d.kitchen.length, 0);
  assert.equal(d.weekend.length, 0);
  assert.equal(M.diffText({ key: 'kitchen', mine: 'happy', theirs: 'not' }, 'Maya'), 'Kitchen: you are happy to keep kosher, Maya prefers not kosher.');
});

// ---------- threshold search ----------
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
