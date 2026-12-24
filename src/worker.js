// Cozi Worker. Static files in /public are served by Workers Static Assets;
// this only runs for /api/*. Jobs: check invite codes, save research answers
// to D1, and give the team a CSV export and a score summary.
// We never read or store IP addresses or other request metadata.

import { toCSV } from '../public/csv.js';
import { umuxLite, umuxLiteSus, npsScore } from '../public/surveys.js';

const MAX_FIELDS = 80;
const MAX_VALUE = 2000;
const COLS = ['created_at', 'app_version', 'session_id', 'invite_code', 'step', 'field', 'value'];

// Same as schema.sql. Runs once per Worker instance, so a new database works
// without a manual migration step.
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    app_version TEXT NOT NULL,
    batch_id TEXT NOT NULL,
    seq INTEGER NOT NULL,
    session_id TEXT NOT NULL,
    invite_code TEXT NOT NULL,
    step TEXT NOT NULL,
    field TEXT NOT NULL,
    value TEXT,
    UNIQUE (batch_id, seq))`,
  'CREATE INDEX IF NOT EXISTS answers_session ON answers (session_id)',
  'CREATE INDEX IF NOT EXISTS answers_field ON answers (field)'
];
let schemaReady = null;
function ensureSchema(db) {
  if (!schemaReady) {
    schemaReady = db.batch(SCHEMA.map((q) => db.prepare(q))).catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  return schemaReady;
}

// Optional INVITE_CODES secret: comma-separated codes. If it is not set, any
// code is accepted (codes then only tag the answers).
export function parseCodes(secret) {
  const set = new Set();
  for (const part of String(secret || '').split(',')) {
    const code = part.trim().split('=')[0].trim().toUpperCase();
    if (code) set.add(code);
  }
  return set;
}
export function codeAllowed(code, codes) {
  return codes.size === 0 || codes.has(String(code || '').toUpperCase());
}

export function validBatch(b, codes) {
  if (!b || typeof b !== 'object') return 'bad body';
  if (typeof b.batch !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(b.batch)) return 'bad batch';
  if (typeof b.session !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(b.session)) return 'bad session';
  if (typeof b.code !== 'string' || !/^[A-Za-z0-9-]{1,32}$/.test(b.code)) return 'bad code';
  if (!codeAllowed(b.code, codes)) return 'unknown code';
  if (typeof b.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(b.version)) return 'bad version';
  if (typeof b.step !== 'string' || !/^[a-z_]{1,32}$/.test(b.step)) return 'bad step';
  if (!Array.isArray(b.fields) || b.fields.length === 0 || b.fields.length > MAX_FIELDS) return 'bad fields';
  for (const f of b.fields) {
    if (!Array.isArray(f) || f.length !== 2) return 'bad field';
    if (typeof f[0] !== 'string' || !/^[a-z0-9_]{1,48}$/.test(f[0])) return 'bad field name';
    if (f[1] != null && String(f[1]).length > MAX_VALUE) return 'value too long';
  }
  return null;
}

// ---------- summary of the research scores ----------
const mean = (xs) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : null);
const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const share = (n, d) => (d ? Math.round((n / d) * 100) : null);

export const FUNNEL = ['start', 'basics', 'swipe', 'seq', 'matches', 'compare', 'picture_after', 'chat', 'meet', 'end', 'open'];

export function summarize(rows) {
  const sessions = new Map();
  for (const r of rows) {
    if (!sessions.has(r.session_id)) sessions.set(r.session_id, { steps: new Set(), f: {} });
    const s = sessions.get(r.session_id);
    s.steps.add(r.step);
    s.f[r.field] = r.value;
  }
  const all = [...sessions.values()];
  const s_ok = (x) => Number.isFinite(x);
  const num = (k) => all.map((s) => (s.f[k] === undefined || s.f[k] === '' ? NaN : Number(s.f[k]))).filter(s_ok);
  const pairs = all.filter((s) => s_ok(Number(s.f.picture_before)) && s_ok(Number(s.f.picture_after)));
  const umux = all
    .filter((s) => s_ok(Number(s.f.umux_capabilities)) && s_ok(Number(s.f.umux_ease)))
    .map((s) => [Number(s.f.umux_capabilities), Number(s.f.umux_ease)]);
  const meet = all.map((s) => s.f.meet).filter(Boolean);
  const csat = num('csat_match');
  const consistency = all.map((s) => s.f.consistency_same).filter(Boolean);
  const total = all.map((s) => Number(s.f.total_ms)).filter(s_ok);
  return {
    sessions: all.length,
    funnel: Object.fromEntries(FUNNEL.map((st) => [st, all.filter((s) => s.steps.has(st)).length])),
    completion_rate_pct: share(all.filter((s) => s.steps.has('end')).length, all.length),
    median_minutes: total.length ? Math.round((median(total) / 60000) * 10) / 10 : null,
    seq_mean_1_to_7: mean(num('seq')),
    picture_before_mean_1_to_5: mean(pairs.map((s) => Number(s.f.picture_before))),
    picture_after_mean_1_to_5: mean(pairs.map((s) => Number(s.f.picture_after))),
    picture_change_mean: mean(pairs.map((s) => Number(s.f.picture_after) - Number(s.f.picture_before))),
    picture_improved_pct: share(pairs.filter((s) => Number(s.f.picture_after) > Number(s.f.picture_before)).length, pairs.length),
    meet_yes_pct: share(meet.filter((m) => m === 'yes').length, meet.length),
    meet_maybe_pct: share(meet.filter((m) => m === 'maybe').length, meet.length),
    meet_no_pct: share(meet.filter((m) => m === 'no').length, meet.length),
    csat_mean_1_to_5: mean(csat),
    csat_satisfied_pct: share(csat.filter((x) => x >= 4).length, csat.length),
    umux_lite_mean_0_to_100: mean(umux.map(([a, b]) => umuxLite(a, b))),
    umux_lite_sus_equivalent: mean(umux.map(([a, b]) => umuxLiteSus(a, b))),
    nps: npsScore(num('nps')),
    nps_responses: num('nps').length,
    swipe_consistency_pct: share(consistency.filter((c) => c === 'yes').length, consistency.length),
    note: 'Small samples move these numbers a lot. Read them with the response counts in funnel.'
  };
}

// ---------- HTTP ----------
const json = (data, status = 200) =>
  new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
  });

function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
function authorized(request, url, env) {
  const auth = request.headers.get('authorization') || '';
  const given = auth.startsWith('Bearer ') ? auth.slice(7) : url.searchParams.get('key') || '';
  return Boolean(env.EXPORT_SECRET) && same(given, env.EXPORT_SECRET);
}

async function readRows(env, version) {
  await ensureSchema(env.DB);
  const sql = `SELECT ${COLS.join(', ')} FROM answers ${version ? 'WHERE app_version = ?' : ''} ORDER BY session_id, id`;
  const stmt = env.DB.prepare(sql);
  const { results } = await (version ? stmt.bind(version) : stmt).all();
  return results;
}

// Preview links (Cloudflare Workers Builds on non-main branches) only get the
// bindings listed under "previews" in wrangler.jsonc. Without a database there,
// saves answer 503: the app keeps them queued and the tester carries on.
const NO_DB = () => json({ ok: false, error: 'no database bound' }, 503);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const codes = parseCodes(env.INVITE_CODES);

    if (url.pathname === '/api/invite' && request.method === 'GET') {
      return codeAllowed(url.searchParams.get('code'), codes) ? json({ ok: true }) : json({ ok: false }, 404);
    }

    if (url.pathname === '/api/save' && request.method === 'POST') {
      // Testing is over: saving is closed unless the variable SAVES is set to
      // "open" in Cloudflare. A closed save still answers 200, so testers'
      // devices drop their queued answers instead of retrying for ever.
      if (env.SAVES !== 'open') return json({ ok: true, saved: false });
      let b;
      try {
        const raw = await request.text();
        if (raw.length > 100000) return json({ ok: false, error: 'too large' }, 413);
        b = JSON.parse(raw);
      } catch {
        return json({ ok: false, error: 'bad json' }, 400);
      }
      const err = validBatch(b, codes);
      if (err) return json({ ok: false, error: err }, 400);
      if (!env.DB) return NO_DB();
      await ensureSchema(env.DB);
      const stmt = env.DB.prepare(
        'INSERT OR IGNORE INTO answers (app_version, batch_id, seq, session_id, invite_code, step, field, value) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      );
      const code = b.code.toUpperCase();
      await env.DB.batch(
        b.fields.map(([field, value], i) =>
          stmt.bind(b.version, b.batch, i, b.session, code, b.step, field, value == null ? null : String(value))
        )
      );
      return json({ ok: true });
    }

    if ((url.pathname === '/api/export' || url.pathname === '/api/summary') && request.method === 'GET') {
      if (!authorized(request, url, env)) return json({ ok: false }, 401);
      if (!env.DB) return NO_DB();
      const rows = await readRows(env, url.searchParams.get('version'));
      if (url.pathname === '/api/summary') return json(summarize(rows));
      return new Response(toCSV(COLS, rows), {
        headers: {
          'content-type': 'text/csv; charset=utf-8',
          'content-disposition': 'attachment; filename="cozi-results.csv"',
          'cache-control': 'no-store'
        }
      });
    }

    if (url.pathname.startsWith('/api/')) return json({ ok: false }, 404);
    return env.ASSETS.fetch(request);
  }
};
