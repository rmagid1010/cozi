// Matching for Cozi (Oz's idea). Pure functions, no DOM, so they run in the
// browser and in Node unit tests. All matching happens on the device.

export const AREAS = [
  'Old North', 'New North', 'City Center (Lev HaIr)', 'Rothschild',
  'Kerem HaTeimanim', 'Neve Tzedek', 'Florentin', 'Shapira', 'Jaffa',
  'Montefiore / Sarona', 'Bavli', 'Ramat Aviv', 'Yad Eliyahu', 'Any area'
];
export const ANY_AREA = 'Any area';

export const BUDGETS = [
  { min: 0, max: 3000, label: 'Up to ₪3,000' },
  { min: 3000, max: 3500, label: '₪3,000–3,500' },
  { min: 3500, max: 4000, label: '₪3,500–4,000' },
  { min: 4000, max: 4500, label: '₪4,000–4,500' },
  { min: 4500, max: 5000, label: '₪4,500–5,000' },
  { min: 5000, max: 100000, label: '₪5,000 or more' }
];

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

// ---------- Filters on the three basics ----------
// Key order is the order used when suggesting what to loosen.
export const BASIC_FILTERS = {
  area: (b, p) => b.areas.includes(ANY_AREA) || b.areas.includes(p.area),
  rent: (b, p) => p.rent <= b.maxRent,
  moveIn: (b, p) => b.moveIn === 'flexible' || Math.abs(monthDiff(b.moveIn, p.moveIn)) <= 2
};

function failedChecks(basics, profile) {
  return Object.keys(BASIC_FILTERS).filter((k) => !BASIC_FILTERS[k](basics, profile));
}

export function filterProfiles(basics, profiles) {
  return profiles.filter((p) => failedChecks(basics, p).length === 0);
}

// Which single filter, if loosened, would let the most people through.
export function suggestLoosen(basics, profiles, extraPass) {
  const pass = extraPass || (() => true);
  let best = null;
  for (const key of Object.keys(BASIC_FILTERS)) {
    const people = profiles.filter((p) => {
      const f = failedChecks(basics, p);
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
  if (!s) return 'No one fits yet. Try a wider area, a higher budget or a flexible move-in date.';
  const n = s.count === 1 ? '1 person fits' : s.count + ' people fit';
  if (s.key === 'area') return `Try more areas. ${n} if you choose Any area.`;
  if (s.key === 'rent') return `Try a higher budget. ${n} if your budget goes up to \u20aa${s.rent.toLocaleString('en-US')}.`;
  return `Try a flexible move-in date. ${n} then.`;
}

// ---------- Thresholds from the swipe test ----------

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
  const loosen = suggestLoosen(basics, profiles, visible);
  let message;
  if (passed.length && !loosen) {
    message = `${passed.length === 1 ? '1 person fits' : passed.length + ' people fit'} your basics, but every one is 4 or more levels away from you on at least one scene. Try a wider area or budget to see more people.`;
  } else message = loosenText(loosen);
  return { matches, loosen, message };
}
