// All matching logic for both ideas. Pure functions, no DOM, so they run
// in the browser and in Node unit tests.

export const AREAS = [
  'Old North', 'New North', 'City Center (Lev HaIr)', 'Rothschild',
  'Kerem HaTeimanim', 'Neve Tzedek', 'Florentin', 'Shapira', 'Jaffa',
  'Montefiore / Sarona', 'Bavli', 'Ramat Aviv', 'Yad Eliyahu', 'Any area'
];
export const ANY_AREA = 'Any area';

// ---------- Shared filters (both ideas) ----------

export function monthDiff(a, b) {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return (ya - yb) * 12 + (ma - mb);
}

export function formatMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return names[m - 1] + ' ' + y;
}

// Kitchen: 'need' | 'happy' | 'not' | null (skipped). Skipped never excludes.
export function kosherCompatible(a, b) {
  if (!a || !b) return true;
  return !((a === 'need' && b === 'not') || (a === 'not' && b === 'need'));
}

// Each basic filter. Key order is the order used when suggesting what to loosen.
export const BASIC_FILTERS = {
  area: (b, p) => b.areas.includes(ANY_AREA) || b.areas.includes(p.area),
  rent: (b, p) => p.rent <= b.maxRent,
  moveIn: (b, p) => b.moveIn === 'flexible' || Math.abs(monthDiff(b.moveIn, p.moveIn)) <= 1,
  smoking: (b, p) => !b.smokes || p.smokingOk,
  pets: (b, p) => !b.pets || p.petsOk,
  kosher: (b, p) => kosherCompatible(b.kitchen, p.kitchen)
};

// Ryan's optional deal-breakers. Skipped kosher/Shabbat answers make them no-ops.
export const DEALBREAKERS = {
  cleaning: (b, h, p) => p.ryan.dishes <= h.dishes,
  kosher: (b, h, p) => !b.kitchen || b.kitchen === 'happy' || p.kitchen === b.kitchen,
  shabbat: (b, h, p) => h.shabbat == null || p.ryan.shabbat === h.shabbat,
  smoking: (b, h, p) => !p.smokes,
  pets: (b, h, p) => !p.pets
};

// Returns the checks a profile fails: ['area', 'db:pets', ...]
function failedChecks(basics, profile, habits, dealbreakers) {
  const failed = [];
  for (const [key, fn] of Object.entries(BASIC_FILTERS)) {
    if (!fn(basics, profile)) failed.push(key);
  }
  for (const key of dealbreakers || []) {
    if (DEALBREAKERS[key] && !DEALBREAKERS[key](basics, habits, profile)) failed.push('db:' + key);
  }
  return failed;
}

export function filterProfiles(basics, profiles, habits, dealbreakers) {
  return profiles.filter((p) => failedChecks(basics, p, habits, dealbreakers).length === 0);
}

// Which single filter, if loosened, would let the most people through.
// Only filters the tester can honestly change are suggested.
const LOOSENABLE = ['area', 'rent', 'moveIn', 'db:cleaning', 'db:kosher', 'db:shabbat', 'db:smoking', 'db:pets'];

export function suggestLoosen(basics, profiles, habits, dealbreakers, extraPass) {
  const pass = extraPass || (() => true);
  let best = null;
  for (const key of LOOSENABLE) {
    const people = profiles.filter((p) => {
      const f = failedChecks(basics, p, habits, dealbreakers);
      return f.length > 0 && f.every((k) => k === key) && pass(p);
    });
    if (people.length && (!best || people.length > best.count)) {
      best = { key, count: people.length };
      if (key === 'rent') best.rent = Math.min(...people.map((p) => p.rent));
    }
  }
  return best;
}

export function loosenText(s) {
  if (!s) return 'No one fits your basics. Try a wider area, a higher rent or a flexible move-in month.';
  const n = s.count === 1 ? '1 person fits' : s.count + ' people fit';
  const t = {
    area: () => `Try more areas. ${n} if you choose Any area.`,
    rent: () => `Try a higher rent. ${n} if your maximum is ₪${s.rent.toLocaleString('en-US')}.`,
    moveIn: () => `Try a flexible move-in month. ${n} then.`,
    'db:cleaning': () => `Untick the cleaning deal-breaker. ${n} then.`,
    'db:kosher': () => `Untick the kosher deal-breaker. ${n} then.`,
    'db:shabbat': () => `Untick the Shabbat deal-breaker. ${n} then.`,
    'db:smoking': () => `Untick the smoking deal-breaker. ${n} then.`,
    'db:pets': () => `Untick the pets deal-breaker. ${n} then.`
  };
  return t[s.key]();
}

// ---------- Ryan's idea: compare stated habits ----------

export const LABELS = {
  bedtime: (v) => (v <= 22 ? '22:00 or earlier' : v >= 26 ? '02:00 or later' : String(v % 24).padStart(2, '0') + ':00'),
  quiet: ['quiet', 'a mix', 'lively'],
  guests: ['rarely', 'sometimes', 'often'],
  dishes: ['right away', 'the same day', 'when they pile up'],
  shabbat: ['observed', 'partly observed', 'not observed'],
  kitchen: { need: 'needs kosher', happy: 'happy to keep kosher', not: 'prefers not kosher' }
};

function label(key, v) {
  const l = LABELS[key];
  return typeof l === 'function' ? l(v) : l[v];
}

const DIM_ORDER = ['bedtime', 'quiet', 'guests', 'dishes', 'shabbat', 'kitchen'];

function kitchenSim(a, b) {
  if (a === b) return 1;
  if (a === 'happy' || b === 'happy') return 0.75;
  return 0; // need vs not is filtered out before scoring
}

// Similarity 0..1 per dimension. Skipped answers (null) count as a full match,
// so skipping kosher or Shabbat can never lower a match.
export function ryanDims(basics, habits, p) {
  const r = p.ryan;
  const dims = [];
  const add = (key, mine, theirs, sim) =>
    dims.push({ key, mine, theirs, sim, skipped: mine == null });
  add('bedtime', habits.bedtime, r.bedtime, 1 - Math.min(Math.abs(habits.bedtime - r.bedtime), 3) / 3);
  add('quiet', habits.quiet, r.quiet, 1 - Math.abs(habits.quiet - r.quiet) / 2);
  add('guests', habits.guests, r.guests, 1 - Math.abs(habits.guests - r.guests) / 2);
  add('dishes', habits.dishes, r.dishes, 1 - Math.abs(habits.dishes - r.dishes) / 2);
  add('shabbat', habits.shabbat, r.shabbat, habits.shabbat == null ? 1 : 1 - Math.abs(habits.shabbat - r.shabbat) / 2);
  add('kitchen', basics.kitchen, p.kitchen, basics.kitchen == null ? 1 : kitchenSim(basics.kitchen, p.kitchen));
  return dims;
}

function sameText(d, name) {
  const v = label(d.key, d.mine);
  return {
    bedtime: `You both go to bed around ${v}.`,
    quiet: `You both want home to be ${v}.`,
    guests: `You both have friends over ${v}.`,
    dishes: `You both do the dishes ${v}.`,
    shabbat: `Shabbat at home: ${v} for both of you.`,
    kitchen: `Kitchen: you both ${v === 'needs kosher' ? 'need kosher' : v === 'prefers not kosher' ? 'prefer not kosher' : 'are happy to keep kosher'}.`
  }[d.key];
}

// Phrases for "you ..." and "<name> ..." so sentences read naturally.
const YOU = {
  shabbat: ['observe it', 'partly observe it', 'don\u2019t observe it'],
  kitchen: { need: 'need kosher', happy: 'are happy to keep kosher', not: 'prefer not kosher' },
  dishes: ['do them right away', 'do them the same day', 'do them when they pile up']
};
const THEY = {
  shabbat: ['observes it', 'partly observes it', 'doesn\u2019t observe it'],
  kitchen: { need: 'needs kosher', happy: 'is happy to keep kosher', not: 'prefers not kosher' },
  dishes: ['right away', 'the same day', 'when they pile up']
};
const TOPIC = { bedtime: 'bedtime', quiet: 'home life', guests: 'friends over', dishes: 'dishes', shabbat: 'Shabbat at home', kitchen: 'kitchen' };

function pair(d, name) {
  const a = YOU[d.key] ? YOU[d.key][d.mine] : label(d.key, d.mine);
  const b = THEY[d.key] ? THEY[d.key][d.theirs] : label(d.key, d.theirs);
  if (d.key === 'quiet') return `you want ${a}, ${name} wants ${b}`;
  return `you ${a}, ${name} ${b}`;
}

export function diffText(d, name) {
  const t = TOPIC[d.key];
  return `${t[0].toUpperCase() + t.slice(1)}: ${pair(d, name)}.`;
}

function closestText(d, name) {
  return `Closest on ${TOPIC[d.key]}: ${pair(d, name)}.`;
}

const ASK = {
  bedtime: 'What time does the flat get quiet on weeknights?',
  quiet: 'What does a normal evening at home sound like?',
  guests: 'How often do friends come over, and until when?',
  dishes: 'How long do dishes stay in the sink?',
  shabbat: 'What happens at home on Shabbat?',
  kitchen: 'How do you want to run the kitchen: kosher, shared pots, shared food?'
};
const ASK_FALLBACK = ['How do you split cleaning and bills?', 'What annoyed you about past flatmates?', 'What does a normal weekend look like?'];

// Most different first; ties keep DIM_ORDER. Skipped answers are never "different".
function byDifference(dims) {
  return dims
    .filter((d) => !d.skipped)
    .map((d, i) => ({ d, i }))
    .sort((x, y) => x.d.sim - y.d.sim || x.i - y.i)
    .map((x) => x.d);
}

export function ryanMatch(basics, habits, p) {
  const dims = ryanDims(basics, habits, p);
  const pct = Math.round((100 * dims.reduce((s, d) => s + d.sim, 0)) / dims.length);
  const answered = byDifference(dims);
  const top = answered[answered.length - 1].sim;
  const best = answered.find((d) => d.sim === top); // first in DIM_ORDER among the closest
  const worst = answered[0];
  const matchOn = best.sim === 1 ? sameText(best, p.name) : closestText(best, p.name);
  const talk = worst.sim === 1 ? 'Nothing big. Ask how they split chores.' : diffText(worst, p.name);
  const asks = answered.filter((d) => d.sim < 1).map((d) => ASK[d.key]);
  for (const f of ASK_FALLBACK) if (asks.length < 3) asks.push(f);
  return { profile: p, pct, dims, matchOn, talk, asks: asks.slice(0, 3) };
}

export function rankRyan(basics, habits, dealbreakers, profiles) {
  const passed = filterProfiles(basics, profiles, habits, dealbreakers);
  const matches = passed
    .map((p) => ryanMatch(basics, habits, p))
    .sort((a, b) => b.pct - a.pct || a.profile.id.localeCompare(b.profile.id));
  const loosen = matches.length ? null : suggestLoosen(basics, profiles, habits, dealbreakers);
  return { matches, loosen, message: matches.length ? '' : loosenText(loosen) };
}

// Which parts of a day differ from the tester. Keys are the day sections.
export function dayDifferences(basics, habits, p) {
  const dims = Object.fromEntries(ryanDims(basics, habits, p).map((d) => [d.key, d]));
  const out = { morning: [], evening: [], night: [], kitchen: [], guests: [], weekend: [] };
  const differs = (k) => dims[k] && !dims[k].skipped && dims[k].mine !== dims[k].theirs;
  if (p.smokes && !basics.smokes) out.morning.push(`${p.name} smokes at home, you don't.`);
  if (p.pets && !basics.pets) out.morning.push(`${p.name} has a pet, you don't.`);
  if (differs('quiet')) out.evening.push(diffText(dims.quiet, p.name));
  if (differs('bedtime')) out.night.push(diffText(dims.bedtime, p.name));
  if (differs('dishes')) out.kitchen.push(diffText(dims.dishes, p.name));
  if (differs('kitchen')) out.kitchen.push(diffText(dims.kitchen, p.name));
  if (differs('guests')) out.guests.push(diffText(dims.guests, p.name));
  if (differs('shabbat')) out.weekend.push(diffText(dims.shabbat, p.name));
  return out;
}

// ---------- Oz's idea: thresholds from the swipe test ----------

export const TOPICS = ['cleanliness', 'guests', 'noise', 'space'];
export const TOPIC_NAMES = {
  cleanliness: 'Mess in the kitchen',
  guests: 'Guests',
  noise: 'Noise',
  space: 'Things in the living room'
};
export const LEVELS = 8;
export const NEVER = 9; // threshold 9 = nothing in the 8 levels bothers them
export const HIDE_GAP = 4;

// Threshold search: the threshold t is the first level that bothers (1..8) or 9.
// Invariant: lo <= t <= hi. Starts mid-scale at level 5; 3-4 answers per topic.
export function newSearch() {
  return { lo: 1, hi: NEVER };
}
export function searchDone(s) {
  return s.lo === s.hi;
}
export function searchNext(s) {
  return searchDone(s) ? null : Math.floor((s.lo + s.hi) / 2);
}
export function searchAnswer(s, level, bothers) {
  if (bothers) s.hi = Math.min(s.hi, level);
  else s.lo = Math.max(s.lo, level + 1);
  if (s.lo > s.hi) s.lo = s.hi; // inconsistent input; keep it valid
  return s;
}

// Whole swipe plan: topics interleaved in a shuffled order, then one repeat.
export function newPlan(random = Math.random) {
  const order = [...TOPICS];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    order,
    turn: 0,
    searches: Object.fromEntries(TOPICS.map((t) => [t, newSearch()])),
    answers: [], // { n, topic, level, bothers, repeat }
    repeatPick: random(),
    repeatOf: null
  };
}

export const MAX_ANSWERS = TOPICS.length * 4 + 1; // 17

export function planNext(plan) {
  for (let k = 0; k < plan.order.length; k++) {
    const topic = plan.order[(plan.turn + k) % plan.order.length];
    const s = plan.searches[topic];
    if (!searchDone(s)) return { topic, level: searchNext(s), repeat: false };
  }
  if (plan.repeatOf == null) {
    // Repeat a scene from the first half so it is not fresh in memory.
    const pool = plan.answers.slice(0, Math.max(1, Math.floor(plan.answers.length / 2)));
    plan.repeatOf = Math.floor(plan.repeatPick * pool.length);
  }
  const already = plan.answers.some((a) => a.repeat);
  if (already) return null;
  const orig = plan.answers[plan.repeatOf];
  return { topic: orig.topic, level: orig.level, repeat: true };
}

export function planAnswer(plan, bothers) {
  const q = planNext(plan);
  if (!q) return plan;
  plan.answers.push({ n: plan.answers.length + 1, topic: q.topic, level: q.level, bothers, repeat: q.repeat });
  if (!q.repeat) {
    searchAnswer(plan.searches[q.topic], q.level, bothers);
    plan.turn = (plan.order.indexOf(q.topic) + 1) % plan.order.length;
  }
  return plan;
}

export function planThresholds(plan) {
  return Object.fromEntries(TOPICS.map((t) => [t, plan.searches[t].lo]));
}

export function planConsistency(plan) {
  const rep = plan.answers.find((a) => a.repeat);
  if (!rep) return null;
  const orig = plan.answers[plan.repeatOf];
  return { topic: rep.topic, level: rep.level, first: orig.bothers, second: rep.bothers, same: orig.bothers === rep.bothers };
}

export function thresholdLabel(t) {
  return t >= NEVER ? 'never' : 'level ' + t;
}

export function ozMatch(thresholds, p) {
  const gaps = TOPICS.map((t) => ({ topic: t, mine: thresholds[t], theirs: p.oz[t], gap: Math.abs(thresholds[t] - p.oz[t]) }));
  const hidden = gaps.some((g) => g.gap >= HIDE_GAP);
  const avg = gaps.reduce((s, g) => s + g.gap, 0) / gaps.length;
  const pct = Math.round(100 - (avg / LEVELS) * 100);
  const close = gaps.filter((g) => g.gap <= 1).map((g) => TOPIC_NAMES[g.topic].toLowerCase());
  let closeOn;
  if (close.length) closeOn = 'Close on: ' + close.join(', ') + '.';
  else {
    const c = [...gaps].sort((a, b) => a.gap - b.gap)[0];
    closeOn = `Closest on: ${TOPIC_NAMES[c.topic].toLowerCase()} (${c.gap} levels apart).`;
  }
  const largest = [...gaps].sort((a, b) => b.gap - a.gap || TOPICS.indexOf(a.topic) - TOPICS.indexOf(b.topic))[0];
  const talk = largest.gap === 0 ? 'You react the same to every scene. Ask how they split chores.' : gapText(largest, p.name);
  return { profile: p, pct, gaps, hidden, closeOn, talk, largest };
}

export function gapText(g, name) {
  const lv = g.gap === 1 ? '1 level' : g.gap + ' levels';
  const when = g.theirs < g.mine ? 'sooner' : 'later';
  return `${TOPIC_NAMES[g.topic]}: ${name} is bothered ${when} than you (${lv} apart).`;
}

export function rankOz(basics, thresholds, profiles) {
  const passed = filterProfiles(basics, profiles);
  const scored = passed.map((p) => ozMatch(thresholds, p));
  const matches = scored
    .filter((m) => !m.hidden)
    .sort((a, b) => b.pct - a.pct || a.profile.id.localeCompare(b.profile.id));
  if (matches.length) return { matches, loosen: null, message: '' };
  const visible = (p) => !ozMatch(thresholds, p).hidden;
  const loosen = suggestLoosen(basics, profiles, null, null, visible);
  let message;
  if (passed.length && !loosen) {
    message = `${passed.length === 1 ? '1 person fits' : passed.length + ' people fit'} your basics, but every one is 4 or more levels away from you on at least one scene. Try a wider area or rent to see more people.`;
  } else message = loosenText(loosen);
  return { matches, loosen, message };
}
