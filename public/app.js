// Cozi 0.2: Oz's idea with in-app research surveys.
// Plain JS, no framework. Matching runs on the device. Answers are saved to
// the Worker (D1) in one small batch per finished step; a failed save is
// queued and retried, and never blocks the tester.

import * as M from './match.js';
import { SCENES, sceneHTML, sceneCaption, sceneImagePath } from './scenes.js';
import { PROFILES } from './profiles.js';
import { SURVEYS } from './surveys.js';
import { VERSION } from './version.js';

const KEY = 'cozi-v3';
const app = document.getElementById('app');
let S = null;
let confirmingReset = false;

// The journey, chunked into four phases so progress feels short and clear.
const PHASES = ['Basics', 'Scenes', 'Your match', 'Feedback'];
const STEP_PHASE = {
  welcome: null, basics: 0, intro: 1, swipe: 1, seq: 1,
  matches: 2, compare: 2, picture_after: 2, chat: 2, meet: 2,
  end: 3, open: 3, done: null
};
const TOPIC_CHAT = {
  cleanliness: 'dishes and mess in the kitchen',
  guests: 'friends over on weeknights',
  noise: 'noise at night',
  space: 'stuff left in the living room'
};

// ---------- helpers ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const rent = (n) => '\u20aa' + Number(n).toLocaleString('en-US');
const byId = (id) => PROFILES.find((p) => p.id === id);
const fill = (text, name) => text.replace(/\{name\}/g, esc(name || ''));
const initials = (name) => name.slice(0, 1).toUpperCase();

function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function persist() {
  if (!S) return;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode: keep going in memory */ }
}
function loadState() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; }
}
function freshState(code) {
  return {
    v: 3, sid: uid(), code, step: 'welcome', basics: null, editBasics: false,
    plan: null, thresholds: null, top: null, startedAt: Date.now(),
    timer: null, times: {}, pending: []
  };
}

// ---------- icons (inline, decorative) ----------
const ICON = {
  home: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#B5452B"/><path d="M16 31 32 18l16 13v15a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2z" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M27 48V37h10v11" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  ok: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
};

// ---------- timing (per step, paused while the page is hidden) ----------
function tick() {
  const t = S && S.timer;
  if (t && t.start) {
    S.times[t.key] = (S.times[t.key] || 0) + (Date.now() - t.start);
    t.start = Date.now();
  }
}
const stepMs = (key) => { tick(); return Math.round(S.times[key] || 0); };
document.addEventListener('visibilitychange', () => {
  if (!S || !S.timer) return;
  if (document.hidden) { tick(); S.timer.start = null; persist(); flush(); }
  else S.timer.start = Date.now();
});
window.addEventListener('pagehide', () => { if (S) { tick(); persist(); } });
window.addEventListener('online', () => flush());

// ---------- saving to the Worker ----------
function save(step, obj) {
  const fields = Object.entries(obj)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => [k, v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)]);
  S.pending.push({ batch: uid(), session: S.sid, code: S.code, version: VERSION, step, fields });
  persist();
  flush();
}
let flushing = false;
async function flush() {
  if (flushing || !S || !S.pending.length) return;
  flushing = true;
  try {
    while (S && S.pending.length) {
      const r = await fetch('/api/save', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(S.pending[0]),
        keepalive: true
      });
      if (r.ok || r.status === 400) { S.pending.shift(); persist(); } // 400 can never succeed: drop it
      else break;
    }
  } catch (e) { /* offline or server down: retried on the next save */ }
  flushing = false;
  updateSaveState();
}
function updateSaveState() {
  const el = document.querySelector('.save-state');
  if (!el || !S) return;
  const n = S.pending.length;
  el.classList.toggle('pending', n > 0);
  el.lastChild.textContent = n ? ' Saving\u2026' : ' Saved';
}

// ---------- rendering ----------
function screenKey() {
  if (S.editBasics) return 'basics';
  return S.step;
}

function headerHTML(step) {
  const phase = STEP_PHASE[step];
  const brand = `<div class="brand">${ICON.home}<span>Cozi</span></div>`;
  if (phase == null) return `<header class="top">${brand}</header>`;
  let p = '50%';
  if (step === 'swipe' && S.plan) p = Math.round((S.plan.answers.length / M.MAX_ANSWERS) * 100) + '%';
  const seg = PHASES.map((_, i) => `<span class="${i < phase ? 'done' : i === phase ? 'now' : ''}"${i === phase ? ` data-css="--p:${p}"` : ''}></span>`).join('');
  return `<header class="top">${brand}<span class="phase-label">Step ${phase + 1} of ${PHASES.length} \u00b7 ${PHASES[phase]}</span></header>
<div class="steps" role="progressbar" aria-label="Progress" aria-valuemin="1" aria-valuemax="${PHASES.length}" aria-valuenow="${phase + 1}">${seg}</div>`;
}

function footerHTML() {
  const n = S.pending.length;
  return `<footer class="foot">
<span class="save-state${n ? ' pending' : ''}"><i></i> ${n ? 'Saving\u2026' : 'Saved'}</span>
<span>Prototype v${VERSION}</span>
<button type="button" class="btn btn-text" data-act="reset">Reset for a new tester</button>
</footer>`;
}

function render(scroll = true) {
  if (confirmingReset) {
    app.innerHTML = headerHTML('done') + `<main class="screen"><div class="screen-inner">${resetHTML()}</div></main>`;
    window.scrollTo(0, 0);
    return;
  }
  const key = screenKey();
  if (!S.timer || S.timer.key !== key) {
    tick();
    S.timer = { key, start: document.hidden ? null : Date.now() };
  }
  persist();
  app.innerHTML = headerHTML(key) + `<main class="screen" tabindex="-1"><div class="screen-inner">${SCREENS[key]()}</div></main>` + footerHTML();
  applyCSS();
  if (key === 'swipe') { bindSwipe(); preloadNext(); }
  if (key === 'intro') preloadFirst();
  if (scroll) {
    window.scrollTo(0, 0);
    const h = app.querySelector('h1');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }
}
// The CSP blocks style="" attributes, so dynamic values (chart positions,
// progress) are written as data-css and applied through the CSSOM.
function applyCSS() {
  for (const el of app.querySelectorAll('[data-css]')) {
    for (const part of el.dataset.css.split(';')) {
      const i = part.indexOf(':');
      if (i > 0) el.style.setProperty(part.slice(0, i).trim(), part.slice(i + 1).trim());
    }
  }
}
function go(step) {
  S.step = step;
  render();
}

// ---------- form building blocks ----------
function opt(type, name, value, label, checked, extra = '') {
  return `<label class="opt"><input type="${type}" name="${name}" value="${esc(value)}"${checked ? ' checked' : ''}${extra}><span class="opt-body"><span class="tick">${ICON.check}</span><span>${label}</span></span></label>`;
}

function questionHTML(q, name, value) {
  const legend = fill(q.text, name);
  if (q.type === 'scale') {
    const n = q.max - q.min + 1;
    const cells = [];
    for (let v = q.min; v <= q.max; v++) {
      cells.push(`<label class="opt"><input type="radio" name="${q.id}" value="${v}"${String(value) === String(v) ? ' checked' : ''}><span class="opt-body">${v}</span></label>`);
    }
    return `<fieldset><legend>${legend}</legend><div class="scale n${n}" data-css="--n:${n}">${cells.join('')}</div><div class="scale-ends" aria-hidden="true"><span>${q.min} \u00b7 ${q.low}</span><span>${q.max} \u00b7 ${q.high}</span></div></fieldset>`;
  }
  if (q.type === 'choice') {
    return `<fieldset><legend>${legend}</legend>${q.options.map(([v, l]) => opt('radio', q.id, v, l, value === v)).join('')}</fieldset>`;
  }
  return `<div class="field"><label class="field-label" for="q-${q.id}">${legend} <span class="muted small">(optional)</span></label><textarea id="q-${q.id}" name="${q.id}" maxlength="2000"></textarea></div>`;
}

function surveyHTML(id, name) {
  return SURVEYS[id].questions.map((q) => questionHTML(q, name)).join('');
}

function readSurvey(id, fd) {
  const survey = SURVEYS[id];
  const values = { survey_version: `${id}:${survey.version}` };
  const missing = [];
  for (const q of survey.questions) {
    const v = fd.get(q.id);
    if (q.type === 'text') values[q.id] = (v ? String(v) : '').trim().slice(0, 2000);
    else if (v == null || v === '') { if (q.required) missing.push(q); }
    else values[q.id] = q.type === 'scale' ? Number(v) : String(v);
  }
  return { values, missing };
}

function form(id, inner, button, extra = '') {
  return `<form data-form="${id}" novalidate>${inner}<div class="actions${extra ? ' stack' : ''}"><p class="error" role="alert"></p><button class="btn btn-primary" type="submit">${button} ${ICON.arrow}</button>${extra}</div></form>`;
}
function fail(formEl, msg) {
  const el = formEl.querySelector('.error');
  el.textContent = msg;
}
const val = (fd, k) => { const v = fd.get(k); return v == null || v === '' ? null : String(v); };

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

SCREENS.welcome = () => `
<section class="hero">
<p class="eyebrow">Find a flatmate in Tel Aviv</p>
<h1>See how someone really lives, before you move in.</h1>
<p class="lead">Swipe through everyday home moments. Cozi learns what bothers you, then matches you with people who feel the same.</p>
</section>
<ol class="steps-list">
<li><span><strong>Three quick basics</strong><span class="muted">Budget, area and move-in date.</span></span></li>
<li><span><strong>Swipe up to 17 scenes</strong><span class="muted">No right answers. Go with your gut.</span></span></li>
<li><span><strong>Meet your best match</strong><span class="muted">Compare, chat, and tell us what you think.</span></span></li>
</ol>
<div class="notice">This is a research prototype. <strong>All profiles are fictional</strong> and nothing is sent to anyone. We never ask your name. About 6 minutes.</div>
${form('welcome', `
<fieldset><legend class="sr-only">Before you start</legend>
${opt('checkbox', 'eligible', 'yes', 'I\u2019m 21\u201328 and looking, or will look, for a shared home in Tel Aviv.', false)}
${opt('checkbox', 'agree', 'yes', 'I agree to my anonymous answers being saved for research.', false)}
</fieldset>`, 'Get started')}`;

SCREENS.basics = () => {
  const b = S.basics || {};
  return `
<p class="eyebrow">Step 1</p>
<h1>Your basics</h1>
<p class="lead">Three answers to find people who fit.</p>
${form('basics', `
<div class="field"><label class="field-label" for="budget">Budget for your room, per month</label>
<select id="budget" name="budget"><option value="">Choose a range</option>${M.BUDGETS
    .map((x, i) => `<option value="${i}"${b.budget === i ? ' selected' : ''}>${x.label}</option>`).join('')}</select></div>
<fieldset><legend>Areas</legend><p class="hint">Choose as many as you like.</p>
<div class="chips">${M.AREAS.map((a) => opt('checkbox', 'areas', a, a, (b.areas || []).includes(a))).join('')}</div></fieldset>
<div class="field"><label class="field-label" for="moveIn">Move-in date</label>
<select id="moveIn" name="moveIn"><option value="">Choose a month</option>${moveInOptions()
    .map(([v, l]) => `<option value="${v}"${b.moveIn === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>`,
    S.editBasics ? 'Save' : 'Continue')}`;
};

SCREENS.intro = () => `
<p class="eyebrow">Step 2</p>
<h1>What would bother you at home?</h1>
<p class="lead">You\u2019ll see the same rooms get a little messier, busier or louder. For each one, just say if it\u2019s OK with you.</p>
<div class="card flat">
<div class="pair">
<figure>${sceneHTML('cleanliness', 2)}<figcaption>${esc(sceneCaption('cleanliness', 2))}</figcaption></figure>
<figure>${sceneHTML('cleanliness', 6)}<figcaption>${esc(sceneCaption('cleanliness', 6))}</figcaption></figure>
</div></div>
<ul class="muted">
<li>Swipe left or tap <strong>Bothers me</strong>.</li>
<li>Swipe right or tap <strong>Fine by me</strong>.</li>
<li>Up to 17 scenes, about 2 minutes.</li>
</ul>
<div class="actions"><button class="btn btn-primary" type="button" data-act="startSwipe">Start swiping ${ICON.arrow}</button></div>`;

function plan() {
  if (!S.plan) S.plan = M.newPlan();
  return S.plan;
}

SCREENS.swipe = () => {
  const q = M.planNext(plan());
  const n = S.plan.answers.length + 1;
  return `
<div class="swipe-meta"><span class="topic-chip">${esc(M.TOPIC_NAMES[q.topic])}</span><span class="counter" aria-live="polite">Scene ${n} of up to ${M.MAX_ANSWERS}</span></div>
<h1 class="sr-only">Is this OK with you?</h1>
<div class="deck">
<div class="swipe-card enter" id="swipe-card">
${sceneHTML(q.topic, q.level)}
<p class="caption">${esc(sceneCaption(q.topic, q.level))}</p>
<span class="stamp ok" aria-hidden="true">Fine</span><span class="stamp bothers" aria-hidden="true">Bothers me</span>
</div></div>
<p class="question" aria-hidden="true">Is this OK with you?</p>
<div class="answer-row">
<button type="button" class="btn bothers" data-act="swipe" data-bothers="1">${ICON.x} Bothers me</button>
<button type="button" class="btn ok" data-act="swipe" data-bothers="0">${ICON.ok} Fine by me</button>
</div>
<p class="swipe-hint">${esc(SCENES[q.topic].title)}. Or swipe, or use \u2190 \u2192 keys.</p>`;
};

SCREENS.seq = () => `
<p class="eyebrow">${esc(SURVEYS.seq.title)}</p>
<h1>That\u2019s all the scenes.</h1>
<p class="lead">Before we show your matches:</p>
${form('seq', surveyHTML('seq'), 'See my matches')}`;

function rank() {
  return M.rankOz(S.basics, S.thresholds, PROFILES);
}

function noMatchesHTML(res) {
  return `
<p class="eyebrow">Your matches</p>
<h1>No matches yet</h1>
<p class="lead">${esc(res.message)}</p>
<div class="actions stack">
${res.loosen ? `<button class="btn btn-primary" type="button" data-act="loosen">Do that ${ICON.arrow}</button>` : ''}
<button class="btn ${res.loosen ? 'btn-secondary' : 'btn-primary'}" type="button" data-act="editBasics">Change my basics</button>
</div>`;
}

SCREENS.matches = () => {
  const res = rank();
  if (!res.matches.length) return noMatchesHTML(res);
  const shown = res.matches.slice(0, 5);
  const pick = shown[0].profile;
  const cards = shown.map((m, i) => {
    const p = m.profile;
    return `<label class="opt"><input type="radio" name="pick" value="${p.id}" data-name="${esc(p.name)}"${i === 0 ? ' checked' : ''}>
<span class="opt-body"><span class="avatar" aria-hidden="true">${initials(p.name)}</span>
<span class="match-main"><h3>${esc(p.name)}, ${p.age}${i === 0 ? ' <span class="badge">Best match</span>' : ''}</h3>
<p class="match-meta">${esc(p.area)} \u00b7 ${rent(p.rent)} \u00b7 from ${M.formatMonth(p.moveIn)}</p>
<p class="match-line">${esc(m.closeOn)}</p>
<p class="match-line"><b>Talk about:</b> ${esc(m.talk)}</p></span>
<span class="pct"><strong>${m.pct}%</strong><span>match</span></span></span></label>`;
  }).join('');
  const q = SURVEYS.picture_before.questions[0];
  return `
<p class="eyebrow">Your matches</p>
<h1>People who react like you</h1>
<p class="lead">Ranked by how close the scenes that bother you are. All fictional.</p>
${form('matches', `
<fieldset class="match-list"><legend class="sr-only">Choose someone to compare with</legend>${cards}</fieldset>
<div class="card">${questionHTML({ ...q, text: q.text.replace('{name}', '<span class="pick-name">{name}</span>') }, pick.name)}</div>`,
    `Compare with <span class="pick-name">${esc(pick.name)}</span>`)}`;
};

// Position on a 1..9 track (9 = never bothered).
const pos = (t) => ((Math.min(t, 9) - 1) / 8) * 100;

function sceneOrNever(topic, t, who) {
  if (t >= M.NEVER) return `${sceneHTML(topic, 8)}<figcaption><strong>${who}</strong>Nothing bothered ${who === 'You' ? 'you' : 'them'}, even this.</figcaption>`;
  return `${sceneHTML(topic, t)}<figcaption><strong>${who}</strong>${esc(sceneCaption(topic, t))}</figcaption>`;
}

SCREENS.compare = () => {
  const p = byId(S.top);
  const m = M.ozMatch(S.thresholds, p);
  const rows = m.gaps.map((g) => {
    const same = g.mine === g.theirs;
    const dots = same
      ? `<span class="dot both" data-css="left:${pos(g.mine)}%" title="You and ${esc(p.name)}"></span>`
      : `<span class="span" data-css="left:${Math.min(pos(g.mine), pos(g.theirs))}%;width:${Math.abs(pos(g.mine) - pos(g.theirs))}%"></span>
<span class="dot you" data-css="left:${pos(g.mine)}%" title="You"></span><span class="dot them" data-css="left:${pos(g.theirs)}%" title="${esc(p.name)}"></span>`;
    const badge = g.gap === 0 ? '<span class="badge">Same point</span>' : g.gap === 1 ? '<span class="badge">Very close</span>' : `<span class="badge warn">${g.gap} levels apart</span>`;
    return `<div class="row"><div class="gap-head"><strong>${M.TOPIC_NAMES[g.topic]}</strong>${badge}</div>
<div class="track" aria-label="You: ${M.thresholdLabel(g.mine)}. ${esc(p.name)}: ${M.thresholdLabel(g.theirs)}.">${dots}</div>
<div class="track-ends" aria-hidden="true"><span>Bothered early</span><span>Rarely bothered</span></div></div>`;
  }).join('');
  const details = m.gaps.map((g) => `
<div class="card"><div class="gap-head"><h2>${M.TOPIC_NAMES[g.topic]}</h2></div>
<p class="muted small">The first scene that bothers each of you.</p>
<div class="pair"><figure>${sceneOrNever(g.topic, g.mine, 'You')}</figure><figure>${sceneOrNever(g.topic, g.theirs, esc(p.name))}</figure></div>
${g.gap ? `<p class="small gap-note">${esc(M.gapText(g, p.name))}</p>` : ''}</div>`).join('');
  return `
<p class="eyebrow">Your match</p>
<h1>You and ${esc(p.name)}</h1>
<p class="lead">${esc(p.name)}, ${p.age} \u00b7 ${esc(p.area)} \u00b7 ${rent(p.rent)} a month \u00b7 free from ${M.formatMonth(p.moveIn)} \u00b7 <strong>${m.pct}% match</strong></p>
<div class="card gap-chart">
<div class="legend"><span><i class="you"></i>You</span><span><i class="them"></i>${esc(p.name)}</span></div>
${rows}</div>
<h2 class="section-title">Scene by scene</h2>
${details}
<div class="actions"><button class="btn btn-primary" type="button" data-act="compareDone">Continue ${ICON.arrow}</button></div>`;
};

SCREENS.picture_after = () => {
  const p = byId(S.top);
  return `
<p class="eyebrow">${esc(SURVEYS.picture_after.title)}</p>
<h1>Living with ${esc(p.name)}</h1>
${form('picture_after', surveyHTML('picture_after', p.name), `Chat with ${esc(p.name)}`)}`;
};

function whenBothers(topic, t) {
  return t >= M.NEVER ? 'never, honestly' : '\u201c' + sceneCaption(topic, t).replace(/\.$/, '') + '\u201d';
}

SCREENS.chat = () => {
  const p = byId(S.top);
  const g = M.ozMatch(S.thresholds, p).largest;
  const lines = [
    ['them', `Hi! Cozi says we could be a good fit. Want to come and see the flat in ${p.area}?`],
    ['you', g.gap === 0 ? 'Hi! Maybe. How do you like to run the flat?' : `Hi! Maybe. How do you feel about ${TOPIC_CHAT[g.topic]}?`],
    ['them', g.gap === 0 ? 'Pretty easy-going. Let\u2019s talk when we meet.' : `Honestly? It starts to bother me at about: ${whenBothers(g.topic, g.theirs)}`],
    ['them', 'Let\u2019s meet and talk properly.']
  ];
  let last = null;
  const chat = lines.map(([who, t]) => {
    const name = who !== last ? `<span class="bubble-name ${who}">${who === 'you' ? 'You' : esc(p.name)}</span>` : '';
    last = who;
    return `${name}<div class="bubble ${who}">${esc(t)}</div>`;
  }).join('');
  const tip = g.gap === 0
    ? `You and ${p.name} reacted the same to every scene. Ask how you\u2019d split chores.`
    : `Your biggest difference is ${M.TOPIC_NAMES[g.topic].toLowerCase()}: ${p.name} is bothered ${g.theirs < g.mine ? 'sooner' : 'later'} than you. Agree on it before you sign anything.`;
  return `
<p class="eyebrow">Your match</p>
<h1>Chat with ${esc(p.name)}</h1>
<div class="notice">Pretend chat. ${esc(p.name)} is fictional and nothing is sent.</div>
<div class="chat" aria-label="Chat">${chat}</div>
<div class="callout"><h3>Tip from Cozi</h3><p>${esc(tip)}</p></div>
<div class="actions"><button class="btn btn-primary" type="button" data-act="chatDone">Set up the meeting ${ICON.arrow}</button></div>`;
};

SCREENS.meet = () => {
  const p = byId(S.top);
  return `
<p class="eyebrow">${esc(SURVEYS.meet.title)}</p>
<h1>Meet ${esc(p.name)}?</h1>
<p class="lead">Nothing is sent to anyone.</p>
${form('meet', surveyHTML('meet', p.name), 'Next')}`;
};

SCREENS.end = () => `
<p class="eyebrow">Step 4</p>
<h1>${esc(SURVEYS.end.title)}</h1>
<p class="lead">${esc(SURVEYS.end.intro)}</p>
${form('end', surveyHTML('end'), 'Next')}`;

SCREENS.open = () => {
  const p = byId(S.top);
  return `
<p class="eyebrow">Last step</p>
<h1>${esc(SURVEYS.open.title)}</h1>
<p class="lead">${esc(SURVEYS.open.intro)}</p>
${form('open', surveyHTML('open', p.name), 'Finish')}`;
};

// End on a positive, useful moment (peak-end rule): their own home profile.
SCREENS.done = () => {
  const t = S.thresholds || {};
  const rows = M.TOPICS.map((topic) => `<div class="profile-row"><div class="thumb">${sceneHTML(topic, Math.min(t[topic] || 8, 8))}</div>
<p><strong>${M.TOPIC_NAMES[topic]}</strong><br><span class="muted">${t[topic] >= M.NEVER ? 'Hardly anything bothers you.' : 'Bothers you from: ' + esc(sceneCaption(topic, t[topic]))}</span></p></div>`).join('');
  return `
<section class="hero">
<p class="eyebrow">All done</p>
<h1>Thank you!</h1>
<p class="lead">Your answers help us build Cozi. Here\u2019s the home profile you made.</p>
</section>
<div class="card"><h2>Your home profile</h2>${rows}</div>`;
};

function resetHTML() {
  const n = S.pending.length;
  return `
<h1>Reset for a new tester?</h1>
<p class="lead">This clears this tester\u2019s progress from the device and starts again from the welcome screen.</p>
${n ? `<div class="callout"><h3>${n === 1 ? 'One step' : n + ' steps'} of answers not saved yet</h3><p>Keep the device online and try saving first, or these answers are lost.</p></div>
<div class="actions stack"><button class="btn btn-secondary" type="button" data-act="retrySave">Try saving now</button>` : '<p>Everything from this tester is saved.</p><div class="actions stack">'}
<button class="btn btn-primary" type="button" data-act="resetNow">Reset now</button>
<button class="btn btn-secondary" type="button" data-act="resetCancel">Cancel</button></div>`;
}

// ---------- form submits ----------
const SUBMIT = {};

SUBMIT.welcome = (fd, f) => {
  if (!fd.get('eligible') || !fd.get('agree')) return fail(f, 'Please tick both boxes to take part.');
  const w = window.innerWidth;
  save('start', {
    eligible: 'yes', consent: 'yes',
    device: w < 600 ? 'phone' : w < 1024 ? 'tablet' : 'desktop', screen_width: w,
    time_ms: stepMs('welcome')
  });
  go('basics');
};

SUBMIT.basics = (fd, f) => {
  const budget = val(fd, 'budget');
  let areas = fd.getAll('areas').map(String);
  const moveIn = val(fd, 'moveIn');
  const missing = [];
  if (budget == null) missing.push('a budget');
  if (!areas.length) missing.push('at least one area');
  if (!moveIn) missing.push('a move-in date');
  if (missing.length) return fail(f, 'Please choose ' + missing.join(', ') + '.');
  if (areas.includes(M.ANY_AREA)) areas = [M.ANY_AREA];
  const band = M.BUDGETS[Number(budget)];
  const editing = S.editBasics;
  S.basics = { budget: Number(budget), minRent: band.min, maxRent: band.max, areas, moveIn };
  S.editBasics = false;
  save(editing ? 'basics_edit' : 'basics', {
    budget: band.label, max_rent: band.max, areas: areas.join('|'), move_in: moveIn,
    time_ms: stepMs('basics')
  });
  if (editing) render();
  else go('intro');
};

SUBMIT.seq = (fd, f) => {
  const { values, missing } = readSurvey('seq', fd);
  if (missing.length) return fail(f, 'Please choose a number from 1 to 7.');
  save('seq', { ...values, time_ms: stepMs('seq') });
  go('matches');
};

SUBMIT.matches = (fd, f) => {
  const pick = val(fd, 'pick');
  const { values, missing } = readSurvey('picture_before', fd);
  if (missing.length) return fail(f, 'Please choose a number from 1 to 5.');
  const res = rank();
  const i = res.matches.findIndex((m) => m.profile.id === pick);
  S.top = pick;
  save('matches', {
    match_count: res.matches.length,
    match_list: res.matches.map((m) => m.profile.id + ':' + m.pct).join('|'),
    picked_id: pick, picked_rank: i + 1, picked_pct: res.matches[i].pct,
    ...values, picture_about: pick,
    time_ms: stepMs('matches')
  });
  go('compare');
};

SUBMIT.picture_after = (fd, f) => {
  const { values, missing } = readSurvey('picture_after', fd);
  if (missing.length) return fail(f, 'Please choose a number from 1 to 5.');
  save('picture_after', { ...values, picture_about: S.top, time_ms: stepMs('picture_after') });
  go('chat');
};

SUBMIT.meet = (fd, f) => {
  const { values, missing } = readSurvey('meet', fd);
  if (missing.length) return fail(f, 'Please answer both questions.');
  save('meet', { ...values, meet_with: S.top, time_ms: stepMs('meet') });
  go('end');
};

SUBMIT.end = (fd, f) => {
  const { values, missing } = readSurvey('end', fd);
  if (missing.length) return fail(f, `Please answer all ${missing.length === 1 ? 'the questions' : 'three scales'}.`);
  save('end', { ...values, time_ms: stepMs('end') });
  go('open');
};

SUBMIT.open = (fd) => {
  const { values } = readSurvey('open', fd);
  save('open', { ...values, time_ms: stepMs('open'), total_ms: Date.now() - S.startedAt, finished: 'yes' });
  go('done');
};

// ---------- actions ----------
const ACT = {};
ACT.startSwipe = () => {
  save('intro', { time_ms: stepMs('intro') });
  go('swipe');
};
ACT.swipe = (el) => answerSwipe(el.dataset.bothers === '1');

let answering = false;
function answerSwipe(bothers) {
  if (answering) return;
  answering = true;
  const p = plan();
  M.planAnswer(p, bothers);
  answering = false;
  if (M.planNext(p)) return render(false);
  S.thresholds = M.planThresholds(p);
  const c = M.planConsistency(p);
  const yn = (b) => (b ? 'bothers' : 'ok');
  const fields = { topic_order: p.order.join('|'), answers_count: p.answers.length };
  p.answers.forEach((a) => {
    fields['swipe_' + String(a.n).padStart(2, '0')] = `${a.topic}:${a.level}:${yn(a.bothers)}${a.repeat ? ':repeat' : ''}`;
  });
  for (const t of M.TOPICS) fields['threshold_' + t] = S.thresholds[t] >= M.NEVER ? 'never' : S.thresholds[t];
  Object.assign(fields, {
    consistency_scene: `${c.topic}:${c.level}`, consistency_first: yn(c.first), consistency_second: yn(c.second),
    consistency_same: c.same ? 'yes' : 'no', time_ms: stepMs('swipe')
  });
  save('swipe', fields);
  go('seq');
}

ACT.loosen = () => {
  const s = rank().loosen;
  if (!s) return;
  if (s.key === 'area') S.basics.areas = [M.ANY_AREA];
  else if (s.key === 'rent') {
    const i = M.BUDGETS.findIndex((x) => x.max >= s.rent);
    Object.assign(S.basics, { budget: i, minRent: M.BUDGETS[i].min, maxRent: M.BUDGETS[i].max });
  } else S.basics.moveIn = 'flexible';
  save('loosen', { filter: s.key, value: s.key === 'rent' ? s.rent : '' });
  render();
};
ACT.editBasics = () => { S.editBasics = true; render(); };
ACT.compareDone = () => {
  save('compare', { compared_with: S.top, time_ms: stepMs('compare') });
  go('picture_after');
};
ACT.chatDone = () => {
  save('chat', { tip_topic: M.ozMatch(S.thresholds, byId(S.top)).largest.topic, time_ms: stepMs('chat') });
  go('meet');
};
ACT.reset = () => { tick(); confirmingReset = true; render(); };
ACT.retrySave = async () => { await flush(); render(); };
ACT.resetCancel = () => {
  confirmingReset = false;
  if (S.timer) S.timer.start = Date.now(); // time on the reset screen is not counted
  render();
};
ACT.resetNow = () => {
  S = null; // stops pagehide from saving the old state back
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  location.reload(); // same link, new session
};

app.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  const fn = SUBMIT[f.dataset.form];
  if (fn) fn(new FormData(f), f);
});
app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el && ACT[el.dataset.act]) ACT[el.dataset.act](el);
});
app.addEventListener('change', (e) => {
  if (e.target.name !== 'pick') return;
  for (const el of app.querySelectorAll('.pick-name')) el.textContent = e.target.dataset.name;
});

// Fetch the two pictures that could come next (one per answer), so the next
// card appears at once on slow connections.
const preloaded = new Set();
function preload(q) {
  const src = q && sceneImagePath(q.topic, q.level);
  if (src && !preloaded.has(src)) { preloaded.add(src); new Image().src = src; }
}
function preloadFirst() { preload(M.planNext(plan())); }
function preloadNext() {
  if (!S.plan) return;
  for (const bothers of [true, false]) {
    const copy = JSON.parse(JSON.stringify(S.plan));
    M.planAnswer(copy, bothers);
    preload(M.planNext(copy));
  }
}

// ---------- swipe gesture: the card follows the finger ----------
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function bindSwipe() {
  const card = document.getElementById('swipe-card');
  if (!card) return;
  const ok = card.querySelector('.stamp.ok');
  const no = card.querySelector('.stamp.bothers');
  let x0 = null;
  let y0 = null;
  let dx = 0;
  let id = null;
  const set = (x) => {
    card.style.transform = `translateX(${x}px) rotate(${x / 24}deg)`;
    ok.style.opacity = Math.max(0, Math.min(1, x / 90));
    no.style.opacity = Math.max(0, Math.min(1, -x / 90));
  };
  card.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; id = e.pointerId;
    card.classList.remove('enter', 'settle');
  });
  card.addEventListener('pointermove', (e) => {
    if (x0 == null || e.pointerId !== id) return;
    dx = e.clientX - x0;
    const dy = e.clientY - y0;
    if (!card.classList.contains('dragging')) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return; // let vertical scrolling win
      card.classList.add('dragging');
      try { card.setPointerCapture(id); } catch (err) { /* ignore */ }
    }
    set(dx);
  });
  const end = (e) => {
    if (x0 == null || (e && e.pointerId !== id)) return;
    const dragging = card.classList.contains('dragging');
    card.classList.remove('dragging');
    x0 = null;
    if (!dragging) return;
    if (Math.abs(dx) > 90) {
      const bothers = dx < 0;
      if (reduceMotion()) return answerSwipe(bothers);
      card.classList.add('settle');
      set((bothers ? -1 : 1) * window.innerWidth);
      setTimeout(() => answerSwipe(bothers), 200);
    } else {
      card.classList.add('settle');
      set(0);
    }
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
}
document.addEventListener('keydown', (e) => {
  if (!S || S.step !== 'swipe' || confirmingReset || e.target.closest('input, textarea, select')) return;
  if (e.key === 'ArrowLeft') answerSwipe(true);
  if (e.key === 'ArrowRight') answerSwipe(false);
});

// ---------- start-up ----------
function message(title, text) {
  app.innerHTML = headerHTML('done') + `<main class="screen"><div class="screen-inner"><h1>${title}</h1><p class="lead">${text}</p></div></main>`;
}

async function init() {
  const q = new URLSearchParams(location.search);
  const code = (q.get('code') || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32) || 'NONE';
  const stored = loadState();
  if (stored && stored.v === 3 && (!q.get('code') || stored.code === code)) {
    S = stored;
  } else {
    try {
      const r = await fetch('/api/invite?code=' + encodeURIComponent(code));
      if (r.status === 404) return message('This invite link isn\u2019t valid', 'Please check the link you were sent.');
    } catch (e) { /* can't check right now: let the tester continue */ }
    S = freshState(code);
  }
  render();
  flush();
}

init();
