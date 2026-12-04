// Cozi test Worker. Only three jobs: check invite codes, save results, export CSV.
// Static files in /public are served by Workers Static Assets before this runs.
// We never read or store IP addresses or other request metadata.

const IDEAS = new Set(['ryan', 'oz']);
const RECORD_IDEAS = new Set(['ryan', 'oz', 'shared', 'both']);
const MAX_FIELDS = 80;
const MAX_VALUE = 2000;

// INVITE_CODES secret: comma-separated CODE=idea pairs, e.g. "AB12=ryan,CD34=oz".
// A code without "=idea" opens Ryan's idea first.
export function parseCodes(secret) {
  const map = new Map();
  for (const part of String(secret || '').split(',')) {
    const [code, idea] = part.trim().split('=').map((s) => (s || '').trim());
    if (!code) continue;
    map.set(code.toUpperCase(), IDEAS.has((idea || '').toLowerCase()) ? idea.toLowerCase() : 'ryan');
  }
  return map;
}

export function csvCell(v) {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function toCSV(columns, rows) {
  const lines = [columns.join(',')];
  for (const r of rows) lines.push(columns.map((c) => csvCell(r[c])).join(','));
  return lines.join('\r\n') + '\r\n';
}

export function validBatch(b, codes) {
  if (!b || typeof b !== 'object') return 'bad body';
  if (typeof b.batch !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(b.batch)) return 'bad batch';
  if (typeof b.session !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(b.session)) return 'bad session';
  if (typeof b.code !== 'string' || !codes.has(b.code.toUpperCase())) return 'bad code';
  if (!RECORD_IDEAS.has(b.idea)) return 'bad idea';
  if (b.first != null && !IDEAS.has(b.first)) return 'bad first';
  if (typeof b.step !== 'string' || !/^[a-z_]{1,32}$/.test(b.step)) return 'bad step';
  if (!Array.isArray(b.fields) || b.fields.length === 0 || b.fields.length > MAX_FIELDS) return 'bad fields';
  for (const f of b.fields) {
    if (!Array.isArray(f) || f.length !== 2) return 'bad field';
    if (typeof f[0] !== 'string' || !/^[a-z0-9_]{1,48}$/.test(f[0])) return 'bad field name';
    if (f[1] != null && String(f[1]).length > MAX_VALUE) return 'value too long';
  }
  return null;
}

// Same as migrations/0001_init.sql. Runs once per Worker instance so a freshly
// created database works without a manual migration step.
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    batch_id TEXT NOT NULL, seq INTEGER NOT NULL, session_id TEXT NOT NULL,
    invite_code TEXT NOT NULL, first_idea TEXT, idea TEXT NOT NULL, step TEXT NOT NULL,
    field TEXT NOT NULL, value TEXT, UNIQUE (batch_id, seq))`,
  'CREATE INDEX IF NOT EXISTS results_session ON results (session_id)'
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

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
  });

// Constant-time-ish string compare for the export secret.
function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const codes = parseCodes(env.INVITE_CODES);

    if (url.pathname === '/api/invite' && request.method === 'GET') {
      const code = (url.searchParams.get('code') || '').toUpperCase();
      if (!codes.has(code)) return json({ ok: false }, 404);
      return json({ ok: true, first: codes.get(code) });
    }

    if (url.pathname === '/api/save' && request.method === 'POST') {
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
      await ensureSchema(env.DB);
      const stmt = env.DB.prepare(
        'INSERT OR IGNORE INTO results (batch_id, seq, session_id, invite_code, first_idea, idea, step, field, value) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      const code = b.code.toUpperCase();
      await env.DB.batch(
        b.fields.map(([field, value], i) =>
          stmt.bind(b.batch, i, b.session, code, b.first || null, b.idea, b.step, field, value == null ? null : String(value))
        )
      );
      return json({ ok: true });
    }

    if (url.pathname === '/api/export' && request.method === 'GET') {
      const auth = request.headers.get('authorization') || '';
      const given = auth.startsWith('Bearer ') ? auth.slice(7) : url.searchParams.get('key') || '';
      if (!env.EXPORT_SECRET || !same(given, env.EXPORT_SECRET)) return json({ ok: false }, 401);
      await ensureSchema(env.DB);
      const cols = ['created_at', 'session_id', 'invite_code', 'first_idea', 'idea', 'step', 'field', 'value'];
      const { results } = await env.DB.prepare(
        `SELECT ${cols.join(', ')} FROM results ORDER BY session_id, id`
      ).all();
      return new Response(toCSV(cols, results), {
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
