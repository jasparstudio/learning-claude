// Learning Platform by Jaspar Studio · HTTP server. Node only, no dependencies.
// Serves ../public and a small JSON API. Data lives in SQLite on the /data volume.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize, sep } from 'node:path';
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash, randomInt } from 'node:crypto';
import { promisify } from 'node:util';
import { one, all, run, tx, getSetting, setSetting } from './db.mjs';
import {
  TRACKS, TRACK, ITEM, TITLE_TO_ITEM, EXAM, XP, LEVELS, BADGES, MEDAL_RANK,
  medalFor, levelFor, streakOf, touch, tick, weekCount, weekKey, bestByTrack, examXp,
  evalBadges, xpOf, drawPaper, validateBank, certNo, shortName, checkGoal
} from './logic.mjs';

const scrypt = promisify(scryptCb);
const PORT = Number(process.env.PORT || 3000);
const PUBLIC = new URL('../public/', import.meta.url).pathname;
const COOKIE = 'lp_s';
const SESSION_DAYS = 30;
const LOCK_AFTER = 5, LOCK_MINUTES = 15;

// ---------- small helpers ----------
const now = () => Date.now();
const sha = s => createHash('sha256').update(s).digest('hex');
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code = n => Array.from({ length: n }, () => ALPHA[randomInt(ALPHA.length)]).join('');

async function hashPin(pin) {
  const salt = randomBytes(16);
  const h = await scrypt(pin, salt, 32, { N: 16384, r: 8, p: 1 });
  return 's1$' + salt.toString('hex') + '$' + h.toString('hex');
}
async function checkPin(pin, stored) {
  if (!stored || !stored.startsWith('s1$')) return false;
  const [, salt, hex] = stored.split('$');
  const h = await scrypt(pin, Buffer.from(salt, 'hex'), 32, { N: 16384, r: 8, p: 1 });
  const want = Buffer.from(hex, 'hex');
  return want.length === h.length && timingSafeEqual(want, h);
}

const nameKey = s => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
function cleanName(s) {
  if (typeof s !== 'string') return null;
  const n = s.normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (n.length < 2 || n.length > 60) return null;
  if (!/^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u.test(n)) return null;
  return n;
}
function pinProblem(pin) {
  if (typeof pin !== 'string' || !/^\d{6}$/.test(pin)) return 'Your PIN must be 6 digits.';
  if (/^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) return 'Choose a less obvious PIN.';
  return null;
}

// ---------- boot: invite code and admin claim ----------
// Group invite codes (v2.1). The first start after the upgrade keeps the old single code as "General".
function newInviteCode() { let c; do { c = 'JS-' + code(6); } while (one('SELECT 1 FROM invites WHERE code = ?', c)); return c; }
if (!one('SELECT 1 FROM invites LIMIT 1')) {
  const g = run('INSERT INTO invites(name, code, active, created_at) VALUES(?, ?, 1, ?)', 'General', getSetting('invite') || newInviteCode(), now());
  run("UPDATE users SET invite_id = ? WHERE invite_id IS NULL AND role <> 'admin'", Number(g.lastInsertRowid));
}
function bootClaim() {
  if (one("SELECT 1 FROM users WHERE role = 'admin'")) { setSetting('claim_hash', ''); return; }
  const c = code(5) + '-' + code(5);
  setSetting('claim_hash', sha(c));
  console.log('[learning] No admin yet. One-use admin claim code: ' + c + ' (register with it as the invite code).');
}
bootClaim();

// ---------- rate limit (per IP, auth routes) ----------
const hits = new Map();
function limited(ip, max = 30, windowMs = 15 * 60 * 1000) {
  const t = now(); const h = (hits.get(ip) || []).filter(x => t - x < windowMs);
  h.push(t); hits.set(ip, h);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some(x => t - x < windowMs)) hits.delete(k);
  return h.length > max;
}
const ipOf = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '?';

// ---------- http plumbing ----------
const SEC_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'"
};
function send(res, status, body, headers = {}) {
  const isBuf = Buffer.isBuffer(body);
  const data = isBuf ? body : JSON.stringify(body);
  res.writeHead(status, { ...SEC_HEADERS, 'Cache-Control': 'no-store', ...(isBuf ? {} : { 'Content-Type': 'application/json; charset=utf-8' }), ...headers });
  res.end(data);
}
class HttpError extends Error { constructor(status, msg, extra) { super(msg); this.status = status; this.extra = extra; } }
const fail = (status, msg, extra) => { throw new HttpError(status, msg, extra); };

async function body(req, limit = 16 * 1024) {
  const ct = String(req.headers['content-type'] || '');
  if (!ct.startsWith('application/json')) fail(415, 'Send JSON.');
  if (req.headers['x-lp'] !== '1') fail(403, 'Missing request header.');
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > limit) fail(413, 'Too large.'); chunks.push(c); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { fail(400, 'Bad JSON.'); }
}

function cookies(req) {
  const out = {};
  for (const p of String(req.headers.cookie || '').split(';')) { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = p.slice(i + 1).trim(); }
  return out;
}
function secure(req) { return req.headers['x-forwarded-proto'] === 'https' || process.env.COOKIE_SECURE === '1'; }
function sessionCookie(req, token, maxAge) {
  return COOKIE + '=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + maxAge + (secure(req) ? '; Secure' : '');
}
function startSession(req, uid) {
  const token = randomBytes(32).toString('base64url');
  run('INSERT INTO sessions(token_hash, user_id, created_at, expires_at) VALUES(?, ?, ?, ?)', sha(token), uid, now(), now() + SESSION_DAYS * 86400000);
  run('DELETE FROM sessions WHERE expires_at < ?', now());
  return sessionCookie(req, token, SESSION_DAYS * 86400);
}
function currentUser(req) {
  const t = cookies(req)[COOKIE];
  if (!t || t.length > 100) return null;
  const s = one('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?', sha(t));
  if (!s || s.expires_at < now()) return null;
  return one('SELECT * FROM users WHERE id = ?', s.user_id) || null;
}
const needUser = req => currentUser(req) || fail(401, 'Please sign in.');
const needAdmin = req => { const u = needUser(req); if (u.role !== 'admin') fail(403, 'Admins only.'); return u; };

// ---------- exams ----------
function bankRow(track) { return one('SELECT * FROM banks WHERE track = ?', track); }
function approvedBank(track) { const b = bankRow(track); return b && b.status === 'approved' ? b : null; }
function trackDone(uid, k) {
  const done = new Set(all('SELECT item_id FROM progress WHERE user_id = ?', uid).map(r => r.item_id));
  return TRACK[k].items.every(i => done.has(i.id));
}
function lastSubmitted(uid, track) { return one('SELECT submitted_at FROM attempts WHERE user_id = ? AND track = ? AND submitted_at IS NOT NULL ORDER BY submitted_at DESC LIMIT 1', uid, track); }
function openAttempt(uid, track) { return one('SELECT * FROM attempts WHERE user_id = ? AND track = ? AND submitted_at IS NULL ORDER BY started_at DESC LIMIT 1', uid, track); }

function paperView(a) {
  const paper = JSON.parse(a.paper);
  return {
    id: a.id, track: a.track, trackName: TRACK[a.track].name, deadline: a.deadline, now: now(), seconds: EXAM.seconds,
    answers: JSON.parse(a.answers), flags: JSON.parse(a.flags),
    questions: paper.map((p, n) => ({ n, section: p.section, q: p.q, options: p.perm.map(i => p.options[i]) }))
  };
}

function finalize(a) {
  if (a.submitted_at) return JSON.parse(a.result);
  const uid = a.user_id;
  const levelBefore = levelFor(xpOf(uid)).no;
  const badgesBefore = new Set(all('SELECT badge FROM badges WHERE user_id = ?', uid).map(r => r.badge));
  const paper = JSON.parse(a.paper), answers = JSON.parse(a.answers);
  const submittedAt = Math.min(now(), a.deadline);
  const secs = {};
  let correct = 0;
  const review = paper.map((p, n) => {
    const ch = answers[n];
    const right = ch != null && p.perm[ch] === p.answer;
    if (right) correct++;
    (secs[p.section] ||= { name: p.section, right: 0, total: 0 }).total++;
    if (right) secs[p.section].right++;
    const item = p.source === 'Request builder' ? { title: 'Request builder', url: '#prompts' } : (p.source && TITLE_TO_ITEM[p.source]);
    return { n, section: p.section, q: p.q, right, answered: ch != null, explain: right ? (p.explain || null) : null, revisit: item ? { title: item.title, url: item.url } : null };
  });
  const total = paper.length;
  const score = Math.round((correct / total) * 100);
  const medal = medalFor(score);
  return tx(() => {
    run('UPDATE attempts SET submitted_at = ?, correct = ?, total = ?, score = ?, medal = ? WHERE id = ?', submittedAt, correct, total, score, medal, a.id);
    const xpGain = examXp(uid, a.track, medal);
    let cert = null;
    if (medal !== 'none') cert = issueCert(uid, a.track, medal, score);
    if (medal !== 'none') maybePractitioner(uid);
    touch(uid);
    evalBadges(uid);
    const newBadges = all('SELECT badge FROM badges WHERE user_id = ?', uid).map(r => r.badge).filter(b => !badgesBefore.has(b));
    const lvl = levelFor(xpOf(uid));
    const attemptNo = one('SELECT COUNT(*) n FROM attempts WHERE user_id = ? AND track = ? AND submitted_at IS NOT NULL', uid, a.track).n;
    const result = {
      id: a.id, track: a.track, trackName: TRACK[a.track].name, correct, total, score, medal, passed: medal !== 'none',
      stars: MEDAL_RANK[medal], xpGain, newBadges, levelUp: lvl.no > levelBefore ? lvl : null,
      seconds: Math.round((submittedAt - a.started_at) / 1000), attemptNo,
      sections: Object.values(secs), review, cert,
      retakeAt: submittedAt + EXAM.retakeHours * 3600000
    };
    run('UPDATE attempts SET result = ? WHERE id = ?', JSON.stringify(result), a.id);
    return result;
  });
}

function finalizeExpired(uid) {
  for (const a of all('SELECT * FROM attempts WHERE user_id = ? AND submitted_at IS NULL AND deadline + ? < ?', uid, EXAM.graceSeconds * 1000, now())) finalize(a);
}

function issueCert(uid, track, medal, score) {
  const u = one('SELECT name FROM users WHERE id = ?', uid);
  const c = one('SELECT * FROM certificates WHERE user_id = ? AND track = ?', uid, track);
  if (!c) {
    const no = certNo();
    run('INSERT INTO certificates(no, user_id, track, medal, score, name, issued_at) VALUES(?, ?, ?, ?, ?, ?, ?)', no, uid, track, medal, score, u.name, now());
    return no;
  }
  if (MEDAL_RANK[medal] > MEDAL_RANK[c.medal] || (medal === c.medal && score > (c.score || 0))) {
    run('UPDATE certificates SET medal = ?, score = ?, name = ?, issued_at = ? WHERE no = ?', medal, score, u.name, now(), c.no);
  }
  return c.no;
}
function maybePractitioner(uid) {
  const best = bestByTrack(uid);
  if (!TRACKS.every(t => best[t.k] && best[t.k].medal !== 'none')) return;
  const low = TRACKS.map(t => best[t.k].medal).sort((x, y) => MEDAL_RANK[x] - MEDAL_RANK[y])[0];
  issueCert(uid, 0, low, null);
}

// ---------- learner state ----------
function trackName(k) { return k === 0 ? 'Claude Practitioner' : TRACK[k].name; }

function stateFor(u) {
  finalizeExpired(u.id);
  const doneRows = all('SELECT item_id, done_at FROM progress WHERE user_id = ? ORDER BY done_at DESC', u.id);
  const done = new Set(doneRows.map(r => r.item_id));
  const xp = xpOf(u.id);
  const best = bestByTrack(u.id);
  const tracks = {};
  for (const t of TRACKS) {
    const bank = approvedBank(t.k);
    const last = lastSubmitted(u.id, t.k);
    const open = openAttempt(u.id, t.k);
    const retakeAt = last ? last.submitted_at + EXAM.retakeHours * 3600000 : null;
    tracks[t.k] = {
      done: t.items.filter(i => done.has(i.id)).length, total: t.items.length,
      best: best[t.k] || null,
      exam: {
        ready: !!bank, unlocked: t.items.every(i => done.has(i.id)),
        retakeAt: retakeAt && retakeAt > now() ? retakeAt : null,
        open: open ? open.id : null,
        attempts: one('SELECT COUNT(*) n FROM attempts WHERE user_id = ? AND track = ? AND submitted_at IS NOT NULL', u.id, t.k).n
      }
    };
  }
  const fame = all(`SELECT c.track, c.medal, c.issued_at, u.name FROM certificates c JOIN users u ON u.id = c.user_id
                    WHERE u.fame = 1 AND c.revoked = 0 ORDER BY c.issued_at DESC LIMIT 8`)
    .map(r => ({ name: shortName(r.name), track: trackName(r.track), medal: r.medal, at: r.issued_at }));
  return {
    user: { id: u.id, name: u.name, role: u.role, fame: !!u.fame, goal: u.weekly_goal, createdAt: u.created_at },
    xp, level: levelFor(xp), levels: LEVELS, xpRules: XP, exam: EXAM,
    done: [...done], lastItem: doneRows.length ? doneRows[0].item_id : null,
    week: { count: weekCount(u.id), goal: u.weekly_goal, key: weekKey() },
    streak: streakOf(u.id),
    badges: all('SELECT badge, at FROM badges WHERE user_id = ?', u.id),
    badgeList: BADGES.map(([id, name, how, icon]) => ({ id, name, how, icon })),
    tracks,
    certs: all('SELECT no, track, medal, score, name, issued_at FROM certificates WHERE user_id = ? AND revoked = 0 ORDER BY track', u.id)
      .map(c => ({ no: c.no, track: c.track, trackName: trackName(c.track), medal: c.medal, score: c.score, name: c.name, issuedAt: c.issued_at })),
    fame,
    news: all('SELECT id, title, url, kind, minutes, added_at FROM news ORDER BY added_at DESC LIMIT 5')
  };
}

// ---------- admin ----------
function adminOverview() {
  const users = all('SELECT u.id, u.name, u.role, u.fame, u.created_at, u.last_seen, u.locked_until, u.reset_expires, i.name invite_name FROM users u LEFT JOIN invites i ON i.id = u.invite_id ORDER BY COALESCE(u.last_seen, u.created_at) DESC');
  const certs = all('SELECT medal, track FROM certificates WHERE revoked = 0 AND track > 0');
  const learners = users.map(u => {
    const best = bestByTrack(u.id);
    const xp = xpOf(u.id);
    return {
      id: u.id, name: u.name, role: u.role, level: levelFor(xp), xp,
      items: one('SELECT COUNT(*) n FROM progress WHERE user_id = ?', u.id).n,
      medals: TRACKS.map(t => (best[t.k] ? best[t.k].medal : 'none')),
      lastSeen: u.last_seen, createdAt: u.created_at, joinedWith: u.invite_name || null,
      locked: !!(u.locked_until && u.locked_until > now()), resetPending: !!(u.reset_expires && u.reset_expires > now())
    };
  });
  const banks = TRACKS.map(t => {
    const b = bankRow(t.k);
    const taken = one('SELECT COUNT(*) n FROM attempts WHERE track = ? AND submitted_at IS NOT NULL', t.k).n;
    const passed = one("SELECT COUNT(*) n FROM attempts WHERE track = ? AND submitted_at IS NOT NULL AND medal <> 'none'", t.k).n;
    return { track: t.k, name: t.name, status: b ? b.status : 'none', version: b ? b.version : null, count: b ? JSON.parse(b.questions).length : 0, uploadedAt: b ? b.uploaded_at : null, approvedAt: b ? b.approved_at : null, taken, passed };
  });
  const week = now() - 7 * 86400000;
  return {
    kpi: {
      learners: users.length, activeWeek: users.filter(u => u.last_seen && u.last_seen > week).length,
      ticks: one('SELECT COUNT(*) n FROM progress').n,
      exams: one('SELECT COUNT(*) n FROM attempts WHERE submitted_at IS NOT NULL').n,
      passed: one("SELECT COUNT(*) n FROM attempts WHERE submitted_at IS NOT NULL AND medal <> 'none'").n,
      certs: certs.length, gold: certs.filter(c => c.medal === 'gold').length, silver: certs.filter(c => c.medal === 'silver').length, bronze: certs.filter(c => c.medal === 'bronze').length
    },
    invites: all('SELECT i.id, i.name, i.code, i.active, i.created_at createdAt, (SELECT COUNT(*) FROM users u WHERE u.invite_id = i.id) joined FROM invites i ORDER BY i.active DESC, i.created_at DESC'),
    invite: (one('SELECT code FROM invites WHERE active = 1 ORDER BY created_at LIMIT 1') || {}).code || null,
    learners, banks,
    news: all('SELECT id, title, url, kind, minutes, added_at FROM news ORDER BY added_at DESC'),
    certificates: all('SELECT c.no, c.track, c.medal, c.score, c.name, c.issued_at, c.revoked FROM certificates c ORDER BY c.issued_at DESC LIMIT 200')
      .map(c => ({ ...c, trackName: trackName(c.track) }))
  };
}

// ---------- routes ----------
const routes = [];
const on = (method, pattern, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn });

on('GET', '/healthz', () => ({ ok: true }));

on('POST', '/api/register', async (req) => {
  if (limited(ipOf(req))) fail(429, 'Too many tries. Wait 15 minutes.');
  const b = await body(req);
  const name = cleanName(b.name);
  if (!name) fail(400, 'Enter your name as it should appear on your certificate (letters only).');
  const pp = pinProblem(b.pin); if (pp) fail(400, pp);
  const invite = String(b.invite || '').trim().toUpperCase();
  const claim = getSetting('claim_hash');
  const isClaim = !!claim && sha(invite) === claim;
  const inv = isClaim ? null : one('SELECT id FROM invites WHERE code = ? AND active = 1', invite);
  if (!isClaim && !inv) fail(400, 'That invite code is not right. Ask the person who invited you.');
  if (one('SELECT 1 FROM users WHERE name_key = ?', nameKey(name))) fail(409, 'That name is already registered. If it is you, sign in. If not, add a middle initial.');
  const pinHash = await hashPin(b.pin);
  const uid = tx(() => {
    const r = run('INSERT INTO users(name, name_key, pin_hash, role, fame, created_at, last_seen, invite_id) VALUES(?, ?, ?, ?, ?, ?, ?, ?)',
      name, nameKey(name), pinHash, isClaim ? 'admin' : 'learner', b.fame ? 1 : 0, now(), now(), inv ? inv.id : null);
    if (isClaim) setSetting('claim_hash', '');
    return Number(r.lastInsertRowid);
  });
  touch(uid); evalBadges(uid);
  return [200, { ok: true }, { 'Set-Cookie': startSession(req, uid) }];
});

on('POST', '/api/login', async (req) => {
  if (limited(ipOf(req))) fail(429, 'Too many tries. Wait 15 minutes.');
  const b = await body(req);
  const name = cleanName(b.name);
  const u = name && one('SELECT * FROM users WHERE name_key = ?', nameKey(name));
  if (u && u.locked_until && u.locked_until > now()) fail(423, 'Too many wrong PINs. Try again after ' + Math.ceil((u.locked_until - now()) / 60000) + ' minutes, or ask the admin.');
  const ok = u ? await checkPin(String(b.pin || ''), u.pin_hash) : (await hashPin('000000'), false);
  if (!ok) {
    if (u) {
      const fails = u.fails + 1;
      run('UPDATE users SET fails = ?, locked_until = ? WHERE id = ?', fails >= LOCK_AFTER ? 0 : fails, fails >= LOCK_AFTER ? now() + LOCK_MINUTES * 60000 : null, u.id);
    }
    fail(401, 'Name or PIN not right.');
  }
  run('UPDATE users SET fails = 0, locked_until = NULL WHERE id = ?', u.id);
  touch(u.id);
  return [200, { ok: true }, { 'Set-Cookie': startSession(req, u.id) }];
});

on('POST', '/api/reset', async (req) => {
  if (limited(ipOf(req))) fail(429, 'Too many tries. Wait 15 minutes.');
  const b = await body(req);
  const name = cleanName(b.name);
  const u = name && one('SELECT * FROM users WHERE name_key = ?', nameKey(name));
  const c = String(b.code || '').trim().toUpperCase();
  if (!u || !u.reset_hash || !u.reset_expires || u.reset_expires < now() || sha(c) !== u.reset_hash) fail(400, 'That reset code is not right or has expired. Ask the admin for a new one.');
  const pp = pinProblem(b.pin); if (pp) fail(400, pp);
  run('UPDATE users SET pin_hash = ?, reset_hash = NULL, reset_expires = NULL, fails = 0, locked_until = NULL WHERE id = ?', await hashPin(b.pin), u.id);
  run('DELETE FROM sessions WHERE user_id = ?', u.id);
  touch(u.id);
  return [200, { ok: true }, { 'Set-Cookie': startSession(req, u.id) }];
});

on('POST', '/api/logout', async (req) => {
  await body(req);
  const t = cookies(req)[COOKIE];
  if (t) run('DELETE FROM sessions WHERE token_hash = ?', sha(t));
  return [200, { ok: true }, { 'Set-Cookie': sessionCookie(req, '', 0) }];
});

on('GET', '/api/state', (req) => stateFor(needUser(req)));

on('POST', '/api/tick', async (req) => {
  const u = needUser(req); const b = await body(req);
  if (!ITEM[b.item]) fail(400, 'Unknown item.');
  const before = new Set(all('SELECT badge FROM badges WHERE user_id = ?', u.id).map(r => r.badge));
  tx(() => { tick(u.id, b.item, !!b.done); touch(u.id); evalBadges(u.id); });
  const s = stateFor(u);
  s.newBadges = s.badges.map(x => x.badge).filter(x => !before.has(x));
  return s;
});

on('POST', '/api/settings', async (req) => {
  const u = needUser(req); const b = await body(req);
  const goal = [3, 5, 10].includes(b.goal) ? b.goal : u.weekly_goal;
  run('UPDATE users SET fame = ?, weekly_goal = ? WHERE id = ?', b.fame == null ? u.fame : (b.fame ? 1 : 0), goal, u.id);
  checkGoal(u.id);
  return stateFor(one('SELECT * FROM users WHERE id = ?', u.id));
});

on('POST', '/api/pin', async (req) => {
  const u = needUser(req); const b = await body(req);
  if (limited('pin:' + u.id, 10)) fail(429, 'Too many tries. Wait 15 minutes.');
  if (!(await checkPin(String(b.old || ''), u.pin_hash))) fail(400, 'Your current PIN is not right.');
  const pp = pinProblem(b.pin); if (pp) fail(400, pp);
  run('UPDATE users SET pin_hash = ? WHERE id = ?', await hashPin(b.pin), u.id);
  return { ok: true };
});

on('POST', '/api/event', async (req) => {
  const u = needUser(req); const b = await body(req);
  if (b.kind !== 'prompt') fail(400, 'Unknown event.');
  if (limited('prompt:' + u.id, 30, 60 * 60 * 1000)) return { ok: true };
  const before = new Set(all('SELECT badge FROM badges WHERE user_id = ?', u.id).map(r => r.badge));
  run("INSERT INTO events(user_id, kind, ref, xp, at) VALUES(?, 'prompt', ?, 0, ?)", u.id, String(now()), now());
  touch(u.id); evalBadges(u.id);
  const fresh = all('SELECT badge FROM badges WHERE user_id = ?', u.id).map(r => r.badge).filter(x => !before.has(x));
  return { ok: true, newBadges: fresh };
});

on('POST', '/api/exam/start', async (req) => {
  const u = needUser(req); const b = await body(req);
  const k = Number(b.track);
  if (!TRACK[k]) fail(400, 'Unknown track.');
  finalizeExpired(u.id);
  const open = openAttempt(u.id, k);
  if (open) return paperView(open);
  const bank = approvedBank(k);
  if (!bank) fail(409, 'This exam opens soon.');
  if (!trackDone(u.id, k)) fail(409, 'Tick every item in the track to unlock the exam.');
  const last = lastSubmitted(u.id, k);
  if (last && last.submitted_at + EXAM.retakeHours * 3600000 > now()) fail(409, 'You can retake this exam after 24 hours.', { retakeAt: last.submitted_at + EXAM.retakeHours * 3600000 });
  const qs = JSON.parse(bank.questions);
  const byId = Object.fromEntries(qs.map(x => [x.id, x]));
  const paper = drawPaper(qs).map(p => { const x = byId[p.id]; return { id: x.id, perm: p.perm, section: x.section, q: x.q, options: x.options, answer: x.answer, source: x.source || null, explain: x.explain || null }; });
  const id = randomBytes(12).toString('base64url');
  const t = now();
  run('INSERT INTO attempts(id, user_id, track, bank_version, paper, answers, flags, started_at, deadline) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id, u.id, k, bank.version, JSON.stringify(paper), JSON.stringify(paper.map(() => null)), JSON.stringify(paper.map(() => false)), t, t + EXAM.seconds * 1000);
  touch(u.id);
  return paperView(one('SELECT * FROM attempts WHERE id = ?', id));
});

function myAttempt(req, id) {
  const u = needUser(req);
  const a = one('SELECT * FROM attempts WHERE id = ?', id);
  if (!a || a.user_id !== u.id) fail(404, 'Exam not found.');
  return a;
}

on('GET', '/api/exam/:id', (req, p) => {
  const a = myAttempt(req, p.id);
  if (a.submitted_at) return { submitted: true, result: JSON.parse(a.result) };
  if (a.deadline + EXAM.graceSeconds * 1000 < now()) return { submitted: true, result: finalize(a) };
  return paperView(a);
});

on('POST', '/api/exam/:id/answer', async (req, p) => {
  const a = myAttempt(req, p.id); const b = await body(req);
  if (a.submitted_at) fail(409, 'This exam is already submitted.');
  if (a.deadline + EXAM.graceSeconds * 1000 < now()) fail(409, 'Time is up.');
  const answers = JSON.parse(a.answers), flags = JSON.parse(a.flags);
  const n = Number(b.n);
  if (!Number.isInteger(n) || n < 0 || n >= answers.length) fail(400, 'Unknown question.');
  if (b.choice !== undefined) { if (b.choice !== null && (!Number.isInteger(b.choice) || b.choice < 0 || b.choice > 3)) fail(400, 'Bad answer.'); answers[n] = b.choice; }
  if (b.flag !== undefined) flags[n] = !!b.flag;
  run('UPDATE attempts SET answers = ?, flags = ? WHERE id = ?', JSON.stringify(answers), JSON.stringify(flags), a.id);
  return { ok: true, answers, flags, deadline: a.deadline, now: now() };
});

on('POST', '/api/exam/:id/submit', async (req, p) => {
  const a = myAttempt(req, p.id); await body(req);
  return finalize(a);
});

on('GET', '/api/verify/:no', (req, p) => {
  if (limited('verify:' + ipOf(req), 60)) fail(429, 'Too many checks. Wait a few minutes.');
  const no = decodeURIComponent(p.no).trim().toUpperCase();
  if (!/^JS-LP-\d{4}-\d{4,6}$/.test(no)) return { valid: false };
  const c = one('SELECT * FROM certificates WHERE no = ?', no);
  if (!c) return { valid: false };
  if (c.revoked) return { valid: false, revoked: true };
  return { valid: true, no: c.no, name: c.name, track: c.track, trackName: trackName(c.track), medal: c.medal, issuedAt: c.issued_at };
});

// Admin
on('POST', '/api/admin/claim', async (req) => {
  const u = needUser(req); const b = await body(req);
  if (limited('claim:' + ipOf(req), 10)) fail(429, 'Too many tries.');
  const claim = getSetting('claim_hash');
  if (!claim || sha(String(b.code || '').trim().toUpperCase()) !== claim) fail(400, 'That claim code is not right.');
  run("UPDATE users SET role = 'admin' WHERE id = ?", u.id); setSetting('claim_hash', '');
  return { ok: true };
});
on('GET', '/api/admin/overview', (req) => { needAdmin(req); return adminOverview(); });
on('POST', '/api/admin/invites', async (req) => {
  needAdmin(req); const b = await body(req);
  const name = String(b.name || '').normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 40 || !/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .&'-]*$/u.test(name)) fail(400, 'Give the group a name of 2 to 40 letters or numbers, for example Board.');
  if (one('SELECT 1 FROM invites WHERE lower(name) = lower(?) AND active = 1', name)) fail(409, 'A group with that name already has a code that is on.');
  if (one('SELECT COUNT(*) n FROM invites').n >= 100) fail(400, 'That is 100 codes. Switch off old ones before making more.');
  run('INSERT INTO invites(name, code, active, created_at) VALUES(?, ?, 1, ?)', name, newInviteCode(), now());
  return adminOverview();
});
on('POST', '/api/admin/invites/:id', async (req, p) => {
  needAdmin(req); const b = await body(req);
  const inv = one('SELECT id, name FROM invites WHERE id = ?', Number(p.id));
  if (!inv) fail(404, 'Code not found.');
  if (b.active && one('SELECT 1 FROM invites WHERE lower(name) = lower(?) AND active = 1 AND id <> ?', inv.name, inv.id)) fail(409, 'Another code for that group is on. Switch it off first.');
  run('UPDATE invites SET active = ? WHERE id = ?', b.active ? 1 : 0, inv.id);
  return adminOverview();
});
on('POST', '/api/admin/reset-pin', async (req) => {
  needAdmin(req); const b = await body(req);
  const u = one('SELECT id FROM users WHERE id = ?', Number(b.user));
  if (!u) fail(404, 'Learner not found.');
  const c = code(4) + '-' + code(4);
  run('UPDATE users SET reset_hash = ?, reset_expires = ?, fails = 0, locked_until = NULL WHERE id = ?', sha(c), now() + 48 * 3600000, u.id);
  return { code: c, expiresAt: now() + 48 * 3600000 };
});
on('POST', '/api/admin/role', async (req) => {
  const me = needAdmin(req); const b = await body(req);
  if (Number(b.user) === me.id) fail(400, 'You cannot change your own role.');
  if (!['admin', 'learner'].includes(b.role)) fail(400, 'Unknown role.');
  run('UPDATE users SET role = ? WHERE id = ?', b.role, Number(b.user));
  return adminOverview();
});
on('POST', '/api/admin/banks', async (req) => {
  needAdmin(req); const b = await body(req, 1024 * 1024);
  const errs = validateBank(b);
  if (errs.length) fail(400, 'This bank has problems: ' + errs.join('; '));
  const qs = b.questions.map(x => ({ id: x.id, section: x.section.trim(), q: x.q.trim(), options: x.options.map(o => o.trim()), answer: x.answer, source: x.source || null, explain: x.explain || null }));
  run('INSERT INTO banks(track, version, status, questions, uploaded_at, approved_at) VALUES(?, ?, ?, ?, ?, NULL) ON CONFLICT(track) DO UPDATE SET version = excluded.version, status = excluded.status, questions = excluded.questions, uploaded_at = excluded.uploaded_at, approved_at = NULL',
    b.track, b.version.trim(), 'draft', JSON.stringify(qs), now());
  return adminOverview();
});
on('GET', '/api/admin/banks/:track', (req, p) => {
  needAdmin(req);
  const b = bankRow(Number(p.track)); if (!b) fail(404, 'No bank for this track.');
  return { track: b.track, version: b.version, status: b.status, questions: JSON.parse(b.questions) };
});
on('POST', '/api/admin/banks/:track/:act', async (req, p) => {
  needAdmin(req); await body(req);
  const b = bankRow(Number(p.track)); if (!b) fail(404, 'No bank for this track.');
  if (p.act === 'approve') run("UPDATE banks SET status = 'approved', approved_at = ? WHERE track = ?", now(), b.track);
  else if (p.act === 'withdraw') run("UPDATE banks SET status = 'draft', approved_at = NULL WHERE track = ?", b.track);
  else fail(404, 'Unknown action.');
  return adminOverview();
});
on('POST', '/api/admin/news', async (req) => {
  needAdmin(req); const b = await body(req);
  const title = String(b.title || '').trim(), url = String(b.url || '').trim();
  if (title.length < 3 || title.length > 140) fail(400, 'Title must be 3 to 140 characters.');
  let host = '';
  try { const x = new URL(url); if (x.protocol !== 'https:') throw 0; host = x.hostname; } catch { fail(400, 'Link must start with https://'); }
  const okHost = ['anthropic.com', 'claude.com', 'claude.ai', 'youtube.com', 'github.com'].some(h => host === h || host.endsWith('.' + h));
  if (!okHost) fail(400, 'Links must point to Anthropic, Claude, YouTube or GitHub pages.');
  const kind = ['course', 'video', 'guide', 'webinar'].includes(b.kind) ? b.kind : 'guide';
  const minutes = Number.isInteger(b.minutes) && b.minutes > 0 && b.minutes < 1000 ? b.minutes : null;
  run('INSERT INTO news(title, url, kind, minutes, added_at) VALUES(?, ?, ?, ?, ?)', title, url, kind, minutes, now());
  return adminOverview();
});
on('POST', '/api/admin/news/:id/remove', async (req, p) => { needAdmin(req); await body(req); run('DELETE FROM news WHERE id = ?', Number(p.id)); return adminOverview(); });
on('POST', '/api/admin/certs/:no/:act', async (req, p) => {
  needAdmin(req); await body(req);
  if (!['revoke', 'restore'].includes(p.act)) fail(404, 'Unknown action.');
  run('UPDATE certificates SET revoked = ? WHERE no = ?', p.act === 'revoke' ? 1 : 0, decodeURIComponent(p.no));
  return adminOverview();
});
on('GET', '/api/admin/report', (req) => {
  needAdmin(req);
  const since = now() - 7 * 86400000;
  const o = adminOverview();
  return {
    week: weekKey(), learners: o.kpi.learners, activeWeek: o.kpi.activeWeek,
    newLearners: o.learners.filter(l => l.createdAt > since).length,
    ticksWeek: one('SELECT COUNT(*) n FROM progress WHERE done_at > ?', since).n,
    examsWeek: one('SELECT COUNT(*) n FROM attempts WHERE submitted_at > ?', since).n,
    passedWeek: one("SELECT COUNT(*) n FROM attempts WHERE submitted_at > ? AND medal <> 'none'", since).n,
    certsWeek: one('SELECT COUNT(*) n FROM certificates WHERE issued_at > ?', since).n,
    banks: o.banks.map(b => ({ track: b.track, status: b.status, taken: b.taken, passed: b.passed }))
  };
});

// ---------- static files ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
async function serveStatic(req, res, path) {
  if (path === '/' || path === '/verify' || path.startsWith('/verify/')) path = '/index.html';
  const file = normalize(join(PUBLIC, decodeURIComponent(path)));
  if (!file.startsWith(PUBLIC) || file.includes(sep + '.')) return send(res, 404, { error: 'Not found.' });
  try {
    const st = await stat(file);
    if (!st.isFile()) throw 0;
    const etag = '"' + st.size.toString(36) + '-' + Math.floor(st.mtimeMs).toString(36) + '"';
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ...SEC_HEADERS, ETag: etag }); return res.end(); }
    const data = await readFile(file);
    send(res, 200, data, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: etag });
  } catch { send(res, 404, { error: 'Not found.' }); }
}

const server = createServer(async (req, res) => {
  const t0 = now();
  const url = new URL(req.url, 'http://x');
  const path = url.pathname;
  try {
    if (path.startsWith('/api/') || path === '/healthz') {
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = r.re.exec(path);
        if (!m) continue;
        const out = await r.fn(req, m.groups || {});
        if (Array.isArray(out)) send(res, out[0], out[1], out[2]); else send(res, 200, out);
        if (path !== '/healthz') console.log(req.method, path.replace(/\/api\/exam\/[^/]+/, '/api/exam/:id').replace(/\/api\/verify\/.+/, '/api/verify/:no'), res.statusCode, now() - t0 + 'ms');
        return;
      }
      return send(res, 404, { error: 'Not found.' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed.' });
    return await serveStatic(req, res, path);
  } catch (e) {
    if (e instanceof HttpError) { send(res, e.status, { error: e.message, ...(e.extra || {}) }); }
    else { console.error('[learning] error', req.method, path, e && e.message); send(res, 500, { error: 'Something went wrong. Please try again.' }); }
    if (path.startsWith('/api/')) console.log(req.method, path.replace(/\/api\/exam\/[^/]+/, '/api/exam/:id'), res.statusCode, now() - t0 + 'ms');
  }
});
server.headersTimeout = 20000; server.requestTimeout = 30000;
server.listen(PORT, () => console.log('[learning] listening on ' + PORT));
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => server.close(() => process.exit(0)));
