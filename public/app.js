// Cozi test: two prototypes on one site. Plain JS, no framework.
// State lives in localStorage so a reload or idea switch never loses progress.
// No server and no database: answers stay on this device until downloaded as CSV.
import * as M from './match.js';
import { SCENES, sceneSVG, sceneCaption } from './scenes.js';
import { PROFILES } from './profiles.js';
import { toCSV, firstIdeaFor } from './csv.js';
import { VERSION } from './version.js';

const KEY = 'cozi-test-v2';
const app = document.getElementById('app');
const IDEA_NAME = { ryan: 'Ryan’s idea', oz: 'Oz’s idea' };
const OTHER = { ryan: 'oz', oz: 'ryan' };

// "Play it out" in Ryan's idea. Profiles store their answer as playOut 0, 1 or 2.
const PLAY_SCENE = 'Tuesday, 23:00. Your flatmate\u2019s friends are still over, and it\u2019s getting loud.';
const PLAY_OUT = ['Ask for quiet', 'Join for a bit', 'Wear headphones'];

const TOPIC_CHAT = {
  cleanliness: 'dishes and mess in the kitchen',
  guests: 'friends over on weeknights',
  noise: 'noise at night',
  space: 'stuff left in the living room'
};

let S = null; // state

// ---------- helpers ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const rent = (n) => '₪' + Number(n).toLocaleString('en-US');
const byId = (id) => PROFILES.find((p) => p.id === id);

function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode: keep going in memory */ }
}
function loadState() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; }
}

function freshState(code, first) {
  return {
    v: 2, sid: uid(), code, idea: first, assigned: first, firstSeen: null,
    consent: false, basics: null, editBasics: false,
    timer: null, times: {},
    ryan: { step: 'lineup', viewed: [] },
    oz: { step: 'swipe' },
    final: null,
    records: []
  };
}

// ---------- timing (per step, paused while the page is hidden) ----------
function tick() {
  const t = S && S.timer;
  if (t && t.start) {
    S.times[t.key] = (S.times[t.key] || 0) + (Date.now() - t.start);
    t.start = Date.now();
  }
}
function stepMs(key) {
  tick();
  return Math.round(S.times[key] || 0);
}
document.addEventListener('visibilitychange', () => {
  if (!S || !S.timer) return;
  if (document.hidden) { tick(); S.timer.start = null; persist(); }
  else S.timer.start = Date.now();
});
window.addEventListener('pagehide', () => { if (S) { tick(); persist(); } });

// ---------- saving: answers are kept on this device, one batch per finished step ----------
const COLS = ['saved_at', 'app_version', 'session_id', 'invite_code', 'first_idea', 'idea', 'step', 'field', 'value'];

function save(idea, step, obj) {
  const saved_at = new Date().toISOString();
  for (const [field, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    const value = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    S.records.push({ saved_at, app_version: VERSION, session_id: S.sid, invite_code: S.code, first_idea: S.firstSeen, idea, step, field, value });
  }
  persist();
}

function downloadCSV() {
  const blob = new Blob([toCSV(COLS, S.records)], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `cozi-${S.code}-${S.sid.slice(0, 8)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// ---------- screen routing ----------
function screenKey() {
  if (!S.consent) return 'shared:start';
  if (!S.basics || S.editBasics) return 'shared:basics';
  return S.idea + ':' + S[S.idea].step;
}

// Reset is available on every screen. It asks first, on its own screen,
// and offers to download the current tester's answers before deleting them.
let confirmingReset = false;
const RESET_BUTTON = `<footer class="reset"><button type="button" data-act="reset">Reset for a new tester</button><p>Version ${VERSION}</p></footer>`;

function resetHTML() {
  const has = S.records.length > 0;
  return `
<h1>Reset for a new tester?</h1>
<p>This deletes this tester\u2019s answers from this device and starts the test again from the beginning.</p>
${has ? '<p>If you need their answers, download them first.</p><button class="secondary" type="button" data-act="download">Download answers (CSV)</button>' : '<p>Nothing has been answered yet.</p>'}
<button class="main" type="button" data-act="resetNow">Reset now</button>
<button class="secondary" type="button" data-act="resetCancel">Cancel</button>`;
}

function render(scroll = true) {
  if (confirmingReset) {
    app.innerHTML = resetHTML();
    window.scrollTo(0, 0);
    return;
  }
  const key = screenKey();
  if (!S.timer || S.timer.key !== key) {
    tick();
    S.timer = { key, start: document.hidden ? null : Date.now() };
  }
  persist();
  const [idea, step] = key.split(':');
  const body = SCREENS[idea === 'shared' ? step : idea + '_' + step]();
  app.innerHTML = (S.consent ? toggleHTML() : '') + body + RESET_BUTTON;
  bindSwipe();
  if (scroll) {
    window.scrollTo(0, 0);
    const h = app.querySelector('h1');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }
}

function go(idea, step) {
  S[idea].step = step;
  render();
}

function toggleHTML() {
  const b = (idea) => {
    const cur = S.idea === idea;
    const done = S[idea].done ? ' (done)' : '';
    return `<button type="button" data-act="idea" data-idea="${idea}"${cur ? ' aria-current="page"' : ''}>${IDEA_NAME[idea]}${done}</button>`;
  };
  return `<nav class="toggle" aria-label="Choose idea">${b('ryan')}${b('oz')}</nav>`;
}

// ---------- form helpers ----------
function radios(name, legend, opts, value) {
  return `<fieldset><legend>${legend}</legend>${opts
    .map(([v, label]) => `<label class="opt"><input type="radio" name="${name}" value="${esc(v)}"${String(value) === String(v) ? ' checked' : ''}> ${label}</label>`)
    .join('')}</fieldset>`;
}
function checks(name, legend, opts, values = []) {
  return `<fieldset><legend>${legend}</legend>${opts
    .map(([v, label]) => `<label class="opt"><input type="checkbox" name="${name}" value="${esc(v)}"${values.includes(v) ? ' checked' : ''}> ${label}</label>`)
    .join('')}</fieldset>`;
}
function rating(name, legend) {
  const opts = [1, 2, 3, 4, 5].map((n) => `<label class="opt"><input type="radio" name="${name}" value="${n}"> ${n}</label>`).join('');
  return `<fieldset><legend>${legend}</legend><div class="rating">${opts}</div><div class="rating-ends"><span>1 Not at all</span><span>5 Very well</span></div></fieldset>`;
}
function form(id, inner, button) {
  return `<form data-form="${id}" novalidate>${inner}<p class="error" role="alert"></p><button class="main" type="submit">${button}</button></form>`;
}
function fail(formEl, msg) {
  formEl.querySelector('.error').textContent = msg;
}
const val = (fd, k) => { const v = fd.get(k); return v == null || v === '' ? null : String(v); };

const MEET_OPTS = [['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'No']];

function moveInOptions() {
  const out = [];
  const d = new Date();
  for (let i = 0; i < 12; i++) {
    const y = d.getFullYear() + Math.floor((d.getMonth() + i) / 12);
    const m = ((d.getMonth() + i) % 12) + 1;
    const ym = `${y}-${String(m).padStart(2, '0')}`;
    out.push([ym, M.formatMonth(ym)]);
  }
  out.push(['flexible', 'Flexible / not sure yet']);
  return out;
}

// ---------- screens ----------
const SCREENS = {};

SCREENS.start = () => `
<h1>Cozi: a short test</h1>
<p>This is a test of two early ideas for finding a flatmate in Tel Aviv. It takes about 10 minutes.</p>
<p><strong>All profiles are fictional.</strong> Nothing you do here is sent to anyone. We never ask your name.</p>
${form('start', `
<label class="opt"><input type="checkbox" name="eligible" value="yes"> I am 21–28 and looking, or will look, for a shared home in Tel Aviv.</label>
<label class="opt"><input type="checkbox" name="agree" value="yes"> I agree to my anonymous answers being saved, including kosher and Shabbat answers if I give them.</label>`, 'Start')}`;

SCREENS.basics = () => {
  const b = S.basics || {};
  return `
<h1>Your basics</h1>
<p>Three answers to start. Used in both ideas.</p>
${form('basics', `
<label class="field" for="budget">Budget for your room, per month</label>
<select id="budget" name="budget"><option value="">Choose\u2026</option>${M.BUDGETS
    .map((x, i) => `<option value="${i}"${b.budget === i ? ' selected' : ''}>${x.label}</option>`)
    .join('')}</select>
<p></p>
${checks('areas', 'Area (choose any)', M.AREAS.map((a) => [a, a]), b.areas || [])}
<label class="field" for="moveIn">Move-in date</label>
<select id="moveIn" name="moveIn"><option value="">Choose\u2026</option>${moveInOptions()
    .map(([v, l]) => `<option value="${v}"${b.moveIn === v ? ' selected' : ''}>${l}</option>`)
    .join('')}</select>`,
    S.editBasics ? 'Save' : 'See my matches')}`;
};

// ----- Ryan's idea -----
const BEDTIMES = [[22, '22:00 or earlier'], [23, '23:00'], [24, '00:00'], [25, '01:00'], [26, '02:00 or later']];
const DB_OPTS = [
  ['cleaning', 'Cleaning: only people who do dishes as often as I do, or more'],
  ['kosher', 'Kosher: only kitchens the same as mine'],
  ['shabbat', 'Shabbat: only people who keep it at home like I do'],
  ['smoking', 'Smoking: only people who don’t smoke at home'],
  ['pets', 'Pets: only people without pets']
];

function noMatchesHTML(res, idea) {
  const fix = res.loosen
    ? `<button class="main" type="button" data-act="loosen" data-idea="${idea}">Do that</button>`
    : '';
  return `
<h1>No matches yet</h1>
<p>${esc(res.message)}</p>
${fix}
<button class="${fix ? 'secondary' : 'main'}" type="button" data-act="editBasics">Change my basics</button>
${idea === 'ryan' ? '<button class="secondary" type="button" data-act="ryanTune">Change my fine-tuning</button>' : ''}`;
}

// Oz's list
function matchListHTML(matches, line1, line2) {
  return `<ol class="matches">${matches
    .slice(0, 5)
    .map((m) => `<li><strong>${esc(m.profile.name)}</strong>, ${esc(m.profile.area)}, ${rent(m.profile.rent)} a month. <strong>${m.pct}% match</strong><br>${esc(m[line1])}<br>Talk about: ${esc(m[line2])}</li>`)
    .join('')}</ol>`;
}

function ryanRank() {
  return M.rankRyan(S.basics, S.ryan.habits, S.ryan.dealbreakers, PROFILES);
}
function ryanBasics() {
  return M.withFineTune(S.basics, S.ryan.habits);
}

SCREENS.ryan_lineup = () => {
  const res = ryanRank();
  if (!res.matches.length) return noMatchesHTML(res, 'ryan');
  const ids = res.matches.map((m) => m.profile.id);
  const pick = ids[0]; // the best match is highlighted, as in the design
  const rated = S.ryan.rated || {};
  const name = esc(byId(pick).name);
  const nameSpan = `<span class="pick-name">${name}</span>`;
  const n = res.matches.length;
  return `
<h1>Your line-up</h1>
<p>${n === 1 ? '1 person fits' : n + ' people fit'} your budget, area and move-in date. Best first. All fictional.</p>
<p>${S.ryan.habits ? 'Ranked with your fine-tuning.' : 'You can fine-tune the ranking later.'}</p>
${form('lineup', `
<fieldset><legend>Choose someone</legend>${res.matches
    .map((m) => {
      const p = m.profile;
      return `<label class="opt"><input type="radio" name="pick" value="${p.id}" data-name="${esc(p.name)}"${p.id === pick ? ' checked' : ''}> <span><strong>${esc(p.name)} · ${m.pct}%</strong><br>${esc(m.matchOn)}<br>${esc(m.talk)}<br>${esc(p.area)} · ${rent(p.rent)} · from ${M.formatMonth(p.moveIn)}</span></label>`;
    })
    .join('')}</fieldset>
<div id="pick-rating"${rated[pick] ? ' hidden' : ''}>${rating('picture', `Before you look: how well can you picture living with ${nameSpan}?`)}</div>`, `See ${nameSpan}’s day`)}`;
};

const DAY = [['morning', 'Morning'], ['evening', 'Evening'], ['night', 'Night'], ['kitchen', 'Kitchen and cleaning'], ['guests', 'Guests'], ['weekend', 'Weekend']];

function profileLine(p) {
  return `${esc(p.name)}, ${p.age}. ${esc(p.area)}. ${rent(p.rent)} a month. Room free from ${M.formatMonth(p.moveIn)}.`;
}

SCREENS.ryan_day = () => {
  const p = byId(S.ryan.top);
  const diffs = M.dayDifferences(ryanBasics(), S.ryan.habits, p);
  return `
<h1>A day with ${esc(p.name)}</h1>
<p>${profileLine(p)}</p>
${DAY.map(([k, t]) => `<h2>${t}</h2><p>${esc(p.day[k])}</p>${diffs[k].map((d) => `<p class="differs">Differs from you: ${esc(d)}</p>`).join('')}`).join('')}
<button class="main" type="button" data-act="ryanPair">Pair with ${esc(p.name)}</button>
<button class="secondary" type="button" data-act="ryanTune">Fine-tune your ranking</button>
<button class="secondary" type="button" data-act="ryanLineup">Back to the line-up</button>`;
};

SCREENS.ryan_tune = () => {
  const h = S.ryan.habits || {};
  const yn = (v) => (v == null ? '' : v ? 'yes' : 'no');
  return `
<h1>Fine-tune your ranking</h1>
<p>All optional. Answer what matters to you.</p>
${form('tune', `
${radios('bedtime', 'Weeknight bedtime', BEDTIMES, h.bedtime)}
${radios('quiet', 'At home you want it…', [[0, 'Quiet'], [1, 'A mix'], [2, 'Lively']], h.quiet)}
${radios('guests', 'Friends over', [[0, 'Rarely'], [1, 'Sometimes'], [2, 'Often']], h.guests)}
${radios('dishes', 'You do the dishes…', [[0, 'Right away'], [1, 'The same day'], [2, 'When they pile up']], h.dishes)}
${radios('smokes', 'Do you smoke at home?', [['yes', 'Yes'], ['no', 'No']], yn(h.smokes))}
${radios('pets', 'Will you bring a pet?', [['yes', 'Yes'], ['no', 'No']], yn(h.pets))}
${radios('kitchen', 'Kitchen', [['need', 'I need kosher'], ['happy', 'I’m happy to keep kosher'], ['not', 'I prefer not kosher'], ['skip', 'Rather not say']], h.kitchen === undefined ? '' : h.kitchen || 'skip')}
${radios('shabbat', 'Shabbat at home', [[0, 'Observed'], [1, 'Partly observed'], [2, 'Not observed'], ['skip', 'Rather not say']], h.shabbat === undefined ? '' : h.shabbat == null ? 'skip' : h.shabbat)}
${checks('db', 'Deal-breakers', DB_OPTS, S.ryan.dealbreakers || [])}`, 'Update my line-up')}
<button class="secondary" type="button" data-act="editBasics">Change budget, area or move-in</button>`;
};

SCREENS.ryan_play = () => {
  const p = byId(S.ryan.top);
  if (S.ryan.play != null) {
    const same = S.ryan.play === p.playOut;
    return `
<h1>Play it out</h1>
<p>${PLAY_SCENE}</p>
<h2>You</h2><p>${PLAY_OUT[S.ryan.play]}</p>
<h2>${esc(p.name)}</h2><p>${PLAY_OUT[p.playOut]}</p>
<p>“${esc(p.playOutWhy)}”</p>
<p><strong>${same ? 'Same as you.' : 'Different from you.'}</strong></p>
<button class="main" type="button" data-act="ryanPlayDone">Next</button>`;
  }
  return `
<h1>Play it out</h1>
<p>Digital meet with ${esc(p.name)}. You both answer the same question. Answers show once you both answer.</p>
<p>${PLAY_SCENE}</p>
${form('play', radios('play', 'What do you do?', PLAY_OUT.map((c, i) => [i, c])), 'Answer')}`;
};

SCREENS.ryan_meet = () => {
  const p = byId(S.ryan.top);
  const m = M.ryanMatch(ryanBasics(), S.ryan.habits, p);
  return `
<h1>Would you meet ${esc(p.name)}?</h1>
<p>Three things to ask face to face:</p>
<ol>${m.asks.map((a) => `<li>${esc(a)}</li>`).join('')}</ol>
${form('ryanMeet', radios('meet', `Would you meet ${esc(p.name)}?`, MEET_OPTS), 'Next')}`;
};

// ----- Oz's idea -----
function ozPlan() {
  if (!S.oz.plan) S.oz.plan = M.newPlan();
  return S.oz.plan;
}

SCREENS.oz_swipe = () => {
  const plan = ozPlan();
  const q = M.planNext(plan);
  const n = plan.answers.length + 1;
  return `
<h1>Is this OK with you?</h1>
<p>Picture living with a flatmate. Tap, or swipe the picture: left = bothers me, right = OK.</p>
<progress max="${M.MAX_ANSWERS}" value="${n - 1}"></progress>
<p>Scene ${n} of up to ${M.MAX_ANSWERS}</p>
<h2>${SCENES[q.topic].title}</h2>
<div id="swipe-area">${sceneSVG(q.topic, q.level)}</div>
<p>${esc(sceneCaption(q.topic, q.level))}</p>
<div class="swipe">
<button type="button" data-act="swipe" data-bothers="1">Bothers me</button>
<button type="button" data-act="swipe" data-bothers="0">OK</button>
</div>`;
};

function ozRank() {
  return M.rankOz(S.basics, S.oz.thresholds, PROFILES);
}

SCREENS.oz_matches = () => {
  const res = ozRank();
  if (!res.matches.length) return noMatchesHTML(res, 'oz');
  const top = res.matches[0].profile;
  return `
<h1>Your top matches</h1>
<p>Ranked by how close the scenes that bother you are. All fictional.</p>
${matchListHTML(res.matches, 'closeOn', 'talk')}
${form('ozMatches', rating('picture', `Your top match is ${esc(top.name)}. How well can you picture living with ${esc(top.name)}?`), `Compare with ${esc(top.name)}`)}`;
};

function sceneOrNever(topic, t, who) {
  if (t >= M.NEVER) return `${sceneSVG(topic, 8)}<p>Nothing bothered ${who}, not even this.</p>`;
  return `${sceneSVG(topic, t)}<p>${esc(sceneCaption(topic, t))}</p>`;
}

SCREENS.oz_compare = () => {
  const p = byId(S.oz.top);
  const m = M.ozMatch(S.oz.thresholds, p);
  return `
<h1>You and ${esc(p.name)}</h1>
<p>${profileLine(p)}</p>
<p>For each topic: the first scene that bothers each of you.</p>
${m.gaps.map((g) => `
<h2>${M.TOPIC_NAMES[g.topic]}</h2>
<div class="pair">
<div><p><strong>Bothers you from here</strong></p>${sceneOrNever(g.topic, g.mine, 'you')}</div>
<div><p><strong>Bothers ${esc(p.name)} from here</strong></p>${sceneOrNever(g.topic, g.theirs, esc(p.name))}</div>
</div>
<p>${g.gap === 0 ? 'Same point.' : esc(M.gapText(g, p.name))}</p>`).join('')}
<button class="main" type="button" data-act="ozCompareDone">Chat with ${esc(p.name)}</button>`;
};

function whenBothers(topic, t) {
  return t >= M.NEVER ? 'never, even at the most' : '“' + sceneCaption(topic, t).replace(/\.$/, '') + '”';
}

SCREENS.oz_chat = () => {
  const p = byId(S.oz.top);
  const m = M.ozMatch(S.oz.thresholds, p);
  const g = m.largest;
  const lines = [
    [p.name, `Hi! Cozi says we could be a good fit. Want to come and see the flat in ${p.area}?`],
    ['You', g.gap === 0 ? 'Hi! Maybe. How do you like to run the flat?' : `Hi! Maybe. How do you feel about ${TOPIC_CHAT[g.topic]}?`],
    [p.name, g.gap === 0 ? 'Pretty easy-going. Let’s talk when we meet.' : `Honestly? It starts to bother me at about: ${whenBothers(g.topic, g.theirs)}`],
    [p.name, 'Let’s meet and talk properly.']
  ];
  const tip = g.gap === 0
    ? 'You and ' + p.name + ' reacted the same to every scene. Ask how you’d split chores.'
    : `Your biggest gap is ${M.TOPIC_NAMES[g.topic].toLowerCase()}. ${p.name} is bothered ${g.theirs < g.mine ? 'sooner' : 'later'} than you (${g.gap} level${g.gap === 1 ? '' : 's'} apart). It bothers you from: ${whenBothers(g.topic, g.mine)}. Ask about it when you meet.`;
  return `
<h1>Chat with ${esc(p.name)}</h1>
<p><strong>Pretend chat.</strong> ${esc(p.name)} is fictional. Nothing is sent to anyone.</p>
<div class="chat">${lines.map(([who, t]) => `<p><strong>${esc(who)}:</strong> ${esc(t)}</p>`).join('')}</div>
<h2>Tip from Cozi</h2>
<p>${esc(tip)}</p>
<button class="main" type="button" data-act="ozChatDone">Set up the meeting</button>`;
};

SCREENS.oz_meet = () => {
  const p = byId(S.oz.top);
  return `
<h1>Set up the meeting</h1>
<p>Nothing is sent to anyone.</p>
${form('ozMeet', radios('meet', `Would you meet ${esc(p.name)}?`, MEET_OPTS), 'Next')}`;
};

// ----- shared end of each idea -----
function feedbackHTML(idea) {
  const p = byId(S[idea].top);
  const n = esc(p.name);
  return `
<h1>A few last questions</h1>
${form('feedback', `
${rating('picture', `How well can you picture living with ${n} now?`)}
<label class="field" for="learned">What did you learn about how ${n} lives?</label>
<textarea id="learned" name="learned"></textarea><p></p>
<label class="field" for="still">What did you still want to know?</label>
<textarea id="still" name="still"></textarea><p></p>
<label class="field" for="unc">Was anything uncomfortable?</label>
<textarea id="unc" name="unc"></textarea>`, 'Finish')}`;
}
SCREENS.ryan_feedback = () => feedbackHTML('ryan');
SCREENS.oz_feedback = () => feedbackHTML('oz');

function doneHTML(idea) {
  const other = OTHER[idea];
  if (!S[other].done) {
    return `
<h1>Thanks! You finished ${IDEA_NAME[idea]}.</h1>
<p>Now please try ${IDEA_NAME[other]}. It shows the same kind of people in a different way.</p>
<button class="main" type="button" data-act="idea" data-idea="${other}">Try ${IDEA_NAME[other]}</button>
<button class="secondary small" type="button" data-act="download">Download answers so far (CSV)</button>`;
  }
  if (!S.final) {
    return `
<h1>Last question</h1>
${form('final', `
${radios('which', 'Which helped you more to see how someone lives?', [['ryan', IDEA_NAME.ryan + ' (a day in their life)'], ['oz', IDEA_NAME.oz + ' (swiping scenes)'], ['neither', 'Neither']])}
<label class="field" for="why">Why?</label>
<textarea id="why" name="why"></textarea>`, 'Send')}`;
  }
  return `
<h1>All done. Thank you!</h1>
<p>Please hand the device back to the person running the test.</p>
<button class="main" type="button" data-act="download">Download answers (CSV)</button>`;
}
SCREENS.ryan_done = () => doneHTML('ryan');
SCREENS.oz_done = () => doneHTML('oz');

// ---------- form submits ----------
const SUBMIT = {};

SUBMIT.start = (fd, f) => {
  if (!fd.get('eligible') || !fd.get('agree')) return fail(f, 'Please tick both boxes to take part.');
  S.consent = true;
  render();
};

SUBMIT.basics = (fd, f) => {
  const budget = val(fd, 'budget');
  let areas = fd.getAll('areas').map(String);
  const moveIn = val(fd, 'moveIn');
  const missing = [];
  if (budget == null) missing.push('budget');
  if (!areas.length) missing.push('at least one area');
  if (!moveIn) missing.push('move-in date');
  if (missing.length) return fail(f, 'Please add: ' + missing.join(', ') + '.');
  if (areas.includes(M.ANY_AREA)) areas = [M.ANY_AREA];
  const wasEditing = S.editBasics;
  const band = M.BUDGETS[Number(budget)];
  S.basics = { budget: Number(budget), minRent: band.min, maxRent: band.max, areas, moveIn };
  S.editBasics = false;
  if (!S.firstSeen) S.firstSeen = S.idea;
  const b = S.basics;
  save('shared', wasEditing ? 'basics_edit' : 'basics', {
    eligible: 'yes', consent: 'yes', assigned_first: S.assigned,
    budget: band.label, min_rent: b.minRent, max_rent: b.maxRent, areas: b.areas.join('|'), move_in: b.moveIn,
    screen_width: window.innerWidth,
    time_start_ms: wasEditing ? undefined : stepMs('shared:start'),
    time_ms: stepMs('shared:basics')
  });
  render();
};

SUBMIT.tune = (fd) => {
  const num = (k) => { const v = val(fd, k); return v == null || v === 'skip' ? null : Number(v); };
  const yn = (k) => { const v = val(fd, k); return v == null ? null : v === 'yes'; };
  const kitchen = val(fd, 'kitchen');
  S.ryan.habits = {
    bedtime: num('bedtime'), quiet: num('quiet'), guests: num('guests'), dishes: num('dishes'),
    shabbat: num('shabbat'), smokes: yn('smokes'), pets: yn('pets'),
    kitchen: kitchen == null || kitchen === 'skip' ? null : kitchen
  };
  S.ryan.dealbreakers = fd.getAll('db').map(String);
  const h = S.ryan.habits;
  const show = (v) => (v == null ? 'skipped' : typeof v === 'boolean' ? (v ? 'yes' : 'no') : v);
  save('ryan', 'fine_tune', {
    bedtime: show(h.bedtime), quiet: show(h.quiet), guests: show(h.guests), dishes: show(h.dishes),
    shabbat: show(h.shabbat), smokes: show(h.smokes), pets: show(h.pets), kitchen: show(h.kitchen),
    dealbreakers: S.ryan.dealbreakers.join('|'),
    time_ms: stepMs('ryan:tune')
  });
  go('ryan', 'lineup');
};

SUBMIT.lineup = (fd, f) => {
  const pick = val(fd, 'pick');
  const picture = val(fd, 'picture');
  if (!pick) return fail(f, 'Please choose someone.');
  S.ryan.rated = S.ryan.rated || {};
  const first = !S.ryan.rated[pick]; // the start rating is asked once per person, before their day
  if (first && !picture) return fail(f, 'Please choose 1 to 5.');
  const res = ryanRank();
  const i = res.matches.findIndex((m) => m.profile.id === pick);
  if (first) S.ryan.rated[pick] = picture;
  S.ryan.top = pick;
  if (!S.ryan.viewed.includes(pick)) S.ryan.viewed.push(pick);
  save('ryan', 'lineup', {
    match_count: res.matches.length,
    match_list: res.matches.map((m) => m.profile.id + ':' + m.pct).join('|'),
    fine_tuned: S.ryan.habits ? 'yes' : 'no',
    picked_id: pick, picked_name: byId(pick).name, picked_rank: i + 1, picked_pct: res.matches[i].pct,
    picture_start: first ? picture : undefined,
    picture_start_about: first ? pick : undefined,
    time_ms: stepMs('ryan:lineup')
  });
  go('ryan', 'day');
};

SUBMIT.play = (fd, f) => {
  const c = val(fd, 'play');
  if (c == null) return fail(f, 'Please pick one.');
  S.ryan.play = Number(c);
  const p = byId(S.ryan.top);
  save('ryan', 'play', {
    play_with: p.id, play_you: PLAY_OUT[S.ryan.play], play_them: PLAY_OUT[p.playOut],
    play_same: S.ryan.play === p.playOut ? 'yes' : 'no',
    time_ms: stepMs('ryan:play')
  });
  render();
};

function saveMatches(idea, res, picture) {
  const top = res.matches[0];
  S[idea].top = top.profile.id;
  S[idea].topName = top.profile.name;
  save(idea, 'matches', {
    match_count: res.matches.length,
    match_list: res.matches.map((m) => m.profile.id + ':' + m.pct).join('|'),
    top_id: top.profile.id, top_name: top.profile.name, top_pct: top.pct,
    picture_start: picture,
    time_ms: stepMs(idea + ':matches')
  });
}

SUBMIT.ryanMeet = (fd, f) => {
  const meet = val(fd, 'meet');
  if (!meet) return fail(f, 'Please choose Yes, Maybe or No.');
  const m = M.ryanMatch(ryanBasics(), S.ryan.habits, byId(S.ryan.top));
  save('ryan', 'meet', { meet, meet_with: S.ryan.top, asks: m.asks.join(' | '), time_ms: stepMs('ryan:meet') });
  go('ryan', 'feedback');
};

SUBMIT.ozMatches = (fd, f) => {
  const picture = val(fd, 'picture');
  if (!picture) return fail(f, 'Please choose 1 to 5.');
  saveMatches('oz', ozRank(), picture);
  go('oz', 'compare');
};

SUBMIT.ozMeet = (fd, f) => {
  const meet = val(fd, 'meet');
  if (!meet) return fail(f, 'Please choose Yes, Maybe or No.');
  save('oz', 'meet', { meet, time_ms: stepMs('oz:meet') });
  go('oz', 'feedback');
};

SUBMIT.feedback = (fd, f) => {
  const picture = val(fd, 'picture');
  if (!picture) return fail(f, 'Please choose 1 to 5.');
  const idea = S.idea;
  save(idea, 'feedback', {
    picture_end: picture, picture_about: S[idea].top,
    learned: (val(fd, 'learned') || '').slice(0, 2000),
    still_want: (val(fd, 'still') || '').slice(0, 2000),
    uncomfortable: (val(fd, 'unc') || '').slice(0, 2000),
    time_ms: stepMs(idea + ':feedback')
  });
  S[idea].done = true;
  go(idea, 'done');
};

SUBMIT.final = (fd, f) => {
  const which = val(fd, 'which');
  if (!which) return fail(f, 'Please choose one.');
  S.final = { which, why: (val(fd, 'why') || '').slice(0, 2000) };
  save('both', 'final', { which_helped: which, why: S.final.why, time_ms: stepMs(screenKey()) });
  render();
};

// ---------- button actions ----------
const ACT = {};

ACT.idea = (el) => {
  S.idea = el.dataset.idea;
  render();
};

ACT.swipe = (el) => answerSwipe(el.dataset.bothers === '1');

function answerSwipe(bothers) {
  const plan = ozPlan();
  M.planAnswer(plan, bothers);
  if (M.planNext(plan)) return render(false);
  S.oz.thresholds = M.planThresholds(plan);
  const c = M.planConsistency(plan);
  const yn = (b) => (b ? 'bothers' : 'ok');
  const fields = {
    topic_order: plan.order.join('|'),
    answers_count: plan.answers.length
  };
  plan.answers.forEach((a) => {
    fields['swipe_' + String(a.n).padStart(2, '0')] = `${a.topic}:${a.level}:${yn(a.bothers)}${a.repeat ? ':repeat' : ''}`;
  });
  for (const t of M.TOPICS) fields['threshold_' + t] = S.oz.thresholds[t] >= M.NEVER ? 'never' : S.oz.thresholds[t];
  Object.assign(fields, {
    consistency_scene: `${c.topic}:${c.level}`, consistency_first: yn(c.first), consistency_second: yn(c.second),
    consistency_same: c.same ? 'yes' : 'no', time_ms: stepMs('oz:swipe')
  });
  save('oz', 'swipe', fields);
  go('oz', 'matches');
}

ACT.loosen = (el) => {
  const idea = el.dataset.idea;
  const res = idea === 'ryan' ? ryanRank() : ozRank();
  const s = res.loosen;
  if (!s) return;
  if (s.key === 'area') S.basics.areas = [M.ANY_AREA];
  else if (s.key === 'rent') {
    const i = M.BUDGETS.findIndex((x) => x.max >= s.rent);
    Object.assign(S.basics, { budget: i, minRent: Math.min(S.basics.minRent, M.BUDGETS[i].min), maxRent: M.BUDGETS[i].max });
  }
  else if (s.key === 'moveIn') S.basics.moveIn = 'flexible';
  else if (s.key.startsWith('db:')) S.ryan.dealbreakers = S.ryan.dealbreakers.filter((d) => d !== s.key.slice(3));
  save(idea, 'loosen', { filter: s.key, value: s.key === 'rent' ? s.rent : '' });
  render();
};
ACT.editBasics = () => { S.editBasics = true; render(); };
ACT.ryanTune = () => go('ryan', 'tune');
ACT.ryanLineup = () => go('ryan', 'lineup');

ACT.ryanPair = () => {
  const p = byId(S.ryan.top);
  const diffs = M.dayDifferences(ryanBasics(), S.ryan.habits, p);
  save('ryan', 'day', {
    paired_with: p.id, days_viewed: S.ryan.viewed.join('|'),
    differences_shown: Object.values(diffs).flat().length,
    time_ms: stepMs('ryan:day')
  });
  go('ryan', 'play');
};
ACT.ryanPlayDone = () => go('ryan', 'meet');
ACT.ozCompareDone = () => {
  save('oz', 'compare', { time_ms: stepMs('oz:compare') });
  go('oz', 'chat');
};
ACT.ozChatDone = () => {
  save('oz', 'chat', { tip_topic: M.ozMatch(S.oz.thresholds, byId(S.oz.top)).largest.topic, time_ms: stepMs('oz:chat') });
  go('oz', 'meet');
};
ACT.download = () => downloadCSV();
ACT.reset = () => { tick(); confirmingReset = true; render(); };
ACT.resetCancel = () => {
  confirmingReset = false;
  if (S.timer) S.timer.start = Date.now(); // time on the reset screen is not counted
  render();
};
ACT.resetNow = () => {
  S = null; // stops the pagehide handler from saving the old state back
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  location.reload(); // same link, so the same invite code and idea order; new session id
};

app.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  const fn = SUBMIT[f.dataset.form];
  if (fn) fn(new FormData(f), f);
});
app.addEventListener('change', (e) => {
  if (e.target.name !== 'pick') return;
  for (const el of app.querySelectorAll('.pick-name')) el.textContent = e.target.dataset.name;
  const box = document.getElementById('pick-rating');
  if (box) {
    box.hidden = Boolean((S.ryan.rated || {})[e.target.value]);
    for (const r of box.querySelectorAll('input')) r.checked = false;
  }
});
app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el && ACT[el.dataset.act]) ACT[el.dataset.act](el);
});

// ---------- swipe gesture on the scene ----------
function bindSwipe() {
  const area = document.getElementById('swipe-area');
  if (!area) return;
  let x0 = null;
  let y0 = null;
  area.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  area.addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    const dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) answerSwipe(dx < 0);
  });
}
document.addEventListener('keydown', (e) => {
  if (!document.getElementById('swipe-area')) return;
  if (e.key === 'ArrowLeft') answerSwipe(true);
  if (e.key === 'ArrowRight') answerSwipe(false);
});

// ---------- start-up ----------

function init() {
  const q = new URLSearchParams(location.search);
  const code = (q.get('code') || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32) || 'NONE';
  const ideaParam = q.get('idea');
  const stored = loadState();
  if (stored && stored.v === 2 && Array.isArray(stored.records) && (!q.get('code') || stored.code === code)) {
    S = stored;
  } else {
    const first = ideaParam === 'ryan' || ideaParam === 'oz' ? ideaParam : firstIdeaFor(code);
    S = freshState(code, first);
  }
  render();
}

init();
