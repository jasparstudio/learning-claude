// Learning Platform by Jaspar Studio · rules: XP, levels, medals, stars, badges, streaks, exam papers.
import { readFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { one, all, run } from './db.mjs';

export const CONTENT = JSON.parse(readFileSync(new URL('../public/content.json', import.meta.url), 'utf8'));
export const TRACKS = CONTENT.tracks;
export const TRACK = Object.fromEntries(TRACKS.map(t => [t.k, t]));
export const ITEM = {};
for (const t of TRACKS) for (const i of t.items) ITEM[i.id] = { ...i, track: t.k };
// The same Anthropic page can sit in two tracks; one tick covers both.
const BY_URL = {};
for (const i of Object.values(ITEM)) (BY_URL[i.url] ||= []).push(i.id);
export const twins = id => (ITEM[id] ? BY_URL[ITEM[id].url] : []);
export const TITLE_TO_ITEM = {};
for (const i of Object.values(ITEM)) if (!TITLE_TO_ITEM[i.title]) TITLE_TO_ITEM[i.title] = i;

export const EXAM = { questions: 20, seconds: 25 * 60, pass: 70, silver: 85, gold: 95, retakeHours: 24, graceSeconds: 5 };
export const XP = { item: 20, track: 100, bronze: 200, silver: 300, gold: 400, goal: 50, day: 10 };
export const LEVELS = [
  [1, 'Explorer', 0], [2, 'Learner', 500], [3, 'Practitioner', 1000],
  [4, 'Builder', 2000], [5, 'Specialist', 3500], [6, 'Master', 5000]
];
export const MEDAL_RANK = { none: 0, bronze: 1, silver: 2, gold: 3 };
export const LAUNCH = Date.UTC(2026, 11, 4);
const FOUNDING_UNTIL = Date.UTC(2027, 0, 4);

export function medalFor(score) {
  if (score >= EXAM.gold) return 'gold';
  if (score >= EXAM.silver) return 'silver';
  if (score >= EXAM.pass) return 'bronze';
  return 'none';
}

export function levelFor(xp) {
  let cur = LEVELS[0];
  for (const l of LEVELS) if (xp >= l[2]) cur = l;
  const next = LEVELS.find(l => l[2] > xp) || null;
  return { no: cur[0], name: cur[1], from: cur[2], next: next ? { no: next[0], name: next[1], at: next[2] } : null };
}

// Days and weeks are counted in Dubai time.
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dubai', year: 'numeric', month: '2-digit', day: '2-digit' });
export const dayKey = (ms = Date.now()) => dayFmt.format(new Date(ms));
export function weekKey(ms = Date.now()) {
  const [y, m, d] = dayKey(ms).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = (dt.getUTCDay() + 6) % 7;            // Monday = 0
  dt.setUTCDate(dt.getUTCDate() - dow + 3);        // Thursday decides the ISO year
  const jan1 = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const wk = Math.ceil(((dt - jan1) / 86400000 + 1) / 7);
  return dt.getUTCFullYear() + '-W' + String(wk).padStart(2, '0');
}
function prevDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  return dt.toISOString().slice(0, 10);
}

export function streakOf(uid) {
  const days = new Set(all('SELECT day FROM activity_days WHERE user_id = ?', uid).map(r => r.day));
  let k = dayKey();
  if (!days.has(k)) k = prevDay(k);
  let n = 0;
  while (days.has(k)) { n++; k = prevDay(k); }
  let best = 0, run_ = 0, last = null;
  for (const d of [...days].sort()) { run_ = last && prevDay(d) === last ? run_ + 1 : 1; best = Math.max(best, run_); last = d; }
  return { current: n, best, today: days.has(dayKey()) };
}

function award(uid, kind, ref, xp) {
  const r = run('INSERT OR IGNORE INTO events(user_id, kind, ref, xp, at) VALUES(?, ?, ?, ?, ?)', uid, kind, ref, xp, Date.now());
  return r.changes > 0;
}

// Called on any learner action: streak day, weekly goal.
export function touch(uid) {
  const now = Date.now();
  run('UPDATE users SET last_seen = ? WHERE id = ?', now, uid);
  const d = dayKey(now);
  const r = run('INSERT OR IGNORE INTO activity_days(user_id, day) VALUES(?, ?)', uid, d);
  if (r.changes) award(uid, 'day', d, XP.day);
}

export function weekCount(uid) {
  const wk = weekKey();
  return all('SELECT done_at FROM progress WHERE user_id = ?', uid).filter(r => weekKey(r.done_at) === wk).length;
}

export function checkGoal(uid) {
  const u = one('SELECT weekly_goal FROM users WHERE id = ?', uid);
  if (weekCount(uid) >= u.weekly_goal) award(uid, 'goal', weekKey(), XP.goal);
}

export function tick(uid, itemId, done) {
  const ids = twins(itemId);
  const now = Date.now();
  for (const id of ids) {
    if (done) {
      run('INSERT OR IGNORE INTO progress(user_id, item_id, done_at) VALUES(?, ?, ?)', uid, id, now);
      award(uid, 'item', id, XP.item);
    } else {
      run('DELETE FROM progress WHERE user_id = ? AND item_id = ?', uid, id);
      run("DELETE FROM events WHERE user_id = ? AND kind = 'item' AND ref = ?", uid, id);
    }
  }
  if (done) {
    const doneSet = new Set(all('SELECT item_id FROM progress WHERE user_id = ?', uid).map(r => r.item_id));
    for (const t of TRACKS) if (t.items.every(i => doneSet.has(i.id))) award(uid, 'track', String(t.k), XP.track);
    checkGoal(uid);
  }
}

export function bestByTrack(uid) {
  const out = {};
  for (const r of all('SELECT track, score, medal, submitted_at, started_at, id FROM attempts WHERE user_id = ? AND submitted_at IS NOT NULL ORDER BY submitted_at', uid)) {
    const b = out[r.track];
    if (!b || r.score > b.score) out[r.track] = { score: r.score, medal: r.medal, at: r.submitted_at, id: r.id, secs: Math.round((r.submitted_at - r.started_at) / 1000) };
  }
  return out;
}

// Exam XP is the medal value; a better medal later adds only the difference.
export function examXp(uid, track, medal) {
  if (medal === 'none') return 0;
  const prev = all("SELECT xp FROM events WHERE user_id = ? AND kind = 'exam' AND ref LIKE ?", uid, track + ':%').reduce((s, r) => s + r.xp, 0);
  const gain = Math.max(0, XP[medal] - prev);
  if (gain) award(uid, 'exam', track + ':' + medal, gain);
  return gain;
}

export const BADGES = [
  ['first-step', 'First step', 'Finish your first item', 'i-arrow'],
  ['curious-mind', 'Curious mind', '10 items done', 'i-book'],
  ['week-streak', 'Week streak', '7 days in a row', 'i-fire'],
  ['prompt-crafter', 'Prompt crafter', 'Copy 3 requests from the builder', 'i-chat'],
  ['starters-gold', 'Starters gold', 'Gold in Starters', 'i-medal'],
  ['track-finisher', 'Track finisher', 'Tick every item in a track', 'i-check'],
  ['perfect-score', 'Perfect score', '100% in any exam', 'i-star'],
  ['quick-thinker', 'Quick thinker', 'Pass with half the time left', 'i-clock'],
  ['month-streak', 'Month streak', '30 days in a row', 'i-fire'],
  ['agent-builder', 'Agent builder', 'Pass Agentic AI', 'i-plug'],
  ['numbers-pro', 'Numbers pro', 'Gold in Finance planning', 'i-grid'],
  ['golden-set', 'Golden set', '3 gold medals', 'i-medal'],
  ['all-rounder', 'All rounder', 'Pass all five exams', 'i-trophy'],
  ['founding-learner', 'Founding learner', 'Joined in the first month', 'i-user']
];

export function evalBadges(uid) {
  const u = one('SELECT created_at FROM users WHERE id = ?', uid);
  const doneSet = new Set(all('SELECT item_id FROM progress WHERE user_id = ?', uid).map(r => r.item_id));
  const uniqueDone = new Set([...doneSet].map(id => ITEM[id] && ITEM[id].url)).size;
  const st = streakOf(uid);
  const prompts = one("SELECT COUNT(*) n FROM events WHERE user_id = ? AND kind = 'prompt'", uid).n;
  const best = bestByTrack(uid);
  const passed = Object.entries(best).filter(([, b]) => b.medal !== 'none');
  const golds = passed.filter(([, b]) => b.medal === 'gold').length;
  const anyAttempt = all('SELECT score, started_at, submitted_at, medal FROM attempts WHERE user_id = ? AND submitted_at IS NOT NULL', uid);
  const has = {
    'first-step': uniqueDone >= 1,
    'curious-mind': uniqueDone >= 10,
    'week-streak': st.best >= 7,
    'prompt-crafter': prompts >= 3,
    'starters-gold': best[1] && best[1].medal === 'gold',
    'track-finisher': TRACKS.some(t => t.items.every(i => doneSet.has(i.id))),
    'perfect-score': anyAttempt.some(a => a.score === 100),
    'quick-thinker': anyAttempt.some(a => a.medal !== 'none' && (a.submitted_at - a.started_at) <= EXAM.seconds * 500),
    'month-streak': st.best >= 30,
    'agent-builder': best[4] && best[4].medal !== 'none',
    'numbers-pro': best[5] && best[5].medal === 'gold',
    'golden-set': golds >= 3,
    'all-rounder': TRACKS.every(t => best[t.k] && best[t.k].medal !== 'none'),
    'founding-learner': u.created_at < FOUNDING_UNTIL
  };
  const fresh = [];
  for (const [id] of BADGES) {
    if (has[id] && run('INSERT OR IGNORE INTO badges(user_id, badge, at) VALUES(?, ?, ?)', uid, id, Date.now()).changes) fresh.push(id);
  }
  return fresh;
}

export const xpOf = uid => one('SELECT COALESCE(SUM(xp), 0) n FROM events WHERE user_id = ?', uid).n;

// ---------- exam papers ----------
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// Draw evenly across sections, then fill; shuffle option order per question.
export function drawPaper(questions, n = EXAM.questions) {
  const bySec = {};
  for (const q of questions) (bySec[q.section] ||= []).push(q);
  const secs = Object.keys(bySec);
  for (const s of secs) shuffle(bySec[s]);
  const per = Math.floor(n / secs.length);
  const picked = [];
  for (const s of secs) picked.push(...bySec[s].splice(0, per));
  const rest = shuffle(secs.flatMap(s => bySec[s]));
  while (picked.length < n && rest.length) picked.push(rest.pop());
  return shuffle(picked).map(q => ({ id: q.id, perm: shuffle([0, 1, 2, 3]) }));
}

export function validateBank(b) {
  const errs = [];
  if (!b || typeof b !== 'object') return ['Not a JSON object'];
  if (!TRACK[b.track]) errs.push('track must be 1 to 5');
  if (typeof b.version !== 'string' || !b.version.trim() || b.version.length > 60) errs.push('version missing');
  if (!Array.isArray(b.questions)) return errs.concat('questions missing');
  if (b.questions.length < EXAM.questions) errs.push('needs at least ' + EXAM.questions + ' questions');
  if (b.questions.length > 200) errs.push('too many questions');
  const ids = new Set();
  b.questions.forEach((q, i) => {
    const at = 'question ' + (i + 1);
    if (!q || typeof q.id !== 'string' || !/^[a-z0-9-]{1,12}$/.test(q.id)) errs.push(at + ': id');
    else if (ids.has(q.id)) errs.push(at + ': duplicate id ' + q.id); else ids.add(q.id);
    if (typeof q.section !== 'string' || !q.section.trim() || q.section.length > 60) errs.push(at + ': section');
    if (typeof q.q !== 'string' || q.q.length < 10 || q.q.length > 600) errs.push(at + ': question text');
    if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some(o => typeof o !== 'string' || !o.trim() || o.length > 300)) errs.push(at + ': needs 4 options');
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) errs.push(at + ': answer must be 0 to 3');
    if (q.explain != null && (typeof q.explain !== 'string' || q.explain.length > 600)) errs.push(at + ': explain');
    if (q.source != null && typeof q.source !== 'string') errs.push(at + ': source');
  });
  return errs.slice(0, 20);
}

export function certNo() {
  const y = new Date().getUTCFullYear();
  const n = one('SELECT COUNT(*) n FROM certificates').n + 1;
  let no = 'JS-LP-' + y + '-' + String(n).padStart(4, '0');
  while (one('SELECT 1 FROM certificates WHERE no = ?', no)) no = 'JS-LP-' + y + '-' + String(randomInt(1000, 9999)) + randomInt(10);
  return no;
}

export function shortName(name) {
  const p = name.trim().split(/\s+/);
  return p.length > 1 ? p[0] + ' ' + p[p.length - 1][0] + '.' : p[0];
}
