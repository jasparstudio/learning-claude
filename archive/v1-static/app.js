/* Learning Claude · Jaspar Studio
   Every link points to Anthropic's own sites. Links checked 4 Dec 2026.
   Progress is kept in this browser only (localStorage). */
(function () {
  'use strict';

  var A = 'https://academy.claude.com/courses/';
  var Y = 'https://www.youtube.com/watch?v=';

  // [type, title, url, minutes or null, why, optional label]
  var TRACKS = [
    { k: 1, short: 'Starters', name: 'Starters', who: 'Everyone starts here. How Claude works, what to trust, and how to work with it well.', items: [
      ['video', 'What happens when you talk to AI?', Y + 'j1Vk6Y-23CY', 5, 'How a model writes an answer, in plain words.'],
      ['course', 'Claude 101', A + 'claude-101', 150, 'The basics of using Claude day to day.'],
      ['video', 'Can you trust what AI tells you?', Y + 'cIMlBw2nqfA', 5, 'When to rely on an answer and when to check it.'],
      ['video', 'What does AI actually know about you?', Y + 'ANDl5Tkru7g', 5, 'What happens to what you share, and how far it goes.'],
      ['course', 'AI Fluency: Framework and foundations', A + 'ai-fluency-framework-foundations', 240, 'The 4D framework: Delegation, Description, Discernment and Diligence.'],
      ['course', 'AI capabilities and limitations', A + 'ai-capabilities-and-limitations', 210, 'An accurate picture of what models can and cannot do.'],
      ['video', 'Which Claude model should you use?', Y + '71-8fJIGi34', 4, 'Choosing a model, and why the cheapest is not always cheapest.'],
      ['guide', 'Getting started with Claude', 'https://support.claude.com/en/articles/12997377-getting-started-with-claude-ai', 10, 'Anthropic\'s help centre guide to the basics.']
    ]},
    { k: 2, short: 'Advanced', name: 'Advanced users', who: 'Claude across the working day: documents, slides, team channels, and tasks it carries out for you.', items: [
      ['video', 'Five brand new ways to use Claude at work', Y + 't2Zo3YAJdj4', 4, 'Meetings, whiteboards, sheets, data and connectors in one tour.'],
      ['video', 'Claude Cowork and chat are now one Claude', Y + 'qMUf-jwSpMo', 1, 'One place to talk and to get work done.'],
      ['course', 'Introduction to Claude Cowork', A + 'introduction-to-claude-cowork', 150, 'Hand Claude real tasks on your files and apps.'],
      ['video', 'Projects are now a conversation with Claude', Y + '5qt_aGyAsKk', 1, 'Keeping a body of work and its context together.'],
      ['video', 'Meet Claude Slides, Claude Design and Claude Docs', Y + 'To5nrYqvR44', 2, 'One brief becomes a deck, images and a one page summary.'],
      ['video', 'Claude for Word: Turn a draft into a finished document', Y + 'x80HVKbZrno', 7, 'Working with Claude inside Microsoft Word.'],
      ['video', 'Getting started with Claude Tag', Y + '_f_rtbW_uFM', 3, 'Adding Claude to a team channel such as Slack.'],
      ['course', 'Introduction to Claude Tag', A + 'introduction-to-claude-tag', 150, 'Claude as a member of the team conversation.'],
      ['course', 'Building effective human-agent teams', A + 'building-effective-human-agent-teams', 45, 'Preparing a team to work alongside AI.', 'beta'],
      ['video', 'How data retention works when using Claude', Y + 'PQGxYvkMobQ', 2, 'What is kept, for how long, and why.'],
      ['course', 'Deploying Claude Enterprise with confidence', A + 'deploying-claude-enterprise-with-confidence', 150, 'The five decisions behind a company rollout.', 'for leaders']
    ]},
    { k: 3, short: 'Prompting', name: 'Prompt specialization', who: 'Ask so you get what you want the first time. Try the request builder, then read Anthropic\'s guides.', builder: true, items: [
      ['guide', 'Best practices for prompt engineering', 'https://claude.com/blog/best-practices-for-prompt-engineering', 20, 'Anthropic\'s own guide to writing good requests.'],
      ['guide', 'Prompt engineering overview', 'https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview', 15, 'The official reference, with a page for each technique.'],
      ['practice', 'Prompt engineering interactive tutorial', 'https://github.com/anthropics/prompt-eng-interactive-tutorial', null, 'Exercises step by step. Written for older models and needs an API key.', 'technical'],
      ['course', 'Introduction to evals', A + 'introduction-to-evals', 60, 'How to test whether a prompt really works, every time.', 'technical']
    ]},
    { k: 4, short: 'Agentic', name: 'Agentic AI', who: 'When Claude does the work, not just the talking: agents, tools, skills and Claude Code, and how companies run them.', items: [
      ['video', 'Building the future of agentic infrastructure', Y + 'ksfm6jeTg3Q', 17, 'Agents moving from tools you prompt to systems that run the business.'],
      ['guide', 'Building effective agents', 'https://www.anthropic.com/engineering/building-effective-agents', 25, 'Anthropic\'s classic article: start simple, add complexity only when needed.'],
      ['course', 'Introduction to subagents', A + 'introduction-to-subagents', 45, 'Splitting a big job across helper agents.'],
      ['course', 'Introduction to agent skills', A + 'introduction-to-agent-skills', 60, 'Packaging know how so Claude can reuse it.'],
      ['course', 'Introduction to Model Context Protocol', A + 'introduction-to-model-context-protocol', 60, 'How Claude connects to other tools and data.'],
      ['course', 'Claude Code 101', A + 'claude-code-101', 90, 'Claude as a hands on builder.'],
      ['course', 'Claude Code in action', A + 'claude-code-in-action', 60, 'Real tasks, start to finish.'],
      ['video', 'How auto mode works with Claude Code', Y + 'b8SV4U6fEIc', 6, 'Long jobs with fewer interruptions, and the safety check behind it.'],
      ['video', 'Building verification loops in Claude Code', Y + 'mQZB0l-rhxE', 3, 'Claude checking its own work as it goes.'],
      ['video', 'DoorDash gave every employee Claude Code', Y + 'hyqLNX3VExQ', 25, 'A company wide rollout, told by the people who ran it.', 'story'],
      ['video', 'How Spotify runs agents across 20M+ lines of code, with Niklas Gustavsson', Y + '9DHZLw5653E', 26, 'Agents at scale in a large engineering team.', 'story'],
      ['video', 'Inside Shopify\'s AI strategy with CTO Mikhail Parakhin', Y + '9GtcbnmldcY', 12, 'A technology chief on where the value really is.', 'story'],
      ['course', 'Building with the Claude API', A + 'building-with-the-claude-api', 540, 'The full developer course, for anyone who wants to build.', 'optional']
    ]},
    { k: 5, short: 'Finance', name: 'Finance planning', who: 'For FP&A, budgeting and reporting. Take Starters first. Keep the numbers in the spreadsheet and use Claude to build, check and explain them.', items: [
      ['guide', 'Getting started with Claude in Excel', 'https://claude.com/resources/tutorials/getting-started-with-claude-in-excel', 10, 'Install the add in and run a first task in a workbook.'],
      ['guide', 'Claude in Excel: help centre guide', 'https://support.claude.com/en/articles/12650343', 10, 'Plans, setup, and what it does not handle, such as macros and VBA.'],
      ['guide', 'Understand and extend an inherited spreadsheet', 'https://claude.com/resources/use-cases/understand-and-extend-an-inherited-spreadsheet', 10, 'Make sense of someone else\'s model before you change it.'],
      ['guide', 'Financial analysis workflows with Claude', 'https://claude.com/resources/tutorials/financial-analysis-workflows-with-claude', 20, 'Analysis workflows, step by step.'],
      ['video', 'Claude Fable 5.1 runs the forecast overnight', Y + 'S9IJ1GgAAxE', 1, 'A forecast built from raw data, with the numbers checked.'],
      ['guide', 'How Anthropic\'s finance team uses Claude', 'https://claude.com/blog/how-anthropics-finance-team-uses-claude-to-shape-the-narrative-behind-the-numbers', 10, 'A monthly variance review against forecast, and the story behind it.'],
      ['webinar', 'How finance teams use Claude Cowork', 'https://claude.com/resources/webinars/how-finance-teams-use-claude-cowork', null, 'Rolling forecasts, variance commentary, flux analysis and board packs.'],
      ['course', 'Introduction to Claude Cowork', A + 'introduction-to-claude-cowork', 150, 'Also in Advanced users. Tick it once and it counts in both.'],
      ['guide', 'Cowork and plugins for finance', 'https://claude.com/blog/cowork-plugins-finance', 10, 'Ready made finance plugins and what each one covers.'],
      ['plugin', 'Finance plugin', 'https://claude.com/plugins/finance', null, 'Monthly close, reconciliation, statements and variance analysis.'],
      ['guide', 'Finance use case library', 'https://claude.com/resources/use-cases/category/finance', null, 'Worked examples to copy and adapt.'],
      ['video', 'Claude Fable 5.1 builds the ops review in Slack', Y + 'G3vwVsh9RtU', 1, 'Raw data to a finished review deck, checked as it goes.']
    ]}
  ];

  var KIND = {
    course: ['Course', 'i-cap', ''], video: ['Video', 'i-play', 'gold'], guide: ['Guide', 'i-doc', 'muted'],
    practice: ['Practice', 'i-code', 'muted'], webinar: ['Webinar', 'i-screen', 'gold'], plugin: ['Plugin', 'i-plug', 'muted']
  };

  var PRESETS = {
    'Board summary': ['I chair a board meeting on Thursday. The directors are busy and some are not finance people.', 'Summarise the attached report so the board can decide whether to approve the new budget.', 'Paste the report here.', 'One short paragraph on the decision, then five bullet points on risks. Under 250 words.', 'Plain English. No jargon. Flag any figure you are unsure of instead of guessing.'],
    'Budget variance note': ['I am the finance planning manager. Our quarterly review is next week and department heads will read this.', 'Explain why actual spend differs from budget this quarter.', 'Paste the budget and actual figures by cost line here.', 'A table of the five biggest variances with amount, percent and a one line reason, then three sentences of overall commentary.', 'Use only the figures I gave you. Mark anything that needs a reason from the department as "to confirm".'],
    'Email reply': ['A supplier has written asking to move our contract renewal date. We value the relationship.', 'Draft a reply agreeing to talk, without committing to the new date yet.', 'Paste their email here.', 'Under 120 words, warm and professional, ending with two meeting slots.', 'Do not mention prices. Do not promise anything.'],
    'Learn a topic': ['I am new to this subject and want to understand it well enough to ask good questions in a meeting.', 'Teach me what an AI agent is and how it differs from a chatbot.', 'No material needed.', 'Five short sections with one everyday example each, then three questions I could ask our team.', 'Avoid technical terms, or explain each one the first time you use it.']
  };
  var FIELDS = [['Context', 'Who it is for and why it matters.'], ['Task', 'What you want, in one plain sentence.'], ['Material', 'Paste the document, figures or notes it needs.'], ['Shape', 'Format, length, and an example if you have one.'], ['Limits', 'Tone, what to avoid, what must be checked.']];

  /* ---------- state ---------- */
  var done = new Set();
  var pf = ['', '', '', '', ''];
  var lastTrack = 1;
  try { done = new Set(JSON.parse(localStorage.getItem('lc-done') || '[]')); } catch (e) {}
  try { lastTrack = Number(localStorage.getItem('lc-last')) || 1; } catch (e) {}
  try { var sp = JSON.parse(localStorage.getItem('lc-prompt') || 'null'); if (Array.isArray(sp) && sp.length === 5) pf = sp; } catch (e) {}
  function save() { try { localStorage.setItem('lc-done', JSON.stringify(Array.from(done))); } catch (e) {} }
  function saveP() { try { localStorage.setItem('lc-prompt', JSON.stringify(pf)); } catch (e) {} }

  /* ---------- helpers ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ico(id, cls) { return '<svg class="icon ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function hm(m) { if (m == null) return 'Your pace'; if (m < 60) return m + ' min'; var h = m / 60; return (h % 1 ? h.toFixed(1) : h) + ' h'; }
  function mins(list) { return list.reduce(function (s, i) { return s + (i[3] || 0); }, 0); }
  function trackDone(t) { return t.items.filter(function (i) { return done.has(i[2]); }).length; }
  var UNIQUE = (function () { var m = new Map(); TRACKS.forEach(function (t) { t.items.forEach(function (i) { if (!m.has(i[2])) m.set(i[2], { i: i, tracks: [] }); m.get(i[2]).tracks.push(t.k); }); }); return Array.from(m.values()); })();
  var TOTAL_MIN = UNIQUE.reduce(function (s, u) { return s + (u.i[3] || 0); }, 0);
  function doneMin() { return UNIQUE.reduce(function (s, u) { return s + (done.has(u.i[2]) ? (u.i[3] || 0) : 0); }, 0); }
  function track(k) { return TRACKS.filter(function (t) { return t.k === k; })[0] || TRACKS[0]; }
  function nextOf(t) { for (var j = 0; j < t.items.length; j++) if (!done.has(t.items[j][2])) return j; return -1; }

  var toastT;
  function toast(msg) { var el = document.getElementById('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('show'); }, 2200); }

  function meter(n, total) {
    var p = total ? Math.round(100 * n / total) : 0;
    return '<div class="meter" role="img" aria-label="' + p + ' percent done">' + (p ? '<span class="s-ok" style="width:' + p + '%"></span>' : '') + '</div>';
  }

  function itemRow(i, opts) {
    opts = opts || {};
    var k = KIND[i[0]] || KIND.guide, d = done.has(i[2]);
    var cls = 'item' + (d ? ' done' : '') + (opts.next ? ' next' : '');
    var tags = '<span class="tag ' + k[2] + ' kind">' + ico(k[1], 'icon-sm') + k[0] + '</span>' +
      (i[5] ? '<span class="tag muted">' + esc(i[5]) + '</span>' : '') +
      (opts.tracks ? opts.tracks.map(function (n) { return '<a class="tag" href="#tracks-' + n + '">' + esc(track(n).short) + '</a>'; }).join('') : '') +
      (opts.next ? '<span class="tag">Up next</span>' : '');
    return '<div class="' + cls + '" data-row="' + esc(i[2]) + '">' +
      '<button type="button" class="tick" role="checkbox" aria-checked="' + d + '" data-tick="' + esc(i[2]) + '" aria-label="Mark done: ' + esc(i[1]) + '">' + ico('i-check', 'icon-sm') + '</button>' +
      '<div class="stack gap-4 grow"><a class="item-title" href="' + esc(i[2]) + '" target="_blank" rel="noopener">' + esc(i[1]) + ico('i-ext', 'icon-sm') + '</a>' +
      '<span class="item-desc">' + esc(i[4]) + '</span><div class="tag-row">' + tags + '</div></div>' +
      '<span class="item-time">' + hm(i[3]) + '</span></div>';
  }

  /* ---------- views ---------- */
  function vHome() {
    var n = done.size, all = UNIQUE.length, t = track(lastTrack), j = nextOf(t);
    if (j < 0) { for (var x = 0; x < TRACKS.length; x++) { if (nextOf(TRACKS[x]) >= 0) { t = TRACKS[x]; j = nextOf(t); break; } } }
    var cont = j >= 0
      ? '<div class="card"><div class="between wrap"><h2 class="t-lg t-heavy">Continue: ' + esc(t.name) + '</h2><a class="btn btn-xs" href="#tracks-' + t.k + '">Open track ' + ico('i-arrow', 'icon-sm') + '</a></div>' + itemRow(t.items[j], { next: true }) + '</div>'
      : '<div class="card"><h2 class="t-lg t-heavy">Every track is done</h2><p class="sub">Anthropic adds new courses and videos often. Check the library from time to time.</p></div>';
    var cards = TRACKS.map(function (tr) {
      var dn = trackDone(tr), c = dn === tr.items.length;
      return '<div class="card track-card' + (c ? ' complete' : '') + '"><div class="row top gap-10"><span class="track-no">' + tr.k + '</span><div class="stack gap-2 grow"><h3 class="t-lg t-heavy">' + esc(tr.name) + '</h3><span class="t-xs t-ink3">' + tr.items.length + ' items · ' + hm(mins(tr.items)) + '</span></div></div>' +
        '<p class="sub">' + esc(tr.who) + '</p>' + meter(dn, tr.items.length) +
        '<div class="between"><span class="t-xs t-bold ' + (dn ? 't-ok' : 't-ink3') + '">' + (c ? 'Complete' : dn ? dn + ' of ' + tr.items.length + ' done' : 'Not started') + '</span><a class="btn btn-xs' + (tr.k === 1 && !dn ? ' btn-primary' : '') + '" href="#tracks-' + tr.k + '">' + (dn ? 'Continue' : 'Start') + '</a></div></div>';
    }).join('');
    return '<section class="card"><div class="hero"><div class="stack gap-8"><h1 class="h-title">Learn Claude at your own pace</h1>' +
      '<p class="sub">Free courses, videos and guides from Anthropic, gathered into five tracks. Everyone starts with Starters, then picks the track that fits what they want to do.</p>' +
      meter(n, all).replace('class="meter"', 'class="meter meter-lg"') + '<span class="t-xs t-ink2">' + n + ' of ' + all + ' items done</span></div>' +
      '<div class="hero-figs"><div class="stack gap-2"><span class="t-display">' + TRACKS.length + '</span><span class="t-xs t-ink2">tracks</span></div>' +
      '<div class="stack gap-2"><span class="t-display">' + all + '</span><span class="t-xs t-ink2">items</span></div>' +
      '<div class="stack gap-2"><span class="t-display">' + Math.round(TOTAL_MIN / 60) + ' h</span><span class="t-xs t-ink2">listed time</span></div></div></div></section>' +
      cont + '<div class="grid-3">' + cards +
      '<div class="card"><h3 class="t-lg t-heavy">Before you start</h3><p class="sub">Make a free account at <a href="https://claude.ai" target="_blank" rel="noopener">claude.ai</a>. The free plan is enough for Starters. Cowork, Claude Code, Claude in Excel and plugins need a paid plan: see <a href="https://claude.com/pricing" target="_blank" rel="noopener">claude.com/pricing</a>.</p>' +
      '<h3 class="t-md t-heavy">Good habits from day one</h3><p class="sub">Claude can be confidently wrong, so check figures, names and quotes. Use your company\'s approved Claude plan for company data, never a personal account. Review anything before it leaves your hands.</p></div></div>' +
      '<p class="note-strip">Every link opens Anthropic\'s own sites: academy.claude.com, claude.com, support.claude.com, platform.claude.com, anthropic.com and Anthropic\'s GitHub. Links checked 4 December 2026. Your ticks stay in this browser only.</p>';
  }

  function vTrack(k) {
    var t = track(k), dn = trackDone(t), nx = nextOf(t);
    lastTrack = t.k; try { localStorage.setItem('lc-last', String(t.k)); } catch (e) {}
    var tabs = '<div class="tabs-pill" role="group" aria-label="Tracks">' + TRACKS.map(function (tr) { return '<button type="button" data-go="#tracks-' + tr.k + '" aria-pressed="' + (tr.k === t.k) + '">' + tr.k + ' ' + esc(tr.short) + '</button>'; }).join('') + '</div>';
    var extra = t.builder ? '<div class="note-strip">' + ico('i-chat') + '<span>Anthropic has not published a prompting video yet, so this track uses its written guides. Start with the <a href="#prompting">request builder</a>: it turns the five parts of a good request into one you can copy.</span></div>' : '';
    return tabs + '<section class="card"><div class="between top wrap"><div class="stack gap-4"><h1 class="h-title">' + t.k + '. ' + esc(t.name) + '</h1><p class="sub">' + esc(t.who) + '</p></div>' +
      '<span class="stat-pill ' + (dn === t.items.length ? 'ok' : 'brand') + '">' + dn + ' of ' + t.items.length + ' · ' + hm(mins(t.items)) + '</span></div>' + meter(dn, t.items.length) + extra +
      '<div class="items">' + t.items.map(function (i, j) { return itemRow(i, { next: j === nx }); }).join('') + '</div></section>';
  }

  function assembled() {
    var parts = [];
    pf.forEach(function (v, j) { v = v.trim(); if (v) parts.push(j === 2 ? 'Here is the material:\n' + v : v); });
    return parts.join('\n\n');
  }
  function vPrompt() {
    var pills = Object.keys(PRESETS).map(function (p) { return '<button type="button" class="c-pill" data-preset="' + esc(p) + '">' + esc(p) + '</button>'; }).join('');
    var fields = FIELDS.map(function (f, j) { return '<label class="field-lbl"><span><span class="step-no">' + (j + 1) + '</span>' + f[0] + ' <span class="t-ink3 t-medium">' + f[1] + '</span></span><textarea class="text-area" data-pf="' + j + '" rows="2">' + esc(pf[j]) + '</textarea></label>'; }).join('');
    return '<section class="card"><div class="stack gap-4"><h1 class="h-title">Build a better request</h1><p class="sub">Good requests have five parts. Fill in what you can, or start from an example, then copy the result into Claude.</p></div>' +
      '<div class="row wrap gap-6"><span class="t-xs t-bold t-ink2">Start from an example:</span>' + pills + '<button type="button" class="btn btn-xs" data-clear>Clear</button></div></section>' +
      '<div class="grid-2"><section class="card"><div class="stack gap-12">' + fields + '</div></section>' +
      '<section class="sticky-col"><div class="sheet-box"><div class="between"><h2 class="t-lg t-heavy">Your request</h2><button type="button" class="btn btn-primary btn-xs" data-copy>' + ico('i-copy', 'icon-sm') + 'Copy</button></div><div class="preview" id="pv"></div>' +
      '<p class="t-xs t-ink3">Paste it at <a href="https://claude.ai" target="_blank" rel="noopener">claude.ai</a>. Your draft stays in this browser.</p></div></section></div>' +
      '<section class="card"><h2 class="t-lg t-heavy">The difference it makes</h2><div class="compare"><div class="note-strip"><span><b>Instead of</b><br>"Summarise this report."</span></div>' +
      '<div class="note-strip"><span><b>Try</b><br>"I chair a board meeting on Thursday. Summarise the attached report for directors who have not read it. Give one paragraph on the decision we must make, then five bullet points of risks, under 250 words. Plain English, and flag any figure you are unsure of."</span></div></div>' +
      '<div class="tag-row"><span class="tag ok">Ask Claude to ask you questions first</span><span class="tag ok">Say what was wrong and ask again</span><span class="tag ok">Save requests that work and reuse them</span></div>' +
      '<p class="sub">Go deeper with <a href="https://claude.com/blog/best-practices-for-prompt-engineering" target="_blank" rel="noopener">Anthropic\'s best practices</a> and the <a href="#tracks-3">Prompt specialization track</a>.</p></section>';
  }
  function paintPreview() {
    var pv = document.getElementById('pv'); if (!pv) return;
    var s = assembled();
    pv.innerHTML = s ? esc(s) : '<span class="ph">Your request appears here as you type.</span>';
  }

  var libFilter = 'all', libQuery = '';
  function vLibrary() {
    var f = [['all', 'All'], ['course', 'Courses'], ['video', 'Videos'], ['other', 'Guides and tools']];
    return '<section class="card"><div class="stack gap-4"><h1 class="h-title">Library</h1><p class="sub">Everything in the tracks, in one place. Items that appear in two tracks are listed once.</p></div>' +
      '<div class="row wrap gap-10"><div class="tabs-pill" role="group" aria-label="Filter">' + f.map(function (x) { return '<button type="button" data-filter="' + x[0] + '" aria-pressed="' + (libFilter === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<label class="search">' + ico('i-search') + '<input class="text-in" type="search" id="lib-q" placeholder="Search titles" aria-label="Search titles" value="' + esc(libQuery) + '"></label></div>' +
      '<div class="items" id="lib-list"></div>' +
      '<div class="between wrap"><span class="t-xs t-ink3">More from Anthropic: <a href="https://academy.claude.com/courses" target="_blank" rel="noopener">all courses</a> · <a href="https://claude.com/resources/videos" target="_blank" rel="noopener">all videos</a></span><button type="button" class="btn btn-xs btn-danger" data-reset>Reset my ticks</button></div></section>';
  }
  function paintLib() {
    var el = document.getElementById('lib-list'); if (!el) return;
    var q = libQuery.trim().toLowerCase();
    var rows = UNIQUE.filter(function (u) {
      var ty = u.i[0];
      var okF = libFilter === 'all' || ty === libFilter || (libFilter === 'other' && ty !== 'course' && ty !== 'video');
      return okF && (!q || (u.i[1] + ' ' + u.i[4]).toLowerCase().indexOf(q) >= 0);
    });
    el.innerHTML = rows.length ? rows.map(function (u) { return itemRow(u.i, { tracks: u.tracks }); }).join('') : '<div class="empty">Nothing matches that search.</div>';
  }

  /* ---------- router ---------- */
  function route() {
    var h = (location.hash || '#home').slice(1), view = document.getElementById('view'), nav = 'home';
    if (/^tracks-[1-5]$/.test(h)) { view.innerHTML = vTrack(Number(h.slice(7))); nav = 'tracks'; }
    else if (h === 'prompting') { view.innerHTML = vPrompt(); paintPreview(); nav = 'prompting'; }
    else if (h === 'library') { view.innerHTML = vLibrary(); paintLib(); nav = 'library'; }
    else { view.innerHTML = vHome(); }
    document.querySelectorAll('[data-nav]').forEach(function (a) { if (a.getAttribute('data-nav') === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.querySelectorAll('[data-nav="tracks"]').forEach(function (a) { a.setAttribute('href', '#tracks-' + lastTrack); });
    stats();
  }
  function stats() {
    document.getElementById('st-done').textContent = done.size + ' of ' + UNIQUE.length;
    document.getElementById('st-left').textContent = hm(TOTAL_MIN - doneMin()) + ' left';
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tick]');
    if (b) {
      var u = b.getAttribute('data-tick'), on = !done.has(u);
      if (on) done.add(u); else done.delete(u);
      save();
      var y = window.scrollY; route(); window.scrollTo(0, y);
      toast(on ? 'Marked done' : 'Marked not done');
      return;
    }
    var g = e.target.closest('[data-go]'); if (g) { location.hash = g.getAttribute('data-go'); return; }
    var p = e.target.closest('[data-preset]');
    if (p) { pf = PRESETS[p.getAttribute('data-preset')].slice(); saveP(); route(); toast('Example loaded. Change it to fit your case.'); return; }
    if (e.target.closest('[data-clear]')) { pf = ['', '', '', '', '']; saveP(); route(); return; }
    if (e.target.closest('[data-copy]')) {
      var s = assembled();
      if (!s) { toast('Fill in at least one part first'); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(function () { toast('Copied. Paste it into Claude.'); }, function () { toast('Copy was blocked. Select the text and copy it.'); });
      else toast('Copy is not available here. Select the text and copy it.');
      return;
    }
    var f = e.target.closest('[data-filter]'); if (f) { libFilter = f.getAttribute('data-filter'); route(); return; }
    var r = e.target.closest('[data-reset]');
    if (r) {
      if (r.getAttribute('data-armed') !== '1') { r.setAttribute('data-armed', '1'); r.textContent = 'Tap again to clear all ticks'; setTimeout(function () { if (r.isConnected) { r.removeAttribute('data-armed'); r.textContent = 'Reset my ticks'; } }, 4000); return; }
      done = new Set(); save(); route(); toast('All ticks cleared');
    }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.hasAttribute('data-pf')) { pf[Number(t.getAttribute('data-pf'))] = t.value; saveP(); paintPreview(); }
    if (t.id === 'lib-q') { libQuery = t.value; paintLib(); }
  });

  /* theme: system -> light -> dark -> system */
  var THEMES = [['system', 'System', 'i-auto'], ['light', 'Light', 'i-sun'], ['dark', 'Dark', 'i-moon']];
  function curTheme() { var a = document.documentElement.getAttribute('data-theme'); return a === 'light' || a === 'dark' ? a : 'system'; }
  function paintTheme() { var c = curTheme(), m = THEMES.filter(function (x) { return x[0] === c; })[0]; document.getElementById('theme-lbl').textContent = m[1]; document.getElementById('theme-ico').setAttribute('href', '#' + m[2]); document.getElementById('theme-btn').setAttribute('aria-label', 'Theme: ' + m[1] + '. Change theme'); }
  document.getElementById('theme-btn').addEventListener('click', function () {
    var i = THEMES.findIndex(function (x) { return x[0] === curTheme(); }), n = THEMES[(i + 1) % 3][0];
    if (n === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', n);
    try { if (n === 'system') localStorage.removeItem('lc-theme'); else localStorage.setItem('lc-theme', n); } catch (e) {}
    paintTheme(); toast('Theme: ' + THEMES[(i + 1) % 3][1]);
  });

  window.addEventListener('hashchange', function () { route(); window.scrollTo(0, 0); });
  paintTheme();
  route();
})();
