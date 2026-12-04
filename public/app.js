/* Learning Platform by Jaspar Studio · browser app. No framework, no inline styles (strict CSP). */
(function () {
  'use strict';

  /* ---------- helpers ---------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ico(id, cls) { return '<svg class="icon ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function hm(m) { if (!m) return 'Your pace'; if (m < 60) return m + ' min'; var h = m / 60; return (h % 1 ? h.toFixed(1) : h) + ' h'; }
  var dFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  var dsFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
  var tFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  function fdate(ms) { return ms ? dFmt.format(new Date(ms)) : ''; }
  function fshort(ms) { return ms ? dsFmt.format(new Date(ms)) : ''; }
  function ftime(ms) { return ms ? tFmt.format(new Date(ms)) : ''; }
  function rel(ms) {
    if (!ms) return 'never';
    var d = Math.floor((Date.now() - ms) / 86400000);
    return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 30 ? d + ' days ago' : fshort(ms);
  }
  function num(n) { return Number(n || 0).toLocaleString('en-GB'); }
  function first(name) { return String(name || '').split(' ')[0]; }
  function initials(name) { var p = String(name || '').trim().split(/\s+/); return ((p[0] || '')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); }
  var RANK = { none: 0, bronze: 1, silver: 2, gold: 3 };
  var MEDAL_NAME = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze', none: 'No medal' };
  function medal(m, size, extra) { return '<svg class="medal ' + (size || '') + ' m-' + (m || 'none') + ' ' + (extra || '') + '" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-medal-f"/></svg>'; }
  function stars(n) { var s = ''; for (var i = 0; i < 3; i++) s += '<svg class="icon ' + (i < n ? 'on' : 'off') + '" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-star"/></svg>'; return '<span class="stars" role="img" aria-label="' + n + ' of 3 stars">' + s + '</span>'; }
  function meter(pct, cls, lg) { return '<div class="meter' + (lg ? ' meter-lg' : '') + '"><span class="' + (cls || 's-brand') + '" data-w="' + Math.max(0, Math.min(100, Math.round(pct))) + '"></span></div>'; }
  var KIND = { course: ['Course', 'i-cap'], video: ['Video', 'i-play'], guide: ['Guide', 'i-doc'], practice: ['Practice', 'i-code'], webinar: ['Webinar', 'i-screen'], plugin: ['Plugin', 'i-plug'] };
  var LEVEL_TAG = { Beginner: 'ok', Intermediate: '', Advanced: 'bad' };

  /* ---------- api ---------- */
  function api(method, path, data) {
    var opt = { method: method, credentials: 'same-origin', headers: {} };
    if (method !== 'GET') { opt.headers['Content-Type'] = 'application/json'; opt.headers['X-LP'] = '1'; opt.body = JSON.stringify(data || {}); }
    return fetch(path, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || 'Something went wrong. Please try again.'); e.status = r.status; e.data = j; throw e; }
        return j;
      });
    });
  }

  /* ---------- state ---------- */
  var C = null;          // content.json
  var S = null;          // learner state from the server
  var ITEM = {}, TR = {};
  var view = $('#view');
  var authMode = 'back';
  var CF = { level: 'all', status: null, length: null, q: '' };
  var EX = null;         // running exam
  var RESULT = {};       // results by attempt id
  var ADM = { tab: 'learners', o: null, preview: null, shown: null, confirm: null };
  var certSel = null;

  function indexContent() {
    C.tracks.forEach(function (t) { TR[t.k] = t; t.items.forEach(function (i) { ITEM[i.id] = Object.assign({ track: t.k }, i); }); });
    C.uniqueTotal = new Set(Object.values(ITEM).map(function (i) { return i.url; })).size;
  }
  function doneSet() { return new Set(S.done); }
  function uniqueDone() { return new Set(S.done.filter(function (id) { return ITEM[id]; }).map(function (id) { return ITEM[id].url; })).size; }
  function mins(t) { return t.items.reduce(function (s, i) { return s + (i.min || 0); }, 0); }
  function totalMins() { var seen = {}, m = 0; Object.values(ITEM).forEach(function (i) { if (!seen[i.url]) { seen[i.url] = 1; m += i.min || 0; } }); return m; }
  function bestMedal(k) { var b = S.tracks[k].best; return b ? b.medal : 'none'; }
  function passed(k) { return bestMedal(k) !== 'none'; }
  function starsTotal() { return C.tracks.reduce(function (s, t) { return s + RANK[bestMedal(t.k)]; }, 0); }
  function nextItem(t) { var d = doneSet(); return t.items.find(function (i) { return !d.has(i.id); }) || null; }
  function focusTrack() {
    var k = S.lastItem && ITEM[S.lastItem] ? ITEM[S.lastItem].track : 1;
    var t = TR[k];
    if (!nextItem(t) && passed(k)) {
      var nt = C.tracks.find(function (x) { return nextItem(x) || !passed(x.k); });
      if (nt) t = nt;
    }
    return t;
  }
  function hasBadge(id) { return S.badges.some(function (b) { return b.badge === id; }); }
  function badgeName(id) { var b = S.badgeList.find(function (x) { return x.id === id; }); return b ? b.name : id; }

  /* ---------- toast ---------- */
  var toastT = null, toastQ = [];
  function toast(msg) {
    toastQ.push(msg);
    if (toastT) return;
    (function next() {
      var el = $('#toast'), m = toastQ.shift();
      if (!m) { toastT = null; el.classList.remove('show'); return; }
      el.textContent = m; el.classList.add('show');
      toastT = setTimeout(function () { el.classList.remove('show'); toastT = setTimeout(next, 250); }, 2600);
    })();
  }
  function celebrate(st) {
    (st.newBadges || []).forEach(function (b) { toast('Badge earned: ' + badgeName(b)); });
  }

  /* ---------- painting ---------- */
  function sizeMeters(root) { $$('[data-w]', root).forEach(function (e) { e.style.width = e.dataset.w + '%'; }); }
  function paint(html, keepScroll) {
    view.innerHTML = html;
    sizeMeters(view);
    if (!keepScroll) { window.scrollTo(0, 0); view.focus({ preventScroll: true }); }
  }
  function show(id) { ['#boot', '#auth', '#public', '#app'].forEach(function (s) { $(s).hidden = s !== id; }); }

  /* ---------- phone app (install) ---------- */
  var INSTALL = null;
  function standalone() { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } }
  function device() { var ua = navigator.userAgent || ''; if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'; if (/Android/.test(ua)) return 'android'; return 'other'; }
  function phoneSized() { try { return matchMedia('(max-width: 780px)').matches || matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }
  function installHidden() { try { return localStorage.getItem('lp-install-hide') === '1'; } catch (e) { return false; } }
  function installSteps() {
    var d = device();
    if (INSTALL) return '<div class="sub">One tap puts Jaspar Learn on your home screen. It opens full screen, like any other app.</div>';
    if (d === 'ios') return '<ol class="steps"><li>Open this page in <b>Safari</b>. If it opened inside WhatsApp, tap the Safari button first.</li><li>Tap <b>Share</b> ' + ico('i-share', 'icon-sm') + ' at the bottom of the screen.</li><li>Scroll down, tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>';
    if (d === 'android') return '<ol class="steps"><li>Open this page in <b>Chrome</b>. If it opened inside WhatsApp, tap the menu and choose <b>Open in Chrome</b>.</li><li>Tap the menu <b>⋮</b> at the top right.</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li></ol>';
    return '<div class="sub">On a phone, open learn.jasparstudio.com and follow the steps shown here. On a computer, Chrome and Edge show an install button at the right end of the address bar.</div>';
  }
  function installCard(where) {
    if (standalone()) return where === 'me' ? '<div class="card"><div class="row gap-8"><span class="install-ico">' + ico('i-phone') + '</span><div class="h-title">Phone app</div><span class="tag ok">' + ico('i-check', 'icon-sm') + 'Installed</span></div><div class="sub">You are using the installed app. Your progress is the same on every device.</div></div>' : '';
    if (where === 'home' && (!phoneSized() || installHidden())) return '';
    var acts = (INSTALL ? '<button class="btn btn-primary" type="button" data-act="install">' + ico('i-download', 'icon-sm') + 'Install the app</button>' : '') +
      (where === 'home' ? '<button class="btn" type="button" data-act="installhide">Not now</button>' : '');
    return '<div class="card install-card"><div class="row gap-8"><span class="install-ico">' + ico('i-phone') + '</span><div class="h-title">Put Jaspar Learn on your phone</div></div>' +
      installSteps() + (acts ? '<div class="row wrap gap-6">' + acts + '</div>' : '') + '</div>';
  }
  function syncThemeColor() { var m = $('meta[name="theme-color"]'); if (m) m.setAttribute('content', document.documentElement.getAttribute('data-theme') === 'dark' ? '#171B28' : '#FFFFFF'); }

  function paintBanner() {
    var st = S.streak.current;
    $('#b-left').innerHTML = st ? '<span class="stat-pill gold">' + ico('i-fire', 'icon-sm') + st + ' day streak</span>' : '<span class="stat-pill">' + ico('i-fire', 'icon-sm') + 'Start a streak today</span>';
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    $('#b-right').innerHTML = '<span class="stat-pill brand">' + ico('i-bolt', 'icon-sm') + num(S.xp) + ' XP</span>' +
      '<button class="btn btn-xs" type="button" data-act="theme" aria-label="Switch to ' + (dark ? 'light' : 'dark') + ' theme">' + ico(dark ? 'i-moon' : 'i-sun', 'icon-sm') + '<span class="hide-mob">' + (dark ? 'Dark' : 'Light') + '</span></button>' +
      '<a class="user-chip" href="#me"><span class="avatar">' + esc(initials(S.user.name)) + '</span>' + esc(first(S.user.name)) + '</a>';
    $('#rail-admin').hidden = S.user.role !== 'admin';
  }
  function setNav(name) {
    $$('[data-nav]').forEach(function (a) { if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }

  /* ---------- sign in ---------- */
  function vAuth() {
    var unique = C.uniqueTotal, hours = Math.round(totalMins() / 60);
    var side = '<div class="auth-side"><img class="lp-logo lp-logo-xl" src="/logo.svg" alt="" width="64" height="64"><div class="stack gap-8"><h1>Jaspar Learn</h1><div class="by">Learning platform by Jaspar Studio</div></div>' +
      '<p>Learn Claude at your own pace with Anthropic\'s free courses and videos. Pass the exam, earn your medal and a Jaspar Studio certificate.</p>' +
      '<div class="stack gap-10 perks"><div class="perk">' + ico('i-layers') + C.tracks.length + ' learning tracks, ' + unique + ' items, about ' + hours + ' hours</div>' +
      '<div class="perk">' + ico('i-clock') + 'Timed exam for every track</div><div class="perk">' + ico('i-medal') + 'Medals, stars, badges and levels</div>' +
      '<div class="perk">' + ico('i-cert') + 'Jaspar Studio certificate you can verify online</div></div></div>';
    var tabs = '<div class="tabs-pill" role="group" aria-label="Sign in or register">' +
      '<button type="button" data-act="auth" data-mode="back" aria-pressed="' + (authMode === 'back') + '">Welcome back</button>' +
      '<button type="button" data-act="auth" data-mode="new" aria-pressed="' + (authMode === 'new') + '">I am new</button></div>';
    var pin = function (name, label, auto) { return '<label class="field-lbl">' + label + '<input class="text-in pin-in" name="' + name + '" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="' + auto + '" required></label>'; };
    var form;
    if (authMode === 'back') {
      form = '<form class="stack gap-12" data-form="login"><div class="h-title">Continue where you left off</div>' +
        '<label class="field-lbl">Your name<input class="text-in" name="name" autocomplete="username" required maxlength="60"></label>' +
        pin('pin', 'Your 6 digit PIN', 'current-password') +
        '<div class="err" role="alert"></div><button class="btn btn-primary" type="submit">Continue learning ' + ico('i-arrow', 'icon-sm') + '</button>' +
        '<div class="sub">Forgot your PIN? Ask the platform admin for a reset code, then <button type="button" class="link-btn" data-act="auth" data-mode="reset">use it here</button>. After 5 wrong tries the account waits 15 minutes.</div></form>';
    } else if (authMode === 'new') {
      form = '<form class="stack gap-12" data-form="register"><div class="h-title">Create your place</div>' +
        '<label class="field-lbl">Your name, as it should appear on your certificate<input class="text-in" name="name" autocomplete="name" required maxlength="60" placeholder="First and last name"></label>' +
        '<label class="field-lbl">Invite code<input class="text-in" name="invite" required maxlength="20" autocomplete="off" placeholder="From the person who invited you"></label>' +
        pin('pin', 'Choose a 6 digit PIN', 'new-password') + pin('pin2', 'Type the PIN again', 'new-password') +
        '<label class="row t-sm t-medium"><input type="checkbox" name="fame"> Show my certificates in the Hall of fame (you can change this later)</label>' +
        '<div class="err" role="alert"></div><button class="btn btn-primary" type="submit">Start learning ' + ico('i-arrow', 'icon-sm') + '</button>' +
        '<div class="sub">Do not reuse a bank or phone PIN. Your PIN is stored scrambled; nobody can read it, not even the admin.</div></form>';
    } else {
      form = '<form class="stack gap-12" data-form="reset"><div class="h-title">Set a new PIN</div>' +
        '<label class="field-lbl">Your name<input class="text-in" name="name" autocomplete="username" required maxlength="60"></label>' +
        '<label class="field-lbl">Reset code from the admin<input class="text-in" name="code" required maxlength="12" autocomplete="one-time-code" placeholder="XXXX-XXXX"></label>' +
        pin('pin', 'New 6 digit PIN', 'new-password') + pin('pin2', 'Type the new PIN again', 'new-password') +
        '<div class="err" role="alert"></div><button class="btn btn-primary" type="submit">Save and continue ' + ico('i-arrow', 'icon-sm') + '</button>' +
        '<div class="sub"><button type="button" class="link-btn" data-act="auth" data-mode="back">Back to sign in</button></div></form>';
    }
    $('#auth').innerHTML = side + '<div class="auth-main"><div class="auth-card card">' + (authMode === 'reset' ? '' : tabs) + form + '</div></div>';
    show('#auth');
    var f = $('#auth input'); if (f) f.focus();
  }

  /* ---------- home ---------- */
  function vHome() {
    var d = doneSet(), t = focusTrack(), nx = nextItem(t), tr = S.tracks[t.k];
    var name = first(S.user.name), lv = S.level;
    var headline;
    var open = C.tracks.find(function (x) { return S.tracks[x.k].exam.open; });
    if (open) headline = name + ', your ' + open.name + ' exam is in progress';
    else if (!S.done.length) headline = 'Welcome, ' + name + '. Start with ' + TR[1].name + ': ' + TR[1].items.length + ' items, about ' + hm(mins(TR[1]));
    else if (C.tracks.every(function (x) { return passed(x.k); })) headline = name + ', you have passed every track';
    else if (!nx && !passed(t.k)) headline = name + ', your ' + t.name + ' exam is unlocked';
    else { var left = t.items.length - tr.done; headline = name + ', you are ' + left + ' item' + (left === 1 ? '' : 's') + ' away from the ' + t.name + ' exam'; }
    var golds = C.tracks.filter(function (x) { return bestMedal(x.k) === 'gold'; }).length;
    var medals = C.tracks.filter(function (x) { return passed(x.k); }).length;
    var toNext = lv.next ? (lv.next.at - S.xp) : 0;
    var pct = lv.next ? ((S.xp - lv.from) / (lv.next.at - lv.from)) * 100 : 100;
    var hero = '<div class="hero-band"><div class="stack gap-10"><div class="t-sm t-bold t-brand">' + (S.done.length ? 'Welcome back' : 'Welcome') + '</div>' +
      '<div class="t-display">' + esc(headline) + '</div><div class="row wrap gap-8"><span class="tag">Level ' + lv.no + ' · ' + esc(lv.name) + '</span>' +
      (medals ? '<span class="tag gold">' + ico('i-medal', 'icon-sm') + medals + ' medal' + (medals > 1 ? 's' : '') + (golds ? ', ' + golds + ' gold' : '') + '</span>' : '') +
      (S.certs.length ? '<span class="tag ok">' + ico('i-cert', 'icon-sm') + S.certs.length + ' certificate' + (S.certs.length > 1 ? 's' : '') + '</span>' : '') + '</div>' +
      '<div class="stack gap-4"><div class="between t-sm t-bold"><span>Level ' + lv.no + ' · ' + num(S.xp) + ' XP</span><span class="t-ink2">' + (lv.next ? num(toNext) + ' XP to ' + esc(lv.next.name) : 'Top level') + '</span></div>' + meter(pct, 's-brand', true) + '</div></div>' +
      '<div class="kpis"><div class="kpi"><span class="t-xs t-bold t-ink3">ITEMS DONE</span><span class="t-display">' + uniqueDone() + '</span><span class="t-xs t-ink2">of ' + C.uniqueTotal + '</span></div>' +
      '<div class="kpi"><span class="t-xs t-bold t-ink3">STARS</span><span class="t-display">' + starsTotal() + '</span><span class="t-xs t-ink2">of ' + C.tracks.length * 3 + '</span></div>' +
      '<div class="kpi"><span class="t-xs t-bold t-ink3">BADGES</span><span class="t-display">' + S.badges.length + '</span><span class="t-xs t-ink2">of ' + S.badgeList.length + '</span></div>' +
      '<div class="kpi"><span class="t-xs t-bold t-ink3">THIS WEEK</span><span class="t-display">' + Math.min(S.week.count, S.week.goal) + '/' + S.week.goal + '</span><span class="t-xs t-ink2">' + (S.week.count >= S.week.goal ? 'goal reached' : 'weekly goal') + '</span></div></div></div>';

    var cont;
    if (open) cont = '<div class="item-row next">' + ico('i-clock') + '<div class="grow stack gap-2"><b>' + esc(open.name) + ' exam</b><span class="t-sm t-ink2">The timer keeps running. Your answers so far are saved.</span></div><a class="btn btn-primary btn-xs" href="#take/' + esc(S.tracks[open.k].exam.open) + '">Resume exam</a></div>';
    else if (nx) cont = '<div class="item-row next"><span class="tick" aria-hidden="true"></span><div class="grow stack gap-2"><b>' + esc(nx.title) + '</b><span class="t-sm t-ink2">' + KIND[nx.type][0] + ' · ' + hm(nx.min) + ' · ' + esc(nx.why) + '</span></div><a class="btn btn-primary btn-xs" href="#track/' + t.k + '">' + (tr.done ? 'Resume' : 'Start') + '</a></div>';
    else if (!passed(t.k)) cont = '<div class="item-row next">' + ico('i-clock') + '<div class="grow stack gap-2"><b>' + esc(t.name) + ' exam</b><span class="t-sm t-ink2">' + S.exam.questions + ' questions · ' + S.exam.seconds / 60 + ' minutes · pass at ' + S.exam.pass + '%</span></div><a class="btn btn-primary btn-xs" href="#track/' + t.k + '">Go to exam</a></div>';
    else cont = '<div class="item-row done">' + ico('i-trophy') + '<div class="grow stack gap-2"><b>Every track passed</b><span class="t-sm t-ink2">Go for gold, or keep up with what is new from Anthropic.</span></div><a class="btn btn-xs" href="#trophies">Trophies</a></div>';

    var earned = S.badges.slice().sort(function (a, b) { return b.at - a.at; }).map(function (b) { return b.badge; });
    var strip = earned.slice(0, 4);
    S.badgeList.forEach(function (b) { if (strip.length < 4 && strip.indexOf(b.id) < 0) strip.push(b.id); });

    var path = C.tracks.map(function (x) {
      var s = S.tracks[x.k], m = bestMedal(x.k), cls = passed(x.k) ? 'done' : (x.k === t.k ? 'now' : '');
      var lab = passed(x.k) ? '<span class="t-xs t-bold t-ok">TRACK ' + x.k + ' · PASSED</span>' : s.done ? '<span class="t-xs t-bold t-brand">TRACK ' + x.k + ' · IN PROGRESS</span>' : '<span class="t-xs t-bold t-ink3">TRACK ' + x.k + '</span>';
      var body = passed(x.k) ? stars(RANK[m]) : s.done ? meter(s.done / s.total * 100) + '<span class="t-xs t-ink2">' + s.done + ' of ' + s.total + (s.exam.unlocked ? ' · exam unlocked' : '') + '</span>' : '<span class="t-xs t-ink2">' + x.items.length + ' items · ' + hm(mins(x)) + '</span>';
      return '<a class="step ' + cls + '" href="#track/' + x.k + '"><div class="between">' + lab + (passed(x.k) ? medal(m) : '') + '</div><b>' + esc(x.name) + '</b>' + body + '</a>';
    }).join('');

    var fame = S.fame.length ? S.fame.map(function (f) { return '<div class="row">' + medal(f.medal) + '<div class="grow stack gap-2"><b class="t-sm">' + esc(f.name) + '</b><span class="t-xs t-ink2">' + esc(f.track) + ' · ' + f.medal + ' · ' + rel(f.at) + '</span></div></div>'; }).join('')
      : '<div class="sub">No certificates yet. Yours could be the first.</div>';
    var goalPct = Math.min(100, S.week.count / S.week.goal * 100);
    var news = S.news.length ? S.news.slice(0, 3).map(function (n) { var k = KIND[n.kind] || KIND.guide; return '<a class="row item-title" href="' + esc(n.url) + '" target="_blank" rel="noopener">' + ico(k[1], 'icon-sm') + '<span class="grow">' + esc(n.title) + '</span><span class="tag muted">' + (n.minutes ? hm(n.minutes) : k[0].toLowerCase()) + '</span></a>'; }).join('')
      : '<div class="sub">When Anthropic publishes something useful, it appears here.</div>';

    paint('<section class="stack gap-16">' + hero + installCard('home') +
      '<div class="grid-2 grid-eq"><div class="card"><div class="between"><div class="h-title">Continue</div><span class="tag muted">' + esc(t.name) + (nx ? ' · item ' + (t.items.indexOf(nx) + 1) + ' of ' + t.items.length : '') + '</span></div>' + cont + '<div class="sub">Picks up on any device: your progress is saved to your name.</div></div>' +
      '<div class="card"><div class="between"><div class="h-title">Badges</div><a href="#trophies" class="t-sm t-bold">See all ' + S.badgeList.length + '</a></div><div class="badge-strip">' + strip.map(badgeCard).join('') + '</div></div></div>' +
      '<div class="card"><div class="between"><div class="h-title">Your path</div><a href="#courses" class="t-sm t-bold">All courses</a></div><div class="path">' + path + '</div></div>' +
      '<div class="grid-3 grid-eq"><div class="card"><div class="between"><div class="h-title">Hall of fame</div><span class="tag muted">opt in</span></div><div class="stack gap-8">' + fame + '</div><div class="sub">Shows certificates, never scores or who is behind.</div></div>' +
      '<div class="card"><div class="between"><div class="h-title">Weekly goal</div>' + (S.week.count >= S.week.goal ? '<span class="tag ok">' + ico('i-check', 'icon-sm') + 'Reached</span>' : '') + '</div><div class="t-display">' + (S.week.count >= S.week.goal ? S.week.count + ' items this week' : S.week.count + ' of ' + S.week.goal + ' items') + '</div>' + meter(goalPct, 's-ok') +
      '<div class="sub">Set your own goal. Reaching it adds ' + S.xpRules.goal + ' XP; every active day adds ' + S.xpRules.day + ' XP and keeps your streak alive.</div><div class="row wrap gap-6">' +
      [3, 5, 10].map(function (g) { return '<button class="c-pill' + (g === S.week.goal ? ' sel' : '') + '" type="button" data-act="goal" data-goal="' + g + '" aria-pressed="' + (g === S.week.goal) + '">' + g + '</button>'; }).join('') + '</div></div>' +
      '<div class="card"><div class="between"><div class="h-title">New from Anthropic</div>' + (S.news.length ? '<span class="tag">New</span>' : '') + '</div><div class="stack gap-8 t-sm">' + news + '</div></div></div></section>');
  }

  function badgeCard(id) {
    var b = S.badgeList.find(function (x) { return x.id === id; }); if (!b) return '';
    var got = hasBadge(id), gold = /gold|numbers-pro|golden/.test(id);
    return '<div class="badge ' + (got ? (gold ? 'gold' : 'ok') : 'locked') + '"><span class="seal">' + ico(b.icon) + '</span><b>' + esc(b.name) + '</b><small>' + esc(b.how) + '</small></div>';
  }

  /* ---------- courses ---------- */
  function trackStatus(k) { return passed(k) ? 'passed' : S.tracks[k].done ? 'progress' : 'new'; }
  function lenBand(t) { var h = mins(t) / 60; return h < 2 ? 'short' : h <= 10 ? 'mid' : 'long'; }
  function courseCard(t) {
    var s = S.tracks[t.k], m = bestMedal(t.k), b = s.best, pct = s.done / s.total * 100;
    var cov = passed(t.k) ? (m === 'gold' ? 'c-gold' : 'c-ok') : '';
    var tags = '<span class="tag ' + (LEVEL_TAG[t.level] || '') + '">' + esc(t.level) + '</span>' + (t.tags || []).map(function (g, i) { return '<span class="tag ' + (i === 0 && /popular|quick|finance/i.test(g) ? 'gold' : 'muted') + '">' + esc(g) + '</span>'; }).join('');
    var status, btn;
    if (passed(t.k)) { status = '<span class="t-sm t-bold t-ok">Passed · ' + m + ' · ' + b.score + '%</span>'; btn = '<a class="btn btn-xs" href="#certs">Certificate</a>'; }
    else if (s.exam.open) { status = '<span class="t-sm t-bold t-brand">Exam in progress</span>'; btn = '<a class="btn btn-primary btn-xs" href="#take/' + esc(s.exam.open) + '">Resume exam</a>'; }
    else if (s.done === s.total) { status = '<span class="t-sm t-bold t-brand">Exam unlocked</span>'; btn = '<a class="btn btn-primary btn-xs" href="#track/' + t.k + '">Go to exam</a>'; }
    else if (s.done) { status = '<span class="t-sm t-bold t-brand">' + s.done + ' of ' + s.total + ' done</span>'; btn = '<a class="btn btn-primary btn-xs" href="#track/' + t.k + '">Resume</a>'; }
    else { status = '<span class="t-sm t-bold t-ink2">' + (t.hint && !passed(1) ? esc(t.hint) : 'Not started') + '</span>'; btn = '<a class="btn btn-xs" href="#track/' + t.k + '">Start</a>'; }
    return '<div class="card course-card"><div class="cover ' + cov + '"><span class="big-no">' + t.k + '</span>' + medal(m, 'lg') + '</div>' +
      '<div class="row wrap gap-6">' + tags + '</div><div class="between top"><a class="h-title item-title" href="#track/' + t.k + '">' + esc(t.name) + '</a>' + stars(RANK[m]) + '</div>' +
      '<div class="sub">' + esc(t.who) + '</div><div class="facts"><span>' + ico('i-doc', 'icon-sm') + t.items.length + ' items</span><span>' + ico('i-clock', 'icon-sm') + hm(mins(t)) + '</span><span>' + ico('i-cert', 'icon-sm') + 'Certificate</span></div>' +
      meter(pct, passed(t.k) || s.done === s.total ? 's-ok' : 's-brand') + '<div class="between push">' + status + btn + '</div></div>';
  }
  function vCourses() {
    var q = CF.q.trim().toLowerCase();
    var list = C.tracks.filter(function (t) {
      return (CF.level === 'all' || t.level === CF.level) && (!CF.status || trackStatus(t.k) === CF.status) && (!CF.length || lenBand(t) === CF.length);
    });
    var pill = function (key, val, label) { var sel = CF[key] === val; return '<button class="c-pill' + (sel ? ' sel' : '') + '" type="button" data-act="cf" data-k="' + key + '" data-v="' + val + '" aria-pressed="' + sel + '">' + label + '</button>'; };
    var passedN = C.tracks.filter(function (t) { return passed(t.k); }).length;
    var grand = '<div class="card course-card dashed"><div class="cover c-gold"><span class="big-no">All</span><svg class="icon medal lg m-gold" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-trophy"/></svg></div>' +
      '<div class="row wrap gap-6"><span class="tag gold">Grand award</span></div><div class="h-title">Claude Practitioner</div>' +
      '<div class="sub">Pass all five exams to earn the Jaspar Studio Claude Practitioner certificate and the All rounder badge.</div>' + meter(passedN / C.tracks.length * 100, 's-gold') +
      '<div class="between push"><span class="t-sm t-bold t-gold">' + passedN + ' of ' + C.tracks.length + ' exams passed</span><a class="btn btn-xs" href="#trophies">See trophies</a></div></div>';
    var found = '';
    if (q) {
      var seen = {}, hits = [];
      C.tracks.forEach(function (t) { t.items.forEach(function (i) { if (seen[i.url]) return; if ((i.title + ' ' + i.why + ' ' + t.name).toLowerCase().indexOf(q) >= 0) { seen[i.url] = 1; hits.push(ITEM[i.id]); } }); });
      found = '<div class="card"><div class="between"><div class="h-title">Items matching "' + esc(CF.q.trim()) + '"</div><span class="t-sm t-bold t-ink2">' + hits.length + ' found</span></div><div class="stack gap-6">' +
        (hits.length ? hits.map(function (i) { return itemRow(i, { showTrack: true }); }).join('') : '<div class="sub">Nothing matches. Try another word.</div>') + '</div></div>';
    }
    paint('<section class="stack gap-16"><div class="between wrap"><div class="stack gap-2"><h1 class="t-display">Courses</h1><div class="sub">' + C.tracks.length + ' tracks · ' + C.uniqueTotal + ' items · every link opens Anthropic\'s own free material</div></div>' +
      '<div class="search-box">' + ico('i-search', 'icon-sm') + '<input class="text-in" type="search" id="cq" placeholder="Search courses, videos, topics" value="' + esc(CF.q) + '" aria-label="Search"></div></div>' +
      '<div class="card card-tight"><div class="filters"><span class="lbl">Level</span>' + pill('level', 'all', 'All') + pill('level', 'Beginner', 'Beginner') + pill('level', 'Intermediate', 'Intermediate') + pill('level', 'Advanced', 'Advanced') +
      '<span class="lbl">Status</span>' + pill('status', 'new', 'Not started') + pill('status', 'progress', 'In progress') + pill('status', 'passed', 'Passed') +
      '<span class="lbl">Length</span>' + pill('length', 'short', 'Under 2 h') + pill('length', 'mid', '2 to 10 h') + pill('length', 'long', '10 h plus') + '</div></div>' + found +
      '<div class="grid-auto">' + (list.length ? list.map(courseCard).join('') : '<div class="card"><div class="sub">No course matches these filters.</div></div>') + grand + '</div></section>', true);
  }

  /* ---------- track ---------- */
  function itemRow(i, o) {
    o = o || {};
    var d = doneSet().has(i.id), k = KIND[i.type] || KIND.guide;
    return '<div class="item-row' + (d ? ' done' : o.next ? ' next' : '') + '"><button class="tick" type="button" role="checkbox" aria-checked="' + d + '" aria-label="Mark ' + esc(i.title) + ' as done" data-act="tick" data-id="' + esc(i.id) + '">' + ico('i-check', 'icon-sm') + '</button>' +
      '<div class="grow stack gap-2"><a class="item-title" href="' + esc(i.url) + '" target="_blank" rel="noopener">' + esc(i.title) + ico('i-ext', 'icon-sm') + '</a><span class="t-sm t-ink2">' + k[0] + ' · ' + hm(i.min) + (o.showTrack ? ' · ' + esc(TR[i.track].name) : '') + ' · ' + esc(i.why) + '</span></div>' +
      (d ? '<span class="tag ok">Done</span>' : o.next ? '<span class="tag">Up next</span>' : '') + '</div>';
  }
  function examBox(t) {
    var s = S.tracks[t.k], ex = s.exam, left = s.total - s.done;
    if (!ex.ready) return '<div class="locked-box">' + ico('i-clock', 'icon-sm') + 'The exam for this track opens soon.</div>';
    if (ex.open) return '<a class="btn btn-primary" href="#take/' + esc(ex.open) + '">' + ico('i-clock', 'icon-sm') + 'Resume your exam</a>';
    if (!ex.unlocked) return '<div class="locked-box">' + ico('i-lock', 'icon-sm') + 'Tick the ' + left + ' remaining item' + (left === 1 ? '' : 's') + ' to unlock the exam.</div>';
    if (ex.retakeAt) return '<div class="locked-box">' + ico('i-clock', 'icon-sm') + 'Next try from ' + esc(ftime(ex.retakeAt)) + '.</div>';
    return '<a class="btn btn-primary" href="#exam/' + t.k + '">' + (ex.attempts ? 'Retake the exam' : 'Take the exam') + ' ' + ico('i-arrow', 'icon-sm') + '</a>';
  }
  var TRACK_BADGES = { 1: ['starters-gold'], 4: ['agent-builder'], 5: ['numbers-pro'] };
  function vTrack(k) {
    var t = TR[k]; if (!t) return go('courses');
    var s = S.tracks[k], nx = nextItem(t), m = bestMedal(k), E = S.exam;
    var cert = S.certs.find(function (c) { return c.track === k; });
    var badges = (TRACK_BADGES[k] || []).concat(['track-finisher', 'perfect-score', 'quick-thinker']);
    paint('<section class="stack gap-16"><nav class="row t-sm t-bold" aria-label="Breadcrumb"><a href="#courses">Courses</a><span class="t-ink3">/</span><span>' + esc(t.name) + '</span></nav>' +
      '<div class="two-col"><div class="stack gap-16"><div class="card"><div class="row wrap gap-6"><span class="tag ' + (LEVEL_TAG[t.level] || '') + '">' + esc(t.level) + '</span><span class="tag muted">' + t.items.length + ' items</span><span class="tag muted">' + hm(mins(t)) + '</span><span class="tag ok">Certificate</span>' + (passed(k) ? '<span class="tag gold">' + ico('i-medal', 'icon-sm') + MEDAL_NAME[m] + ' · ' + s.best.score + '%</span>' : '') + '</div>' +
      '<h1 class="t-display">' + t.k + '. ' + esc(t.name) + '</h1><div class="sub">' + esc(t.who) + '</div><div class="h-title t-lg mt-6">You will be able to</div><div class="grid-2 t-sm">' +
      (t.outcomes || []).map(function (o) { return '<div class="row top">' + ico('i-check', 'icon-sm t-ok') + esc(o) + '</div>'; }).join('') + '</div></div>' +
      (t.builder ? '<div class="note-strip">' + ico('i-chat') + '<span><b>Practise as you go.</b> The <a href="#prompts">request builder</a> puts the five parts of a good request into practice. Copy three requests to earn the Prompt crafter badge.</span></div>' : '') +
      '<div class="card"><div class="between"><div class="h-title">Items</div><span class="t-sm t-bold ' + (s.done === s.total ? 't-ok' : 't-brand') + '">' + s.done + ' of ' + s.total + ' done · +' + S.xpRules.item + ' XP each</span></div>' + meter(s.done / s.total * 100, s.done === s.total ? 's-ok' : 's-brand') +
      '<div class="stack gap-6">' + t.items.map(function (i) { return itemRow(ITEM[i.id], { next: nx && i.id === nx.id }); }).join('') + '</div>' +
      '<div class="sub">Each item opens Anthropic\'s page in a new tab. Come back and tick it; the tick is saved to your name.</div></div></div>' +
      '<div class="stack gap-12 sticky"><div class="card"><div class="between"><div class="h-title">Track exam</div>' + ico(s.exam.unlocked ? 'i-clock' : 'i-lock') + '</div>' +
      '<div class="grid-2 facts-2 t-sm"><div class="stack gap-2"><span class="t-xs t-bold t-ink3">QUESTIONS</span><b>' + E.questions + '</b></div><div class="stack gap-2"><span class="t-xs t-bold t-ink3">TIME</span><b>' + E.seconds / 60 + ' min</b></div>' +
      '<div class="stack gap-2"><span class="t-xs t-bold t-ink3">PASS MARK</span><b>' + E.pass + '%</b></div><div class="stack gap-2"><span class="t-xs t-bold t-ink3">RETAKE</span><b>after ' + E.retakeHours + ' h</b></div></div>' +
      '<div class="stack gap-6 t-sm"><div class="row">' + medal('bronze') + '<span class="grow">Bronze · 1 star</span><b>' + E.pass + ' to ' + (E.silver - 1) + '%</b></div><div class="row">' + medal('silver') + '<span class="grow">Silver · 2 stars</span><b>' + E.silver + ' to ' + (E.gold - 1) + '%</b></div><div class="row">' + medal('gold') + '<span class="grow">Gold · 3 stars</span><b>' + E.gold + '% plus</b></div></div>' +
      examBox(t) + '<a class="btn" href="#exam/' + k + '">Exam rules</a></div>' +
      '<div class="card"><div class="h-title">Certificate</div><div class="row">' + ico('i-cert', 'icon-lg t-gold') + '<div class="sub">' + (cert ? 'Earned: ' + MEDAL_NAME[cert.medal].toLowerCase() + ', ' + fdate(cert.issuedAt) + '. <a href="#certs/' + esc(cert.no) + '">View it</a>' : 'Pass the exam to receive your Jaspar Studio certificate for ' + esc(t.name) + ', with your medal on it.') + '</div></div></div>' +
      '<div class="card"><div class="h-title">Badges you can earn here</div><div class="sub">A tick means it is already yours.</div><div class="row wrap gap-6">' + badges.map(function (b) { return '<span class="tag ' + (hasBadge(b) ? 'ok' : 'muted') + '">' + (hasBadge(b) ? ico('i-check', 'icon-sm') : '') + esc(badgeName(b)) + '</span>'; }).join('') + '</div></div></div></div></section>');
  }

  /* ---------- exam ---------- */
  function vExamIntro(k) {
    var t = TR[k]; if (!t) return go('courses');
    var s = S.tracks[k], E = S.exam, ex = s.exam;
    var can = ex.ready && ex.unlocked && !ex.retakeAt;
    var why = !ex.ready ? 'The exam for this track opens soon.' : !ex.unlocked ? 'Tick every item in the track first.' : ex.retakeAt ? 'Next try from ' + ftime(ex.retakeAt) + '.' : '';
    paint('<section class="stack gap-16"><div class="card center-col"><div class="row">' + ico('i-clock', 'icon-lg t-brand') + '<div class="stack gap-2"><h1 class="t-display">' + esc(t.name) + ' exam</h1><div class="sub">Objective, multiple choice · about ' + E.seconds / 60 + ' minutes</div></div></div>' +
      '<div class="grid-4"><div class="kpi"><span class="t-xs t-bold t-ink3">QUESTIONS</span><span class="t-display">' + E.questions + '</span></div><div class="kpi"><span class="t-xs t-bold t-ink3">TIME</span><span class="t-display">' + E.seconds / 60 + ':00</span></div>' +
      '<div class="kpi"><span class="t-xs t-bold t-ink3">PASS MARK</span><span class="t-display">' + E.pass + '%</span></div><div class="kpi"><span class="t-xs t-bold t-ink3">ATTEMPT</span><span class="t-display">' + (ex.attempts + 1) + '</span></div></div>' +
      '<div class="h-title t-lg">Before you start</div><div class="stack gap-6 t-sm">' +
      ['Questions are drawn from a larger bank, so every attempt is different.', 'One question per screen. You can flag a question and come back to it.', 'You can change any answer until you submit. The timer does not stop, even if you close the page.', 'When time runs out, your answers so far are submitted.', 'Pass at ' + E.pass + '%. If you do not pass, you can retake after ' + E.retakeHours + ' hours. Your best result counts.', 'Work on your own, without asking Claude. The certificate carries your name.']
        .map(function (r, i) { return '<div class="row top"><span class="step-no">' + (i + 1) + '</span>' + esc(r) + '</div>'; }).join('') + '</div>' +
      (ex.open ? '<div class="between"><a class="btn" href="#track/' + k + '">Back to the track</a><a class="btn btn-primary" href="#take/' + esc(ex.open) + '">Resume exam ' + ico('i-arrow', 'icon-sm') + '</a></div>'
        : can ? '<label class="row t-sm t-bold"><input type="checkbox" id="ready"> I have read the rules and I am ready</label><div class="err" role="alert"></div><div class="between"><a class="btn" href="#track/' + k + '">Not now</a><button class="btn btn-primary" type="button" data-act="start" data-k="' + k + '" disabled>Start exam ' + ico('i-arrow', 'icon-sm') + '</button></div>'
          : '<div class="locked-box">' + ico('i-lock', 'icon-sm') + esc(why) + '</div><div><a class="btn" href="#track/' + k + '">Back to the track</a></div>') + '</div></section>');
  }

  function startTake(id) {
    document.body.classList.add('exam-mode');
    api('GET', '/api/exam/' + encodeURIComponent(id)).then(function (p) {
      if (p.submitted) { RESULT[id] = p.result; document.body.classList.remove('exam-mode'); return go('result/' + id, true); }
      EX = { id: id, p: p, cur: firstOpen(p), review: false, offset: p.now - Date.now(), confirm: false };
      tickTimer(); EX.timer = setInterval(tickTimer, 1000);
      vTake();
    }).catch(function (e) { document.body.classList.remove('exam-mode'); toast(e.message); go('home'); });
  }
  function firstOpen(p) { var i = p.answers.indexOf(null); return i < 0 ? 0 : i; }
  function left() { return Math.max(0, Math.floor((EX.p.deadline - (Date.now() + EX.offset)) / 1000)); }
  function mmss(s) { return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
  function tickTimer() {
    if (!EX) return;
    var s = left();
    $$('.timer-val').forEach(function (e) { e.textContent = mmss(s); e.parentNode.classList.toggle('low', s <= 300); });
    if (s <= 0 && !EX.submitting) submitExam(true);
  }
  function stopExam() { if (EX && EX.timer) clearInterval(EX.timer); EX = null; document.body.classList.remove('exam-mode'); }
  function vTake() {
    var p = EX.p, n = EX.cur, Q = p.questions[n], a = p.answers, f = p.flags;
    var answered = a.filter(function (x) { return x !== null; }).length, flagged = f.filter(Boolean).length;
    var top = '<div class="exam-top"><div class="stack gap-2"><b>' + esc(p.trackName) + ' exam</b><span class="sub-ink">' + (EX.review ? 'Review before you submit' : 'Question ' + (n + 1) + ' of ' + p.questions.length) + '</span></div>' +
      '<span class="timer" role="timer" aria-label="Time left">' + ico('i-clock') + '<span class="timer-val">' + mmss(left()) + '</span></span>' +
      '<button class="btn btn-xs end-btn" type="button" data-act="review">' + (EX.review ? 'Back to questions' : 'End and review') + '</button></div>';
    var body;
    if (EX.review) {
      var open = p.questions.filter(function (q, i) { return a[i] === null || f[i]; });
      body = '<div class="card center-wide"><div class="t-display">Review your answers</div><div class="grid-3"><div class="kpi"><span class="t-xs t-bold t-ink3">ANSWERED</span><span class="t-display t-brand">' + answered + '</span></div>' +
        '<div class="kpi"><span class="t-xs t-bold t-ink3">FLAGGED</span><span class="t-display t-gold">' + flagged + '</span></div><div class="kpi"><span class="t-xs t-bold t-ink3">NOT ANSWERED</span><span class="t-display t-bad">' + (p.questions.length - answered) + '</span></div></div>' +
        '<div class="stack gap-6">' + (open.length ? open.map(function (q) { var i = q.n; return '<div class="item-row">' + (a[i] === null ? '<span class="tag bad">Not answered</span>' : '<span class="tag gold">Flagged</span>') + '<span class="grow t-sm">Q' + (i + 1) + ' · ' + esc(q.q) + '</span><button class="btn btn-xs" type="button" data-act="goq" data-n="' + i + '">Go to</button></div>'; }).join('') : '<div class="note-strip">' + ico('i-check') + '<span>Every question is answered and nothing is flagged.</span></div>') + '</div>' +
        '<div class="err" role="alert"></div><div class="between"><button class="btn" type="button" data-act="review">Back to questions</button><button class="btn btn-primary" type="button" data-act="submit">' + (EX.confirm ? 'Yes, submit now' : 'Submit exam') + '</button></div>' +
        (EX.confirm ? '<div class="sub t-center">You cannot change your answers after this.' + (answered < p.questions.length ? ' Unanswered questions count as wrong.' : '') + '</div>' : '') + '</div>';
    } else {
      body = '<div class="exam-grid"><div class="card"><div class="between"><span class="tag muted">' + esc(Q.section) + '</span><button class="btn btn-xs" type="button" data-act="flag" aria-pressed="' + !!f[n] + '">' + ico('i-flag', 'icon-sm') + (f[n] ? 'Flagged' : 'Flag for review') + '</button></div>' +
        '<div class="q-text" id="qtext">' + esc(Q.q) + '</div><div class="stack gap-8" role="group" aria-labelledby="qtext">' +
        Q.options.map(function (o, i) { var sel = a[n] === i; return '<button class="choice' + (sel ? ' sel' : '') + '" type="button" data-act="choose" data-i="' + i + '" aria-pressed="' + sel + '"><span class="key">' + 'ABCD'[i] + '</span><span>' + esc(o) + '</span></button>'; }).join('') + '</div>' +
        '<div class="between"><button class="btn" type="button" data-act="prev"' + (n === 0 ? ' disabled' : '') + '>' + ico('i-back', 'icon-sm') + 'Previous</button>' +
        (n === p.questions.length - 1 ? '<button class="btn btn-primary" type="button" data-act="review">Review and submit ' + ico('i-arrow', 'icon-sm') + '</button>' : '<button class="btn btn-primary" type="button" data-act="next">Next ' + ico('i-arrow', 'icon-sm') + '</button>') + '</div>' +
        '<div class="t-xs t-ink3 keys-hint">Keys: <span class="kbd">A</span> to <span class="kbd">D</span> choose · <span class="kbd">←</span> <span class="kbd">→</span> move · <span class="kbd">F</span> flag</div></div>' +
        '<div class="card"><div class="h-title t-lg">Question map</div><div class="navgrid">' +
        p.questions.map(function (q, i) { return '<button class="nq' + (f[i] ? ' flag' : a[i] !== null ? ' ans' : '') + (i === n ? ' cur' : '') + '" type="button" data-act="goq" data-n="' + i + '" aria-label="Question ' + (i + 1) + (a[i] !== null ? ', answered' : '') + (f[i] ? ', flagged' : '') + '">' + (i + 1) + '</button>'; }).join('') + '</div>' +
        '<div class="legend"><span><i class="ans"></i>Answered</span><span><i class="flag"></i>Flagged</span><span><i></i>Not answered</span></div>' +
        '<div class="sub">' + answered + ' answered · ' + flagged + ' flagged · ' + (p.questions.length - answered) + ' left</div><button class="btn" type="button" data-act="review">Review all answers</button></div></div>';
    }
    paint('<section class="stack gap-12">' + top + body + '</section>', true);
  }
  function saveAnswer(n, patch) {
    var p = EX.p;
    if ('choice' in patch) p.answers[n] = patch.choice;
    if ('flag' in patch) p.flags[n] = patch.flag;
    var id = EX.id;
    api('POST', '/api/exam/' + encodeURIComponent(id) + '/answer', Object.assign({ n: n }, patch)).catch(function (e) {
      toast(e.message);
      if (e.status === 409 && EX && EX.id === id) submitExam(true);
    });
  }
  function submitExam(auto) {
    if (!EX || EX.submitting) return;
    EX.submitting = true;
    var id = EX.id;
    api('POST', '/api/exam/' + encodeURIComponent(id) + '/submit').then(function (r) {
      RESULT[id] = r; stopExam();
      if (auto) toast('Time is up. Your answers were submitted.');
      return refresh().then(function () { go('result/' + id, true); });
    }).catch(function (e) { if (EX) EX.submitting = false; toast(e.message); });
  }

  function vResult(id) {
    var r = RESULT[id];
    if (!r) {
      paint('<div class="card center-col"><div class="sub">Loading your result</div></div>');
      return api('GET', '/api/exam/' + encodeURIComponent(id)).then(function (p) { if (p.submitted) { RESULT[id] = p.result; vResult(id); } else go('take/' + id, true); }).catch(function (e) { toast(e.message); go('home'); });
    }
    var t = TR[r.track], nt = TR[r.track + 1];
    var pills = (r.xpGain ? '<span class="stat-pill brand">' + ico('i-bolt', 'icon-sm') + '+' + r.xpGain + ' XP</span>' : '') +
      (r.newBadges || []).map(function (b) { return '<span class="stat-pill gold">' + ico('i-star', 'icon-sm') + 'New badge: ' + esc(badgeName(b)) + '</span>'; }).join('') +
      (r.levelUp ? '<span class="stat-pill ok">Level up: ' + esc(r.levelUp.name) + '</span>' : '');
    var wrong = r.review.filter(function (x) { return !x.right; }), right = r.review.filter(function (x) { return x.right; });
    var revisit = function (x) { if (!x.revisit) return ''; var int = x.revisit.url.charAt(0) === '#'; return ' Revisit <a href="' + esc(x.revisit.url) + '"' + (int ? '' : ' target="_blank" rel="noopener"') + '>' + esc(x.revisit.title) + '</a>' + (/[.?!]$/.test(x.revisit.title) ? '' : '.'); };
    paint('<section class="stack gap-16"><div class="result-hero' + (r.passed ? '' : ' miss') + '">' + medal(r.medal, 'xl', r.passed ? 'pop' : '') +
      '<div class="stack gap-8"><span class="tag ' + (r.passed ? 'ok' : 'muted') + ' self-start">' + (r.passed ? 'Passed' : 'Not passed this time') + '</span>' +
      '<div class="row gap-16 wrap"><span class="score">' + r.score + '%</span><div class="stack gap-4"><b class="t-lg">' + (r.passed ? MEDAL_NAME[r.medal] + ' medal · ' : '') + esc(r.trackName) + '</b>' + stars(r.stars) + '</div></div>' +
      (pills ? '<div class="row wrap gap-6">' + pills + '</div>' : '') +
      (r.passed ? '' : '<div class="sub">You need ' + S.exam.pass + '% to pass. Revisit the items below, then try again from ' + esc(ftime(r.retakeAt)) + '.</div>') + '</div>' +
      '<div class="stack gap-8">' + (r.cert ? '<a class="btn btn-primary" href="#certs/' + esc(r.cert) + '">' + ico('i-cert', 'icon-sm') + 'View certificate</a>' : '<a class="btn btn-primary" href="#track/' + r.track + '">Back to the track</a>') +
      (r.passed && nt ? '<a class="btn" href="#track/' + nt.k + '">Next track</a>' : '<a class="btn" href="#courses">All courses</a>') + '</div></div>' +
      '<div class="grid-2"><div class="card"><div class="h-title">By section</div><div class="stack gap-8">' +
      r.sections.map(function (s) { return '<div class="sec-row"><span>' + esc(s.name) + '</span>' + meter(s.right / s.total * 100, s.right / s.total >= 0.7 ? 's-ok' : 's-gold') + '<b>' + s.right + '/' + s.total + '</b></div>'; }).join('') +
      '</div><div class="sub">' + r.correct + ' of ' + r.total + ' right · ' + Math.floor(r.seconds / 60) + ' min ' + (r.seconds % 60) + ' s · attempt ' + r.attemptNo + '</div></div>' +
      '<div class="card"><div class="h-title">Learn from your answers</div><div class="stack gap-8 t-sm">' +
      (wrong.length ? wrong.map(function (x) { return '<div class="choice bad static">' + ico('i-x', 'icon-sm') + '<div class="stack gap-2"><b>Q' + (x.n + 1) + ' · ' + esc(x.q) + '</b><span>' + (x.answered ? 'Your answer was not right.' : 'Not answered.') + ' Topic: ' + esc(x.section) + '.' + revisit(x) + '</span></div></div>'; }).join('') : '<div class="note-strip">' + ico('i-star') + '<span>Every answer right. Well done.</span></div>') +
      (right.length ? '<details><summary class="t-sm t-bold">Show the ' + right.length + ' you got right</summary><div class="stack gap-8 mt-6">' + right.map(function (x) { return '<div class="choice ok static">' + ico('i-check', 'icon-sm') + '<div class="stack gap-2"><b>Q' + (x.n + 1) + ' · ' + esc(x.q) + '</b>' + (x.explain ? '<span>' + esc(x.explain) + '</span>' : '') + '</div></div>'; }).join('') + '</div></details>' : '') +
      '</div><div class="sub">Shows the topic and the item to revisit, never the answer key, so the exam stays fair.</div></div></div></section>');
  }

  /* ---------- certificates ---------- */
  function certTitle(c) { return c.track === 0 ? 'Claude Practitioner: all five tracks' : TR[c.track].name; }
  function certFacts(c) {
    if (c.track === 0) return C.uniqueTotal + ' items · ' + Math.round(totalMins() / 60) + ' hours · five exams';
    var t = TR[c.track]; return 'Score ' + c.score + '% · ' + t.items.length + ' items · ' + hm(mins(t)).replace(' h', ' hours');
  }
  function certHtml(c, verifyHost) {
    return '<div class="cert-wrap"><div class="cert" id="cert"><div class="cert-in"><div class="stack gap-4 mid"><div class="wordmark">JASPAR STUDIO</div><div class="kicker">Learning Platform</div></div>' +
      '<div class="stack gap-8 mid"><h2>Certificate of Completion</h2><div class="t-md t-ink2">This certifies that</div><div class="who">' + esc(c.name) + '</div>' +
      '<div class="t-md t-ink2">' + (c.track === 0 ? 'has completed every learning track and passed all five exams' : 'has completed the learning track and passed its exam') + '</div><div class="t-xl t-heavy">' + esc(certTitle(c)) + '</div>' +
      '<div class="row gap-8">' + medal(c.medal, 'lg') + '<div class="stack gap-2 medal-line"><b>' + MEDAL_NAME[c.medal] + ' distinction</b><span class="t-sm t-ink2">' + esc(certFacts(c)) + '</span></div></div></div>' +
      '<div class="foot"><div class="stack gap-4 l"><span>Issued ' + fdate(c.issuedAt) + '</span><span>Certificate ' + esc(c.no) + '</span></div><div class="sig">For Jaspar Studio</div>' +
      '<div class="stack gap-4 r"><span>Verify at</span><span class="t-bold t-brand">' + esc(verifyHost) + '/verify</span></div></div>' +
      '<div class="disclaimer">Course material by Anthropic, from its free learning programs. This certificate is issued by Jaspar Studio for its own learning platform. It is not an Anthropic certification and is not endorsed by Anthropic.</div></div></div></div>';
  }
  function vCerts(no) {
    var list = S.certs.slice().sort(function (a, b) { return (a.track || 9) - (b.track || 9); });
    var c = list.find(function (x) { return x.no === no; }) || list.find(function (x) { return x.no === certSel; }) || list[0];
    if (c) certSel = c.no;
    var cards = C.tracks.map(function (t) {
      var x = S.certs.find(function (y) { return y.track === t.k; });
      if (x) return '<button class="card card-tight cert-pick" type="button" data-act="pickcert" data-no="' + esc(x.no) + '" aria-pressed="' + (c && x.no === c.no) + '"><div class="row">' + medal(x.medal) + '<div class="grow stack gap-2"><b>' + esc(t.name) + '</b><span class="t-xs t-ink2">' + MEDAL_NAME[x.medal] + ' · ' + fshort(x.issuedAt) + '</span></div><span class="tag ok">Earned</span></div></button>';
      return '<a class="card card-tight cert-pick" href="#track/' + t.k + '"><div class="row">' + medal('none') + '<div class="grow stack gap-2"><b>' + esc(t.name) + '</b><span class="t-xs t-ink2">' + (S.tracks[t.k].exam.unlocked ? 'Exam unlocked' : S.tracks[t.k].done + ' of ' + S.tracks[t.k].total + ' items') + '</span></div><span class="tag muted">To earn</span></div></a>';
    }).join('');
    var gp = S.certs.find(function (y) { return y.track === 0; });
    cards += gp ? '<button class="card card-tight cert-pick" type="button" data-act="pickcert" data-no="' + esc(gp.no) + '" aria-pressed="' + (c && gp.no === c.no) + '"><div class="row"><svg class="icon medal m-gold" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-trophy"/></svg><div class="grow stack gap-2"><b>Claude Practitioner</b><span class="t-xs t-ink2">All five tracks · ' + fshort(gp.issuedAt) + '</span></div><span class="tag gold">Grand award</span></div></button>'
      : '<div class="card card-tight"><div class="row"><svg class="icon medal m-none" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-trophy"/></svg><div class="grow stack gap-2"><b>Claude Practitioner</b><span class="t-xs t-ink2">Pass all five exams</span></div><span class="tag gold">Grand award</span></div></div>';
    paint('<section class="stack gap-16"><div class="between wrap"><h1 class="t-display">My certificates</h1>' + (c ? '<div class="row gap-6"><button class="btn" type="button" data-act="copyverify" data-no="' + esc(c.no) + '">' + ico('i-copy', 'icon-sm') + 'Copy verify link</button><button class="btn btn-primary" type="button" data-act="print">' + ico('i-download', 'icon-sm') + 'Print or save as PDF</button></div>' : '') + '</div>' +
      (c ? certHtml(c, location.host) : '<div class="card center-col t-center"><div class="stack gap-8"><svg class="icon medal xl m-none" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-cert"/></svg><div class="h-title">Your first certificate is one exam away</div><div class="sub">Finish a track, pass its exam, and your Jaspar Studio certificate appears here with your medal on it.</div><div><a class="btn btn-primary" href="#track/' + focusTrack().k + '">Continue ' + esc(focusTrack().name) + '</a></div></div></div>') +
      '<div class="grid-3">' + cards + '</div></section>');
  }

  /* ---------- trophies ---------- */
  function vTrophies() {
    var lv = S.level, X = S.xpRules;
    var ladder = S.levels.map(function (l) { var cls = l[0] < lv.no ? 'done' : l[0] === lv.no ? 'now' : ''; return '<div class="rung ' + cls + '"><b>' + l[0] + ' ' + esc(l[1]) + '</b><div class="t-ink2">' + num(l[2]) + ' XP</div></div>'; }).join('');
    var cab = C.tracks.map(function (t) {
      var m = bestMedal(t.k), b = S.tracks[t.k].best, s = S.tracks[t.k];
      return '<a class="row item-title" href="#track/' + t.k + '">' + medal(m, 'lg') + '<div class="stack gap-2"><b>' + esc(t.name) + '</b>' + (b && m !== 'none' ? stars(RANK[m]) + '<span class="t-xs t-ink2">' + b.score + '% · ' + fshort(b.at) + '</span>' : '<span class="t-xs t-ink2">' + (s.exam.unlocked ? 'Exam unlocked' : s.done ? s.done + ' of ' + s.total + ' items' : 'Not started') + '</span>') + '</div></a>';
    }).join('');
    paint('<section class="stack gap-16"><h1 class="t-display">Trophies</h1><div class="card"><div class="between"><div class="h-title">Level</div><span class="stat-pill brand">' + ico('i-bolt', 'icon-sm') + num(S.xp) + ' XP</span></div><div class="ladder">' + ladder + '</div>' +
      '<div class="row wrap gap-6 t-sm"><span class="tag muted">Item done +' + X.item + '</span><span class="tag muted">Track finished +' + X.track + '</span><span class="tag muted">Bronze +' + X.bronze + '</span><span class="tag muted">Silver +' + X.silver + '</span><span class="tag muted">Gold +' + X.gold + '</span><span class="tag muted">Weekly goal +' + X.goal + '</span><span class="tag muted">Active day +' + X.day + '</span></div>' +
      '<div class="sub">A better medal on a retake adds only the difference. Streak: ' + S.streak.current + ' day' + (S.streak.current === 1 ? '' : 's') + ' now, best ' + S.streak.best + '.</div></div>' +
      '<div class="card"><div class="h-title">Medal cabinet</div><div class="grid-auto">' + cab + '</div></div>' +
      '<div class="card"><div class="between"><div class="h-title">Badges</div><span class="t-sm t-bold">' + S.badges.length + ' of ' + S.badgeList.length + '</span></div><div class="badges">' + S.badgeList.map(function (b) { return badgeCard(b.id); }).join('') + '</div></div></section>');
  }

  /* ---------- prompts (request builder) ---------- */
  var PRESETS = {
    'Board summary': ['I chair a board meeting on Thursday. The directors are busy and some are not finance people.', 'Summarise the attached report so the board can decide whether to approve the new budget.', 'Paste the report here.', 'One short paragraph on the decision, then five bullet points on risks. Under 250 words.', 'Plain English. No jargon. Flag any figure you are unsure of instead of guessing.'],
    'Budget variance note': ['I am the finance planning manager. Our quarterly review is next week and department heads will read this.', 'Explain why actual spend differs from budget this quarter.', 'Paste the budget and actual figures by cost line here.', 'A table of the five biggest variances with amount, percent and a one line reason, then three sentences of overall commentary.', 'Use only the figures I gave you. Mark anything that needs a reason from the department as "to confirm".'],
    'Email reply': ['A supplier has written asking to move our contract renewal date. We value the relationship.', 'Draft a reply agreeing to talk, without committing to the new date yet.', 'Paste their email here.', 'Under 120 words, warm and professional, ending with two meeting slots.', 'Do not mention prices. Do not promise anything.'],
    'Learn a topic': ['I am new to this subject and want to understand it well enough to ask good questions in a meeting.', 'Teach me what an AI agent is and how it differs from a chatbot.', 'No material needed.', 'Five short sections with one everyday example each, then three questions I could ask our team.', 'Avoid technical terms, or explain each one the first time you use it.']
  };
  var FIELDS = [['Context', 'Who it is for and why it matters.'], ['Task', 'What you want, in one plain sentence.'], ['Material', 'Paste the document, figures or notes it needs.'], ['Shape', 'Format, length, and an example if you have one.'], ['Limits', 'Tone, what to avoid, what must be checked.']];
  var pf = ['', '', '', '', ''];
  try { var sp = JSON.parse(localStorage.getItem('lp-prompt') || 'null'); if (Array.isArray(sp) && sp.length === 5) pf = sp; } catch (e) {}
  function saveP() { try { localStorage.setItem('lp-prompt', JSON.stringify(pf)); } catch (e) {} }
  function assembled() { var parts = []; pf.forEach(function (v, j) { v = v.trim(); if (v) parts.push(j === 2 ? 'Here is the material:\n' + v : v); }); return parts.join('\n\n'); }
  function paintPreview() { var pv = $('#pv'); if (!pv) return; var s = assembled(); pv.innerHTML = s ? esc(s) : '<span class="ph">Your request appears here as you type.</span>'; }
  function vPrompts() {
    var pills = Object.keys(PRESETS).map(function (p) { return '<button type="button" class="c-pill" data-act="preset" data-p="' + esc(p) + '">' + esc(p) + '</button>'; }).join('');
    var fields = FIELDS.map(function (f, j) { return '<label class="field-lbl"><span><span class="step-no">' + (j + 1) + '</span>' + f[0] + ' <span class="t-ink3 t-medium">' + f[1] + '</span></span><textarea class="text-area" data-pf="' + j + '" rows="2">' + esc(pf[j]) + '</textarea></label>'; }).join('');
    var uses = hasBadge('prompt-crafter') ? '<span class="tag ok">' + ico('i-check', 'icon-sm') + 'Prompt crafter earned</span>' : '<span class="tag muted">Copy 3 requests to earn Prompt crafter</span>';
    paint('<section class="stack gap-16"><div class="card"><div class="between wrap"><div class="stack gap-4"><h1 class="h-title">Build a better request</h1><p class="sub">Good requests have five parts. Fill in what you can, or start from an example, then copy the result into Claude.</p></div>' + uses + '</div>' +
      '<div class="row wrap gap-6"><span class="t-xs t-bold t-ink2">Start from an example:</span>' + pills + '<button type="button" class="btn btn-xs" data-act="pclear">Clear</button></div></div>' +
      '<div class="grid-2"><div class="card"><div class="stack gap-12">' + fields + '</div></div>' +
      '<div class="sticky-col"><div class="sheet-box"><div class="between"><h2 class="t-lg t-heavy">Your request</h2><button type="button" class="btn btn-primary btn-xs" data-act="pcopy">' + ico('i-copy', 'icon-sm') + 'Copy</button></div><div class="preview" id="pv"></div>' +
      '<p class="t-xs t-ink3">Paste it at <a href="https://claude.ai" target="_blank" rel="noopener">claude.ai</a>. Your draft stays in this browser.</p></div></div></div>' +
      '<div class="card"><h2 class="t-lg t-heavy">The difference it makes</h2><div class="compare"><div class="note-strip"><span><b>Instead of</b><br>"Summarise this report."</span></div>' +
      '<div class="note-strip"><span><b>Try</b><br>"I chair a board meeting on Thursday. Summarise the attached report for directors who have not read it. Give one paragraph on the decision we must make, then five bullet points of risks, under 250 words. Plain English, and flag any figure you are unsure of."</span></div></div>' +
      '<div class="tag-row"><span class="tag ok">Ask Claude to ask you questions first</span><span class="tag ok">Say what was wrong and ask again</span><span class="tag ok">Save requests that work and reuse them</span></div>' +
      '<p class="sub">Go deeper with <a href="https://claude.com/blog/best-practices-for-prompt-engineering" target="_blank" rel="noopener">Anthropic\'s best practices</a> and the <a href="#track/3">Prompt specialization track</a>.</p></div></section>');
    paintPreview();
  }

  /* ---------- me ---------- */
  function vMe() {
    var u = S.user;
    paint('<section class="stack gap-16 center-wide"><div class="card"><div class="row"><span class="avatar">' + esc(initials(u.name)) + '</span><div class="stack gap-2"><h1 class="h-title">' + esc(u.name) + '</h1><span class="t-sm t-ink2">Joined ' + fdate(u.createdAt) + ' · Level ' + S.level.no + ' ' + esc(S.level.name) + (u.role === 'admin' ? ' · Admin' : '') + '</span></div></div>' +
      '<div class="sub">Your name is printed on your certificates. To change it, ask the admin.</div></div>' +
      '<div class="card"><div class="h-title">Settings</div><label class="row t-sm t-bold"><input type="checkbox" data-act="fame"' + (u.fame ? ' checked' : '') + '> Show my certificates in the Hall of fame</label>' +
      '<div class="stack gap-6"><span class="t-sm t-bold">Weekly goal</span><div class="row wrap gap-6">' + [3, 5, 10].map(function (g) { return '<button class="c-pill' + (g === u.goal ? ' sel' : '') + '" type="button" data-act="goal" data-goal="' + g + '" aria-pressed="' + (g === u.goal) + '">' + g + ' items</button>'; }).join('') + '</div></div>' +
      '<div class="row gap-6"><button class="btn btn-xs" type="button" data-act="theme">' + ico('i-sun', 'icon-sm') + 'Light or dark</button></div></div>' +
      installCard('me') +
      '<form class="card" data-form="pin"><div class="h-title">Change your PIN</div><div class="grid-3">' +
      '<label class="field-lbl">Current PIN<input class="text-in pin-in" name="old" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" required></label>' +
      '<label class="field-lbl">New PIN<input class="text-in pin-in" name="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" required></label>' +
      '<label class="field-lbl">New PIN again<input class="text-in pin-in" name="pin2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" required></label></div>' +
      '<div class="err" role="alert"></div><div><button class="btn btn-primary" type="submit">Save new PIN</button></div></form>' +
      (u.role !== 'admin' ? '<details class="card"><summary class="t-sm t-bold">I have an admin claim code</summary><form class="stack gap-8 mt-6" data-form="claim"><label class="field-lbl">Claim code<input class="text-in" name="code" maxlength="12" autocomplete="off" required></label><div class="err" role="alert"></div><div><button class="btn" type="submit">Become admin</button></div></form></details>' : '') +
      '<div><button class="btn" type="button" data-act="logout">' + ico('i-out', 'icon-sm') + 'Sign out</button></div></section>');
  }

  /* ---------- admin ---------- */
  function loadAdmin() { return api('GET', '/api/admin/overview').then(function (o) { ADM.o = o; }); }
  function vAdmin() {
    if (S.user.role !== 'admin') return go('home');
    if (!ADM.o) { paint('<div class="card"><div class="sub">Loading</div></div>'); return loadAdmin().then(vAdmin).catch(function (e) { toast(e.message); }); }
    var o = ADM.o, K = o.kpi;
    var tabs = [['learners', 'Learners'], ['exams', 'Exams'], ['invite', 'Invite and news'], ['certs', 'Certificates']].map(function (x) { return '<button type="button" data-act="atab" data-t="' + x[0] + '" aria-pressed="' + (ADM.tab === x[0]) + '">' + x[1] + '</button>'; }).join('');
    var body = '';
    if (ADM.tab === 'learners') {
      body = '<div class="card"><div class="between"><div class="h-title">Learners</div><span class="t-sm t-bold t-ink2">' + o.learners.length + '</span></div>' +
        (ADM.shown ? '<div class="id-hero"><div class="stack gap-6"><span class="t-sm t-bold">Reset code for ' + esc(ADM.shown.name) + '</span><span class="code-show">' + esc(ADM.shown.code) + '</span><span class="t-sm t-ink2">Give it to them in person or by message. It works once, until ' + esc(ftime(ADM.shown.expiresAt)) + '. Their old PIN keeps working until they use it. This code is not shown again.</span><div class="row gap-6"><button class="btn btn-xs" type="button" data-act="copytext" data-text="' + esc(ADM.shown.code) + '">' + ico('i-copy', 'icon-sm') + 'Copy</button><button class="btn btn-xs" type="button" data-act="hidecode">Done</button></div></div></div>' : '') +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Level</th><th>Items</th><th>Medals</th><th>Last active</th><th>Role</th><th></th></tr></thead><tbody>' +
        o.learners.map(function (l) {
          return '<tr><td><div class="row"><span class="avatar">' + esc(initials(l.name)) + '</span><span class="stack gap-2"><b>' + esc(l.name) + '</b>' + (l.joinedWith ? '<span class="t-xs t-ink2">via ' + esc(l.joinedWith) + '</span>' : '') + '</span>' + (l.locked ? '<span class="tag bad">Locked</span>' : '') + (l.resetPending ? '<span class="tag gold">Reset code out</span>' : '') + '</div></td>' +
            '<td>' + l.level.no + ' ' + esc(l.level.name) + '</td><td>' + l.items + '</td><td><span class="row gap-2">' + l.medals.map(function (m) { return m === 'none' ? '' : medal(m); }).join('') + '</span></td>' +
            '<td>' + rel(l.lastSeen) + '</td><td>' + (l.role === 'admin' ? '<span class="tag">Admin</span>' : 'Learner') + '</td>' +
            '<td><div class="row gap-6"><button class="btn btn-xs" type="button" data-act="resetpin" data-id="' + l.id + '" data-name="' + esc(l.name) + '">Reset PIN</button>' +
            (l.id !== S.user.id ? '<button class="btn btn-xs" type="button" data-act="role" data-id="' + l.id + '" data-role="' + (l.role === 'admin' ? 'learner' : 'admin') + '">' + (l.role === 'admin' ? 'Make learner' : 'Make admin') + '</button>' : '') + '</div></td></tr>';
        }).join('') + '</tbody></table></div></div>';
    } else if (ADM.tab === 'exams') {
      body = '<div class="card"><div class="h-title">Question banks</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Track</th><th>Bank</th><th>Status</th><th>Taken</th><th>Pass rate</th><th></th></tr></thead><tbody>' +
        o.banks.map(function (b) {
          var st = b.status === 'approved' ? '<span class="tag ok">Live</span>' : b.status === 'draft' ? '<span class="tag gold">Waiting for approval</span>' : '<span class="tag muted">No bank</span>';
          return '<tr><td><b>' + b.track + '. ' + esc(b.name) + '</b></td><td>' + (b.count ? b.count + ' questions · ' + esc(b.version) : '') + '</td><td>' + st + '</td><td>' + b.taken + '</td><td>' + (b.taken ? Math.round(b.passed / b.taken * 100) + '%' : 'no attempts') + '</td>' +
            '<td><div class="row gap-6">' + (b.count ? '<button class="btn btn-xs" type="button" data-act="bprev" data-k="' + b.track + '">Preview</button>' : '') +
            (b.status === 'draft' ? '<button class="btn btn-primary btn-xs" type="button" data-act="bapprove" data-k="' + b.track + '">Approve</button>' : '') +
            (b.status === 'approved' ? '<button class="btn btn-xs" type="button" data-act="bwithdraw" data-k="' + b.track + '">Withdraw</button>' : '') + '</div></td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="stack gap-6"><span class="t-sm t-bold">Upload a bank (JSON file)</span><label class="btn self-start file-btn">' + ico('i-upload') + 'Choose a bank file<input class="file-in" type="file" accept="application/json,.json" data-act="bupload"></label><div class="err" id="bank-err" role="alert"></div>' +
        '<div class="sub">A new upload replaces that track\'s bank and waits for approval; the exam stays closed until you approve it. Approve here only after the bank is approved in the Jaspar Admin inbox.</div></div></div>';
      if (ADM.preview) {
        var P = ADM.preview;
        body += '<div class="card"><div class="between"><div class="h-title">Track ' + P.track + ' bank · ' + esc(P.version) + '</div><button class="btn btn-xs" type="button" data-act="bclose">Close</button></div><div class="sub">Answers are shown here only, never to learners.</div><div class="q-list">' +
          P.questions.map(function (q, i) { return '<div class="q-item"><span class="t-xs t-bold t-ink3">' + esc(q.id) + ' · ' + esc(q.section) + '</span><b>' + (i + 1) + '. ' + esc(q.q) + '</b>' + q.options.map(function (op, j) { return '<span class="' + (j === q.answer ? 'right' : '') + '">' + 'ABCD'[j] + '. ' + esc(op) + (j === q.answer ? ' (right)' : '') + '</span>'; }).join('') + (q.source ? '<span class="t-xs t-ink2">Source: ' + esc(q.source) + '</span>' : '') + '</div>'; }).join('') + '</div></div>';
      }
    } else if (ADM.tab === 'invite') {
      var onN = o.invites.filter(function (i) { return i.active; }).length;
      body = '<div class="card"><div class="between"><div class="h-title">Invite codes</div><span class="t-sm t-bold t-ink2">' + onN + ' on</span></div>' +
        '<div class="sub">One code per group. Anyone with a group\'s code can join. Switch a code off to stop new sign ups with it; people who already joined keep their access.</div>' +
        '<div class="stack gap-8">' + o.invites.map(function (i) {
          var k = 'inv:' + i.id;
          return '<div class="item-row inv-row' + (i.active ? '' : ' off') + '"><div class="grow stack gap-2"><span class="row gap-6"><b>' + esc(i.name) + '</b>' + (i.active ? '<span class="tag ok">On</span>' : '<span class="tag muted">Off</span>') + '</span>' +
            '<span class="t-sm t-ink2"><span class="t-mono inv-code">' + esc(i.code) + '</span> · ' + i.joined + ' joined · made ' + fshort(i.createdAt) + '</span></div><div class="row wrap gap-6">' +
            (i.active ? '<button class="btn btn-xs" type="button" data-act="copytext" data-text="' + esc(i.code) + '">' + ico('i-copy', 'icon-sm') + 'Copy code</button><button class="btn btn-xs" type="button" data-act="copyinvite" data-code="' + esc(i.code) + '">' + ico('i-chat', 'icon-sm') + 'Copy WhatsApp message</button>' : '') +
            '<button class="btn btn-xs" type="button" data-act="invtoggle" data-id="' + i.id + '" data-on="' + (i.active ? '0' : '1') + '">' + (i.active ? (ADM.confirm === k ? 'Yes, switch off' : 'Switch off') : 'Switch on') + '</button></div></div>';
        }).join('') + '</div>' +
        '<form class="stack gap-6" data-form="invite"><span class="t-sm t-bold">New group code</span><div class="row wrap gap-6"><input class="text-in grow inv-name" name="name" maxlength="40" required autocomplete="off" placeholder="For example Board" aria-label="Group name"><button class="btn btn-primary" type="submit">Create code</button></div><div class="err" role="alert"></div></form></div>' +
        '<div class="grid-2">' +
        '<form class="card" data-form="news"><div class="h-title">Add to New from Anthropic</div><label class="field-lbl">Title<input class="text-in" name="title" maxlength="140" required></label><label class="field-lbl">Link<input class="text-in" name="url" type="url" required placeholder="https://"></label>' +
        '<div class="grid-2"><label class="field-lbl">Type<select class="text-in" name="kind"><option value="video">Video</option><option value="course">Course</option><option value="guide">Guide</option><option value="webinar">Webinar</option></select></label><label class="field-lbl">Minutes<input class="text-in" name="minutes" type="number" min="1" max="999"></label></div>' +
        '<div class="err" role="alert"></div><div><button class="btn btn-primary" type="submit">Add</button></div></form>' +
        '<div class="card"><div class="h-title">New from Anthropic, as learners see it</div><div class="stack gap-6">' + (o.news.length ? o.news.map(function (n) { return '<div class="item-row"><span class="grow stack gap-2"><a class="item-title" href="' + esc(n.url) + '" target="_blank" rel="noopener">' + esc(n.title) + '</a><span class="t-xs t-ink2">' + esc(n.kind) + (n.minutes ? ' · ' + hm(n.minutes) : '') + ' · added ' + fshort(n.added_at) + '</span></span><button class="btn btn-xs" type="button" data-act="newsdel" data-id="' + n.id + '">Remove</button></div>'; }).join('') : '<div class="sub">Nothing added yet.</div>') + '</div></div></div>';
    } else {
      body = '<div class="card"><div class="h-title">Certificates issued</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Number</th><th>Name</th><th>Track</th><th>Medal</th><th>Issued</th><th></th></tr></thead><tbody>' +
        (o.certificates.length ? o.certificates.map(function (c) {
          var k = 'cert:' + c.no;
          return '<tr><td class="t-mono">' + esc(c.no) + '</td><td>' + esc(c.name) + '</td><td>' + esc(c.trackName) + '</td><td>' + medal(c.medal) + '</td><td>' + fshort(c.issued_at) + '</td><td>' +
            (c.revoked ? '<span class="tag bad">Revoked</span> <button class="btn btn-xs" type="button" data-act="cert" data-no="' + esc(c.no) + '" data-a="restore">Restore</button>' : '<button class="btn btn-xs" type="button" data-act="cert" data-no="' + esc(c.no) + '" data-a="revoke">' + (ADM.confirm === k ? 'Yes, revoke' : 'Revoke') + '</button>') + '</td></tr>';
        }).join('') : '<tr><td colspan="6"><span class="sub">None yet.</span></td></tr>') + '</tbody></table></div><div class="sub">A revoked certificate shows as not valid on the verify page.</div></div>';
    }
    paint('<section class="stack gap-16"><div class="between wrap"><h1 class="t-display">Admin</h1><div class="tabs-pill" role="group" aria-label="Admin sections">' + tabs + '</div></div>' +
      '<div class="grid-4 kpi-grid"><div class="kpi"><span class="t-xs t-bold t-ink3">LEARNERS</span><span class="t-display">' + K.learners + '</span><span class="t-xs t-ink2">' + K.activeWeek + ' active this week</span></div>' +
      '<div class="kpi"><span class="t-xs t-bold t-ink3">ITEMS TICKED</span><span class="t-display">' + num(K.ticks) + '</span><span class="t-xs t-ink2">all learners</span></div>' +
      '<div class="kpi"><span class="t-xs t-bold t-ink3">EXAMS TAKEN</span><span class="t-display">' + K.exams + '</span><span class="t-xs t-ink2">' + K.passed + ' passed</span></div>' +
      '<div class="kpi"><span class="t-xs t-bold t-ink3">CERTIFICATES</span><span class="t-display">' + K.certs + '</span><span class="t-xs t-ink2">' + K.gold + ' gold · ' + K.silver + ' silver · ' + K.bronze + ' bronze</span></div></div>' + body + '</section>', true);
  }
  function inviteMessage(code) {
    return ['*Learn Claude, at your own pace* \uD83C\uDF93', '',
      'I have set up Jaspar Learn, a small learning platform for us. It gathers Anthropic\'s own free courses and videos on Claude into 5 tracks, with a short exam at the end of each track and a certificate.', '',
      '\uD83D\uDC49 ' + location.origin, '',
      '*To join (2 minutes)*',
      '1. Open the link. If it opens inside WhatsApp, choose *Open in Safari* (iPhone) or *Open in Chrome* (Android) first.',
      '2. Tap *I am new*.',
      '3. Type your name as you want it on your certificate.',
      '4. Invite code: *' + code + '*',
      '5. Choose a 6 digit PIN. Please do not reuse a bank or phone PIN, and avoid easy ones like 123456.',
      '6. Tap *Start learning*.', '',
      '*Put it on your phone like an app*',
      'iPhone: in Safari, tap *Share*, then *Add to Home Screen*.',
      'Android: in Chrome, tap the menu \u22EE, then *Install app*.', '',
      '*Good to know*',
      '\u2022 Sign in any time with your name and PIN, on phone or computer. Your progress is saved.',
      '\u2022 A track\'s exam opens once you tick every item in it: 20 questions, 25 minutes, pass mark 70%.',
      '\u2022 Forgot your PIN? Message me and I will send you a reset code.',
      '\u2022 The courses are Anthropic\'s own and free. The certificate comes from Jaspar Studio; it is not an Anthropic certification.', '',
      'Start with Track 1, *Starters*. Enjoy!'].join('\n');
  }
  function adminDo(promise) { return promise.then(function (o) { if (o && o.kpi) ADM.o = o; ADM.confirm = null; vAdmin(); }).catch(function (e) { toast(e.message); }); }

  /* ---------- public verify ---------- */
  function vVerify(no) {
    show('#public');
    var pv = $('#pview');
    pv.innerHTML = '<section class="stack gap-16"><form class="card narrow" data-form="verify"><div class="row">' + ico('i-shield', 'icon-lg t-brand') + '<h1 class="t-display">Verify a certificate</h1></div>' +
      '<div class="row"><input class="text-in grow" name="no" placeholder="JS-LP-2026-0001" value="' + esc(no || '') + '" aria-label="Certificate number" required maxlength="20"><button class="btn btn-primary" type="submit">Check</button></div>' +
      '<div id="vres"></div><div class="sub">Issued by Jaspar Studio, Learning Platform. Not an Anthropic certification.</div></form></section>';
    if (no) checkCert(no);
  }
  function checkCert(no) {
    var out = $('#vres'); out.innerHTML = '<div class="sub">Checking</div>';
    api('GET', '/api/verify/' + encodeURIComponent(no.trim())).then(function (r) {
      if (!r.valid) { out.innerHTML = '<div class="id-hero"><div class="row">' + ico('i-x', 'icon-lg t-bad') + '<div class="stack gap-2"><span class="tag bad self-start">' + (r.revoked ? 'Revoked' : 'Not found') + '</span><span class="t-sm t-ink2">' + (r.revoked ? 'This certificate was withdrawn by Jaspar Studio.' : 'No certificate has this number. Check it and try again.') + '</span></div></div></div>'; return; }
      out.innerHTML = '<div class="id-hero"><div class="row">' + medal(r.medal, 'lg') + '<div class="stack gap-2"><span class="tag ok self-start">Valid certificate</span><b class="t-lg">' + esc(r.name) + '</b><span class="t-sm t-ink2">' + esc(r.track === 0 ? 'Claude Practitioner: all five tracks' : r.trackName) + ' · ' + MEDAL_NAME[r.medal] + ' distinction · ' + fdate(r.issuedAt) + '</span><span class="t-xs t-ink3">' + esc(r.no) + '</span></div></div></div>';
    }).catch(function (e) { out.innerHTML = '<div class="err">' + esc(e.message) + '</div>'; });
  }

  /* ---------- router ---------- */
  function go(h, replace) { if (replace) { history.replaceState(null, '', '#' + h); route(); } else location.hash = h; }
  function route() {
    if (location.pathname.indexOf('/verify') === 0) { var no = decodeURIComponent(location.pathname.split('/')[2] || ''); return vVerify(no); }
    if (!S) return vAuth();
    show('#app'); paintBanner();
    var h = (location.hash || '#home').slice(1), parts = h.split('/'), name = parts[0], arg = parts.slice(1).join('/');
    if (EX && !(name === 'take' && arg === EX.id)) stopExam();
    var nav = { home: 'home', courses: 'courses', track: 'courses', exam: 'courses', take: 'courses', result: 'courses', certs: 'certs', trophies: 'trophies', prompts: 'prompts', me: 'me', admin: 'admin' }[name] || 'home';
    setNav(nav);
    if (name === 'courses') vCourses();
    else if (name === 'track') vTrack(Number(arg));
    else if (name === 'exam') vExamIntro(Number(arg));
    else if (name === 'take') { if (EX && EX.id === arg) vTake(); else startTake(arg); }
    else if (name === 'result') vResult(arg);
    else if (name === 'certs') vCerts(arg);
    else if (name === 'trophies') vTrophies();
    else if (name === 'prompts') vPrompts();
    else if (name === 'me') vMe();
    else if (name === 'admin') { ADM.o = null; vAdmin(); }
    else vHome();
  }
  function refresh() { return api('GET', '/api/state').then(function (s) { S = s; return s; }); }
  function rerender() { var y = window.scrollY; route(); window.scrollTo(0, y); }

  /* ---------- events ---------- */
  function formData(f) { var o = {}; $$('input, select, textarea', f).forEach(function (i) { if (!i.name) return; o[i.name] = i.type === 'checkbox' ? i.checked : i.value; }); return o; }
  function formErr(f, msg) { var e = $('.err', f); if (e) e.textContent = msg || ''; }

  document.addEventListener('submit', function (ev) {
    var f = ev.target, kind = f.dataset.form; if (!kind) return;
    ev.preventDefault();
    var d = formData(f), btn = $('button[type=submit]', f);
    formErr(f, '');
    if ((kind === 'register' || kind === 'reset' || kind === 'pin') && d.pin !== d.pin2) return formErr(f, 'The two PINs do not match.');
    var done = function () { if (btn) btn.disabled = false; };
    if (btn) btn.disabled = true;
    var p;
    if (kind === 'login') p = api('POST', '/api/login', { name: d.name, pin: d.pin });
    else if (kind === 'register') p = api('POST', '/api/register', { name: d.name, invite: d.invite, pin: d.pin, fame: d.fame });
    else if (kind === 'reset') p = api('POST', '/api/reset', { name: d.name, code: d.code, pin: d.pin });
    else if (kind === 'pin') return api('POST', '/api/pin', { old: d.old, pin: d.pin }).then(function () { f.reset(); toast('Your new PIN is saved.'); }).catch(function (e) { formErr(f, e.message); }).then(done);
    else if (kind === 'claim') return api('POST', '/api/admin/claim', { code: d.code }).then(refresh).then(function () { toast('You are now the platform admin.'); go('admin'); }).catch(function (e) { formErr(f, e.message); }).then(done);
    else if (kind === 'invite') return api('POST', '/api/admin/invites', { name: d.name }).then(function (o) { ADM.o = o; ADM.confirm = null; vAdmin(); toast('Code made for ' + d.name.trim() + '.'); }).catch(function (e) { formErr(f, e.message); }).then(done);
    else if (kind === 'news') return adminDo(api('POST', '/api/admin/news', { title: d.title, url: d.url, kind: d.kind, minutes: d.minutes ? Number(d.minutes) : null })).then(done);
    else if (kind === 'verify') { done(); return checkCert(d.no); }
    if (p) p.then(function () { return refresh(); }).then(function () { if (!location.hash || location.hash === '#') history.replaceState(null, '', '#home'); route(); toast('Welcome, ' + first(S.user.name) + '.'); })
      .catch(function (e) { formErr(f, e.message); }).then(done);
  });

  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (t.id === 'cq') { CF.q = t.value; clearTimeout(t._d); t._d = setTimeout(function () { var pos = t.selectionStart; vCourses(); var n = $('#cq'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }, 180); }
    if (t.dataset && t.dataset.pf != null) { pf[Number(t.dataset.pf)] = t.value; saveP(); paintPreview(); }
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.id === 'ready') { var b = $('[data-act=start]'); if (b) b.disabled = !t.checked; }
    if (t.dataset.act === 'fame') api('POST', '/api/settings', { fame: t.checked }).then(function (s) { S = s; toast(t.checked ? 'Your certificates show in the Hall of fame.' : 'Hidden from the Hall of fame.'); }).catch(function (e) { toast(e.message); });
    if (t.dataset.act === 'bupload' && t.files && t.files[0]) {
      var file = t.files[0], err = $('#bank-err');
      if (file.size > 1024 * 1024) { err.textContent = 'That file is too large.'; return; }
      file.text().then(function (txt) { var j; try { j = JSON.parse(txt); } catch (e) { err.textContent = 'That file is not valid JSON.'; return; }
        return api('POST', '/api/admin/banks', j).then(function (o) { ADM.o = o; ADM.preview = null; toast('Bank uploaded for track ' + j.track + '. It waits for your approval.'); vAdmin(); }); })
        .catch(function (e) { err.textContent = e.message; });
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (!EX || EX.review || location.hash !== '#take/' + EX.id) return;
    var tg = ev.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    var k = ev.key.toLowerCase(), i = 'abcd'.indexOf(k); if (i < 0 && '1234'.indexOf(k) >= 0) i = Number(k) - 1;
    if (i >= 0) { ev.preventDefault(); saveAnswer(EX.cur, { choice: i }); vTake(); }
    else if (k === 'arrowright' && EX.cur < EX.p.questions.length - 1) { EX.cur++; vTake(); }
    else if (k === 'arrowleft' && EX.cur > 0) { EX.cur--; vTake(); }
    else if (k === 'f') { saveAnswer(EX.cur, { flag: !EX.p.flags[EX.cur] }); vTake(); }
  });

  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-act]'); if (!el || el.tagName === 'INPUT') return;
    var a = el.dataset.act;
    if (a === 'auth') { authMode = el.dataset.mode; return vAuth(); }
    if (a === 'install') {
      if (!INSTALL) return;
      var pr = INSTALL; INSTALL = null; pr.prompt();
      return pr.userChoice.then(function (r) { if (r && r.outcome === 'accepted') toast('Installed. Find Jaspar Learn on your home screen.'); rerender(); }, function () { rerender(); });
    }
    if (a === 'installhide') { try { localStorage.setItem('lp-install-hide', '1'); } catch (e) {} toast('Hidden. You can install it any time from Me.'); return rerender(); }
    if (a === 'theme') {
      var dark = document.documentElement.getAttribute('data-theme') !== 'dark';
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      try { localStorage.setItem('lp-theme', dark ? 'dark' : 'light'); } catch (e) {}
      syncThemeColor();
      return paintBanner();
    }
    if (a === 'tick') {
      var on = el.getAttribute('aria-checked') !== 'true'; el.disabled = true;
      return api('POST', '/api/tick', { item: el.dataset.id, done: on }).then(function (s) {
        var before = S; S = s;
        if (on) toast('+' + S.xpRules.item + ' XP · ' + ITEM[el.dataset.id].title);
        var k = ITEM[el.dataset.id].track;
        if (on && before.tracks[k].done < before.tracks[k].total && s.tracks[k].done === s.tracks[k].total) toast('Track finished. The exam is unlocked.');
        celebrate(s); rerender();
      }).catch(function (e) { el.disabled = false; toast(e.message); });
    }
    if (a === 'goal') return api('POST', '/api/settings', { goal: Number(el.dataset.goal) }).then(function (s) { S = s; rerender(); }).catch(function (e) { toast(e.message); });
    if (a === 'cf') { var k2 = el.dataset.k, v = el.dataset.v; CF[k2] = (k2 !== 'level' && CF[k2] === v) ? null : v; return vCourses(); }
    if (a === 'start') {
      el.disabled = true;
      return api('POST', '/api/exam/start', { track: Number(el.dataset.k) }).then(function (p) {
        EX = { id: p.id, p: p, cur: firstOpen(p), review: false, offset: p.now - Date.now(), confirm: false };
        EX.timer = setInterval(tickTimer, 1000); document.body.classList.add('exam-mode');
        return refresh().then(function () { go('take/' + p.id); });
      }).catch(function (e) { el.disabled = false; formErr(el.closest('.card'), e.message); });
    }
    if (EX) {
      if (a === 'choose') { saveAnswer(EX.cur, { choice: Number(el.dataset.i) }); return vTake(); }
      if (a === 'flag') { saveAnswer(EX.cur, { flag: !EX.p.flags[EX.cur] }); return vTake(); }
      if (a === 'next') { EX.cur = Math.min(EX.cur + 1, EX.p.questions.length - 1); return vTake(); }
      if (a === 'prev') { EX.cur = Math.max(EX.cur - 1, 0); return vTake(); }
      if (a === 'goq') { EX.cur = Number(el.dataset.n); EX.review = false; EX.confirm = false; return vTake(); }
      if (a === 'review') { EX.review = !EX.review; EX.confirm = false; window.scrollTo(0, 0); return vTake(); }
      if (a === 'submit') { if (!EX.confirm) { EX.confirm = true; return vTake(); } el.disabled = true; return submitExam(false); }
    }
    if (a === 'pickcert') { certSel = el.dataset.no; return go('certs/' + el.dataset.no, true); }
    if (a === 'print') return window.print();
    if (a === 'copyverify') return copy(location.origin + '/verify/' + el.dataset.no, 'Verify link copied.');
    if (a === 'copytext') return copy(el.dataset.text, 'Copied.');
    if (a === 'preset') { pf = PRESETS[el.dataset.p].slice(); saveP(); return vPrompts(); }
    if (a === 'pclear') { pf = ['', '', '', '', '']; saveP(); return vPrompts(); }
    if (a === 'pcopy') {
      var s = assembled(); if (!s) return toast('Fill in at least one part first.');
      return copy(s, 'Copied. Paste it into Claude.').then(function () {
        return api('POST', '/api/event', { kind: 'prompt' }).then(function (r) { if (r.newBadges && r.newBadges.length) return refresh().then(function () { celebrate(r); rerender(); }); });
      });
    }
    if (a === 'logout') return api('POST', '/api/logout').then(function () { S = null; authMode = 'back'; history.replaceState(null, '', '/'); vAuth(); });
    // admin
    if (a === 'atab') { ADM.tab = el.dataset.t; ADM.confirm = null; return vAdmin(); }
    if (a === 'resetpin') return api('POST', '/api/admin/reset-pin', { user: Number(el.dataset.id) }).then(function (r) { ADM.shown = { name: el.dataset.name, code: r.code, expiresAt: r.expiresAt }; return loadAdmin(); }).then(vAdmin).catch(function (e) { toast(e.message); });
    if (a === 'hidecode') { ADM.shown = null; return vAdmin(); }
    if (a === 'role') return adminDo(api('POST', '/api/admin/role', { user: Number(el.dataset.id), role: el.dataset.role }));
    if (a === 'bprev') return api('GET', '/api/admin/banks/' + el.dataset.k).then(function (b) { ADM.preview = b; vAdmin(); }).catch(function (e) { toast(e.message); });
    if (a === 'bclose') { ADM.preview = null; return vAdmin(); }
    if (a === 'bapprove') return adminDo(api('POST', '/api/admin/banks/' + el.dataset.k + '/approve')).then(function () { toast('Exam is live for track ' + el.dataset.k + '.'); });
    if (a === 'bwithdraw') return adminDo(api('POST', '/api/admin/banks/' + el.dataset.k + '/withdraw'));
    if (a === 'invtoggle') {
      var ik = 'inv:' + el.dataset.id;
      if (el.dataset.on === '0' && ADM.confirm !== ik) { ADM.confirm = ik; return vAdmin(); }
      return adminDo(api('POST', '/api/admin/invites/' + el.dataset.id, { active: el.dataset.on === '1' }));
    }
    if (a === 'copyinvite') return copy(inviteMessage(el.dataset.code), 'Message copied. Paste it in WhatsApp.');
    if (a === 'newsdel') return adminDo(api('POST', '/api/admin/news/' + el.dataset.id + '/remove'));
    if (a === 'cert') {
      var key = 'cert:' + el.dataset.no;
      if (el.dataset.a === 'revoke' && ADM.confirm !== key) { ADM.confirm = key; return vAdmin(); }
      return adminDo(api('POST', '/api/admin/certs/' + encodeURIComponent(el.dataset.no) + '/' + el.dataset.a));
    }
  });
  function copy(text, msg) {
    var p = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text) : Promise.reject();
    return p.then(function () { toast(msg); }, function () { toast('Copy did not work. Select and copy it by hand.'); });
  }

  window.addEventListener('hashchange', route);
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); INSTALL = e;
    if (S && ['', '#home', '#me'].indexOf(location.hash) >= 0) rerender();
  });
  window.addEventListener('appinstalled', function () { INSTALL = null; toast('Installed. Find Jaspar Learn on your home screen.'); });
  (function () {
    var b = $('#banner'); if (!b || !window.ResizeObserver) return;
    new ResizeObserver(function () { if (b.offsetHeight) document.documentElement.style.setProperty('--banner-h', b.offsetHeight + 'px'); }).observe(b);
  })();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
  }
  syncThemeColor();

  /* ---------- boot ---------- */
  fetch('/content.json', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (c) {
    C = c; indexContent();
    if (location.pathname.indexOf('/verify') === 0) return route();
    return refresh().then(route).catch(function (e) { if (e.status === 401) { S = null; return vAuth(); } throw e; });
  }).catch(function () {
    var off = navigator.onLine === false;
    $('#boot').innerHTML = '<div class="card narrow t-center"><div class="h-title">' + (off ? 'You are offline' : 'The platform did not load') + '</div><div class="sub">' + (off ? 'Connect to the internet, then open Jaspar Learn again. Your progress is saved.' : 'Check your connection and reload the page.') + '</div></div>';
  });
})();
