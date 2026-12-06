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
  moveIn: (b, p) => b.moveIn === 'flexible' || Math.abs(monthDiff(b.moveIn, p.moveIn)) <= 2,
  smoking: (b, p) => !b.smokes || p.smokingOk,
  pets: (b, p) => !b.pets || p.petsOk,
  kosher: (b, p) => kosherCompatible(b.kitchen, p.kitchen)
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
    rent: () => `Try a higher budget. ${n} if your budget goes up to ₪${s.rent.toLocaleString('en-US')}.`,
    moveIn: () => `Try a flexible move-in month. ${n} then.`,
    'db:cleaning': () => `Untick the cleaning deal-breaker. ${n} then.`,
    'db:kosher': () => `Untick the kosher deal-breaker. ${n} then.`,
    'db:shabbat': () => `Untick the Shabbat deal-breaker. ${n} then.`,
    'db:smoking': () => `Untick the smoking deal-breaker. ${n} then.`,
    'db:pets': () => `Untick the pets deal-breaker. ${n} then.`
  };
  return t[s.key]();
}

// ---------- Ryan's idea: a line-up first, fine-tuning later ----------
// Budget, area and move-in give a long line-up straight away. Everything about
// how the tester lives is optional fine-tuning that re-ranks it.

export const BUDGETS = [
  { min: 0, max: 3000, label: 'Up to ₪3,000' },
  { min: 3000, max: 3500, label: '₪3,000–3,500' },
  { min: 3500, max: 4000, label: '₪3,500–4,000' },
  { min: 4000, max: 4500, label: '₪4,000–4,500' },
  { min: 4500, max: 5000, label: '₪4,500–5,000' },
  { min: 5000, max: 100000, label: '₪5,000 or more' }
];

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

// Fine-tune answers live with Ryan's idea; filters read them like basics.
export function withFineTune(basics, habits) {
  const h = habits || {};
  return { ...basics, smokes: h.smokes === true, pets: h.pets === true, kitchen: h.kitchen || null };
}

// Ryan's optional deal-breakers. Unanswered questions make them no-ops.
export const DEALBREAKERS = {
  cleaning: (b, h, p) => h.dishes == null || p.ryan.dishes <= h.dishes,
  kosher: (b, h, p) => !b.kitchen || b.kitchen === 'happy' || p.kitchen === b.kitchen,
  shabbat: (b, h, p) => h.shabbat == null || p.ryan.shabbat === h.shabbat,
  smoking: (b, h, p) => !p.smokes,
  pets: (b, h, p) => !p.pets
};

function kitchenSim(a, b) {
  if (a === b) return 1;
  if (a === 'happy' || b === 'happy') return 0.75;
  return 0; // need vs not is filtered out before scoring
}

const HABITS = ['bedtime', 'quiet', 'guests', 'dishes'];

// Similarity 0..1 per dimension.
// - Budget and move-in always count.
// - Bedtime, quiet, guests and dishes count once answered.
// - Shabbat and kitchen count once the tester has fine-tuned; skipped = full
//   match, so skipping them can never lower a match.
export function ryanDims(basics, habits, p) {
  const h = habits || {};
  const r = p.ryan;
  const dims = [];
  const add = (key, mine, theirs, sim, skipped = false) => dims.push({ key, mine, theirs, sim, skipped });
  add('budget', basics.minRent, p.rent, p.rent >= (basics.minRent || 0) ? 1 : 0.8);
  if (basics.moveIn === 'flexible') add('moveIn', null, p.moveIn, 1, true);
  else add('moveIn', basics.moveIn, p.moveIn, [1, 0.75, 0.5][Math.min(Math.abs(monthDiff(basics.moveIn, p.moveIn)), 2)]);
  if (h.bedtime != null) add('bedtime', h.bedtime, r.bedtime, 1 - Math.min(Math.abs(h.bedtime - r.bedtime), 3) / 3);
  for (const k of ['quiet', 'guests', 'dishes']) if (h[k] != null) add(k, h[k], r[k], 1 - Math.abs(h[k] - r[k]) / 2);
  if (habits) {
    add('shabbat', h.shabbat, r.shabbat, h.shabbat == null ? 1 : 1 - Math.abs(h.shabbat - r.shabbat) / 2, h.shabbat == null);
    add('kitchen', h.kitchen, p.kitchen, h.kitchen == null ? 1 : kitchenSim(h.kitchen, p.kitchen), h.kitchen == null);
  }
  return dims;
}

// Short tags for the line-up ("Match: budget, quiet nights").
function tag(d) {
  return {
    budget: 'budget',
    moveIn: 'move-in date',
    bedtime: 'bedtime',
    quiet: ['quiet nights', 'a mix of quiet and social', 'a lively home'][d.mine],
    guests: ['few guests', 'some guests', 'lots of guests'][d.mine],
    dishes: 'cleaning',
    shabbat: 'Shabbat',
    kitchen: 'kitchen'
  }[d.key];
}
const TALK = { budget: 'budget', moveIn: 'move-in date', bedtime: 'bedtime', quiet: 'noise at home', guests: 'guests', dishes: 'cleaning', shabbat: 'Shabbat', kitchen: 'kitchen' };

// Phrases for "you ..." and "<name> ..." so sentences read naturally.
const YOU = {
  shabbat: ['observe it', 'partly observe it', 'don’t observe it'],
  kitchen: { need: 'need kosher', happy: 'are happy to keep kosher', not: 'prefer not kosher' },
  dishes: ['do them right away', 'do them the same day', 'do them when they pile up']
};
const THEY = {
  shabbat: ['observes it', 'partly observes it', 'doesn’t observe it'],
  kitchen: { need: 'needs kosher', happy: 'is happy to keep kosher', not: 'prefers not kosher' },
  dishes: ['right away', 'the same day', 'when they pile up']
};
const TOPIC = { bedtime: 'bedtime', quiet: 'home life', guests: 'friends over', dishes: 'dishes', shabbat: 'Shabbat at home', kitchen: 'kitchen' };

export function diffText(d, name) {
  const a = YOU[d.key] ? YOU[d.key][d.mine] : label(d.key, d.mine);
  const b = THEY[d.key] ? THEY[d.key][d.theirs] : label(d.key, d.theirs);
  const t = TOPIC[d.key];
  const body = d.key === 'quiet' ? `you want ${a}, ${name} wants ${b}` : `you ${a}, ${name} ${b}`;
  return `${t[0].toUpperCase() + t.slice(1)}: ${body}.`;
}

const ASK = {
  budget: 'What do the bills come to each month?',
  moveIn: 'When exactly is the room free?',
  bedtime: 'What time does the flat get quiet on weeknights?',
  quiet: 'What does a normal evening at home sound like?',
  guests: 'How often do friends come over, and until when?',
  dishes: 'How long do dishes stay in the sink?',
  shabbat: 'What happens at home on Shabbat?',
  kitchen: 'How do you want to run the kitchen: kosher, shared pots, shared food?',
  pet: (p) => `How does the ${p.pet || 'pet'} fit into the flat?`,
  smoking: () => 'Where do you smoke, and does it reach the shared rooms?'
};
const ASK_FALLBACK = ['How do you split cleaning and bills?', 'What annoyed you about past flatmates?', 'What does a normal weekend look like?'];

// What stands out about a person on their own, before any comparison.
// Used for "Talk about" until the tester has fine-tuned.
export function distinctive(p) {
  const r = p.ryan;
  const out = [];
  if (p.pets) out.push({ talk: 'the ' + (p.pet || 'pet'), ask: ASK.pet(p) });
  if (p.smokes) out.push({ talk: 'smoking', ask: ASK.smoking() });
  if (r.guests === 2) out.push({ talk: 'guests', ask: ASK.guests });
  if (r.quiet === 2) out.push({ talk: 'noise at home', ask: ASK.quiet });
  if (r.dishes === 2) out.push({ talk: 'cleaning', ask: ASK.dishes });
  if (r.bedtime >= 25) out.push({ talk: 'late nights', ask: ASK.bedtime });
  if (r.bedtime <= 22) out.push({ talk: 'early nights', ask: ASK.bedtime });
  if (r.quiet === 0) out.push({ talk: 'quiet hours', ask: ASK.quiet });
  if (r.dishes === 0) out.push({ talk: 'tidiness', ask: ASK.dishes });
  if (r.shabbat === 0) out.push({ talk: 'Shabbat', ask: ASK.shabbat });
  if (p.kitchen === 'need') out.push({ talk: 'the kosher kitchen', ask: ASK.kitchen });
  out.push({ talk: 'guests', ask: ASK.guests });
  return out;
}

const ORDER = ['bedtime', 'quiet', 'guests', 'dishes', 'shabbat', 'kitchen', 'budget', 'moveIn'];

export function ryanMatch(basics, habits, p) {
  const dims = ryanDims(basics, habits, p);
  const pct = Math.round((100 * dims.reduce((s, d) => s + d.sim, 0)) / dims.length);
  const shown = dims.filter((d) => !d.skipped).sort((x, y) => ORDER.indexOf(x.key) - ORDER.indexOf(y.key));
  const same = shown.filter((d) => d.sim === 1);
  const tags = (same.length ? same : [...shown].sort((x, y) => y.sim - x.sim)).slice(0, 2).map(tag);
  if (tags.length < 2 && !basics.areas.includes(ANY_AREA)) tags.push('area');
  const matchOn = 'Match: ' + (tags.length ? tags.join(', ') : 'budget and area');
  const habitDiffs = shown.filter((d) => d.sim < 1 && !['budget', 'moveIn'].includes(d.key)).sort((x, y) => x.sim - y.sim);
  const own = distinctive(p);
  const talk = 'Talk about: ' + (habitDiffs.length ? TALK[habitDiffs[0].key] : own[0].talk);
  const asks = [];
  for (const q of [...habitDiffs.map((d) => ASK[d.key]), ...own.map((o) => o.ask), ...ASK_FALLBACK]) {
    if (asks.length < 3 && !asks.includes(q)) asks.push(q);
  }
  return { profile: p, pct, dims, matchOn, talk, asks };
}

export function rankRyan(basics, habits, dealbreakers, profiles) {
  const b = withFineTune(basics, habits);
  const h = habits || {};
  const passed = filterProfiles(b, profiles, h, dealbreakers);
  const matches = passed
    .map((p) => ryanMatch(b, habits, p))
    .sort((x, y) => y.pct - x.pct || x.profile.rent - y.profile.rent || x.profile.id.localeCompare(y.profile.id));
  const loosen = matches.length ? null : suggestLoosen(b, profiles, h, dealbreakers);
  return { matches, loosen, message: matches.length ? '' : loosenText(loosen) };
}

// Which parts of a day differ from the tester. Only answered questions are marked.
export function dayDifferences(basics, habits, p) {
  const h = habits || {};
  const dims = Object.fromEntries(ryanDims(basics, habits, p).map((d) => [d.key, d]));
  const out = { morning: [], evening: [], night: [], kitchen: [], guests: [], weekend: [] };
  const differs = (k) => dims[k] && !dims[k].skipped && dims[k].mine !== dims[k].theirs;
  if (p.smokes && h.smokes === false) out.morning.push(`${p.name} smokes at home, you don’t.`);
  if (p.pets && h.pets === false) out.morning.push(`${p.name} has a ${p.pet || 'pet'}, you don’t.`);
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
