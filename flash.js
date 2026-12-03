(function () {
  /* TCF · 🚀 Flash: answers-only recognition drill.
     Learn = only the right answer flashes, its 2-word key phrase highlighted, auto-advance.
     Check = the question as the exam shows it (4 options), pick fast; misses come back
     in the next check and are saved for the morning.
     Data: flash-data.js (window.FLASH), built by build/flash_build.py from data.js. */
  var F = window.FLASH || [];
  var BY = {}; F.forEach(function (x) { BY[x.id] = x; });
  var ORDER = {}; F.forEach(function (x, i) { ORDER[x.id] = i; });

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem('flash-tcf-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('flash-tcf-' + k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem('flash-tcf-' + k); } catch (e) {} }
  };

  /* ---- theme ---- */
  var root = document.documentElement, themeBtn = $('theme-toggle');
  var mq = window.matchMedia('(prefers-color-scheme: dark)');
  function effTheme() { return root.getAttribute('data-theme') || (mq.matches ? 'dark' : 'light'); }
  function paintThemeIcon() { themeBtn.textContent = effTheme() === 'dark' ? '☀︎' : '☾'; }
  themeBtn.addEventListener('click', function () {
    var next = effTheme() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next); try { localStorage.setItem('theme', next); } catch (e) {} paintThemeIcon();
  });
  mq.addEventListener('change', function () { paintThemeIcon(); });
  paintThemeIcon();

  /* ---- settings, pace, misses ---- */
  var SET = LS.get('set', { en: true, speed: 1 });
  var PACE = LS.get('pace', { l: null, c: null });
  var MISSES = LS.get('misses', {});           // id -> times missed
  function saveMisses() { LS.set('misses', MISSES); }
  function words(s) { return (String(s || '').match(/[0-9A-Za-zÀ-ÖØ-öø-ÿœŒæÆ]+/g) || []).length; }
  function learnDur(x) { return (0.7 + 0.12 * words(x.o[x.c]) + (x.st ? 0.04 * words(x.st) : 0)) * SET.speed; }
  var HI = F.filter(function (x) { return x.lv === 'B2' || x.lv === 'C1' || x.lv === 'C2'; });
  var AVG_LEARN = HI.length ? HI.reduce(function (a, x) { return a + learnDur(x) / SET.speed; }, 0) / HI.length : 1.8;
  function paceL() { return PACE.l || AVG_LEARN * SET.speed; }
  function paceC() { return PACE.c || 3.2; }
  function ema(old, v) { return old == null ? v : old * 0.85 + v * 0.15; }

  /* ---- plan: listening and reading apart, one step per exam section, hardest first ---- */
  var LVS = ['C2', 'C1', 'B2', 'B1', 'A2', 'A1'];
  var SNAME = { L: 'Listening', R: 'Reading' }, SICON = { L: '🎧', R: '📖' };
  var RANGE = {};   // 'L5' -> [first, last] question number of that section in the exam
  F.forEach(function (x) {
    if (x.g) return;
    var r = RANGE[x.s + x.sec] || (RANGE[x.s + x.sec] = [x.n, x.n]);
    if (x.n < r[0]) r[0] = x.n;
    if (x.n > r[1]) r[1] = x.n;
  });
  function mk(id, s, when, secs, mode, more) { var o = { id: id, s: s, when: when, secs: secs, mode: mode }; for (var k in more || {}) o[k] = more[k]; return o; }
  var STEPS = [
    // each Now section is followed by its Test: check only, questions and options in random order
    mk('L5', 'L', 'Now', [5], 'lc'), mk('L5t', 'L', 'Test', [5], 'c', { shuffle: true }),
    mk('L4', 'L', 'Now', [4], 'lc'), mk('L4t', 'L', 'Test', [4], 'c', { shuffle: true }),
    mk('L3', 'L', 'Now', [3], 'lc'), mk('L3t', 'L', 'Test', [3], 'c', { shuffle: true }),
    mk('L2', 'L', 'Now', [2], 'lc'), mk('L2t', 'L', 'Test', [2], 'c', { shuffle: true }),
    mk('Leve', 'L', 'Evening', [2, 3, 4, 5], 'c', { gapH: 2 }),
    mk('Lmiss', 'L', 'Night', null, 'lc', { dynamic: true }),
    mk('Lmorn', 'L', 'Morning', [4, 5], 'c'),
    mk('L1', 'L', 'Extra', [1], 'lc'),
    mk('R4', 'R', 'Now', [4], 'lc'), mk('R4t', 'R', 'Test', [4], 'c', { shuffle: true }),
    mk('R3', 'R', 'Now', [3], 'lc'), mk('R3t', 'R', 'Test', [3], 'c', { shuffle: true }),
    mk('Reve', 'R', 'Evening', [3, 4], 'c', { gapH: 2 }),
    mk('Rmiss', 'R', 'Night', null, 'lc', { dynamic: true }),
    mk('Rmorn', 'R', 'Morning', [4], 'c'),
    mk('R2', 'R', 'Extra', [2], 'lc'), mk('R1', 'R', 'Extra', [1], 'lc'),
    // learn only: every card of one section in exam order, no check; open as often as you like
    mk('L5l', 'L', 'Learn', [5], 'l'), mk('L4l', 'L', 'Learn', [4], 'l'), mk('L3l', 'L', 'Learn', [3], 'l'), mk('L2l', 'L', 'Learn', [2], 'l'), mk('L1l', 'L', 'Learn', [1], 'l'),
    mk('R4l', 'R', 'Learn', [4], 'l'), mk('R3l', 'R', 'Learn', [3], 'l'), mk('R2l', 'R', 'Learn', [2], 'l'), mk('R1l', 'R', 'Learn', [1], 'l')
  ];
  STEPS.forEach(function (st) {
    if (st.dynamic) { st.title = 'Your misses'; st.sub = 'learn + check · before sleep, and again after the morning check'; return; }
    var a = st.secs[0], b = st.secs[st.secs.length - 1], lo = Math.min(a, b), hi = Math.max(a, b);
    var ra = RANGE[st.s + lo], rb = RANGE[st.s + hi];
    st.title = (lo === hi ? 'Section ' + lo : 'Sections ' + lo + '–' + hi) + (ra && rb ? ' · Q' + ra[0] + '–' + rb[1] : '');
    st.pick = function (x) { return x.s === st.s && st.secs.indexOf(x.sec) >= 0; };
    var cnt = {}, n = 0;
    F.forEach(function (x) { if (st.pick(x)) { cnt[x.lv] = (cnt[x.lv] || 0) + 1; n++; } });
    st.sub = LVS.filter(function (l) { return cnt[l] >= 0.05 * n; }).join(' + ') + ' · ' + (st.mode === 'c' ? 'check only' : st.mode === 'l' ? 'learn only, no check' : 'learn + check') +
      (st.when === 'Morning' ? ', then your misses again' : '') + (st.when === 'Extra' ? ' · only if you are ahead' : '') +
      (st.shuffle ? ' · questions and options shuffled, new order each time' : '');
  });
  var STEP_BY = {}; STEPS.forEach(function (s) { STEP_BY[s.id] = s; });
  var BLOCK = 20;

  function missIds(s) { return Object.keys(MISSES).filter(function (id) { return BY[id] && BY[id].s === s; }).sort(function (a, b) { return ORDER[a] - ORDER[b]; }); }
  function allIds(step) { return F.filter(step.pick).map(function (x) { return x.id; }); }
  function newIds(step) { return allIds(step).filter(function (id) { return !LEARNED[id]; }); }
  function learnedIds(step) { return allIds(step).filter(function (id) { return LEARNED[id]; }); }   // checks only ask what you learned
  function stepIds(step, st) {
    if (st && st.items) return st.items;
    if (step.dynamic) return missIds(step.s);
    return step.mode === 'lc' ? newIds(step) : step.mode === 'l' ? allIds(step) : learnedIds(step);
  }
  function blocksOf(ids) { var b = []; for (var i = 0; i < ids.length; i += BLOCK) b.push(ids.slice(i, i + BLOCK)); return b; }
  /* each Check comes right after its own Learn block: L1 C1 L2 C2 ... (misses join the next Check) */
  function segments(ids, mode) {
    var seq = [];
    blocksOf(ids).forEach(function (b, i) {
      if (mode !== 'c') seq.push({ t: 'L', ids: b, b: i });
      if (mode !== 'l') seq.push({ t: 'C', ids: b, b: i });
    });
    return seq;
  }
  /* the order used until 2 Dec evening: each Check asked the block before last (L1 L2 C1 L3 C2 ... C_last) */
  function segmentsLag(ids) {
    var blocks = blocksOf(ids), seq = [];
    blocks.forEach(function (b, i) {
      seq.push({ t: 'L', ids: b, b: i });
      if (i > 0) seq.push({ t: 'C', ids: blocks[i - 1], b: i - 1 });
    });
    if (blocks.length) seq.push({ t: 'C', ids: blocks[blocks.length - 1], b: blocks.length - 1 });
    return seq;
  }
  /* a Learn + Check step begun in the old order moves to the same place in the new one; no card is skipped or lost */
  function convertLag(st) {
    var items = st.items || [], cur = segmentsLag(items)[st.seg], nb = Math.ceil(items.length / BLOCK);
    var redo = (st.redo || []).slice();
    function addRedo(ids) { ids.forEach(function (id) { if (redo.indexOf(id) < 0) redo.push(id); }); }
    st.v = 2;
    if (!cur) return st;                                   // past the last block (misses again): same place in both orders
    if (cur.t === 'L') {
      st.seg = 2 * cur.b;                                  // keep learning this block where you are
      if (cur.b > 0) addRedo(blocksOf(items)[cur.b - 1]);  // the block before was not checked yet: it joins this block's Check
    } else if (cur.b + 1 < nb) {
      addRedo(st.queue ? st.queue.slice(st.pos) : cur.ids);     // the rest of this Check joins the next one
      st.seg = 2 * (cur.b + 1) + 1; st.queue = null; st.pos = 0; // the next block is already learned: go to its Check
    } else {
      st.seg = 2 * cur.b + 1;                              // the last Check: same place
    }
    st.redo = redo;
    return st;
  }

  /* learned = every answer already shown in a Learn block, kept across steps so nothing is learned twice */
  var LEARNED = LS.get('learned', null);
  if (!LEARNED) {   // first run of this version: carry over what the earlier level-based steps taught
    LEARNED = {};
    var lastOld = 0, any = { L: 0, R: 0 };
    [['c', ['C2', 'C1']], ['b2lc', ['B2']], ['b1', ['B1']], ['a', ['A2', 'A1']]].forEach(function (o) {
      var st = LS.get('step-' + o[0], null); if (!st) return;
      var ids = F.filter(function (x) { return o[1].indexOf(x.lv) >= 0; }).map(function (x) { return x.id; });
      segmentsLag(ids).forEach(function (s, i) {
        if (s.t !== 'L') return;
        var got = (st.done || i < st.seg) ? s.ids : (i === st.seg && st.queue ? st.queue.slice(0, st.pos) : []);
        got.forEach(function (id) { LEARNED[id] = 1; any[BY[id].s] = 1; });
      });
      lastOld = Math.max(lastOld, LS.get('fin-' + o[0], 0) || 0);
    });
    ['L', 'R'].forEach(function (s) { if (any[s] && !LS.get('last-' + s, 0)) LS.set('last-' + s, lastOld || Date.now()); });
    LS.set('learned', LEARNED);
  }
  function markLearned(id) {
    if (!id || !BY[id]) return;
    LS.set('last-' + BY[id].s, Date.now());
    if (!LEARNED[id]) { LEARNED[id] = 1; LS.set('learned', LEARNED); }
  }
  function freshState(step, again) {
    var st = { v: 2, seg: 0, queue: null, pos: 0, redo: [], ok: 0, n: 0, done: false };
    if (step.dynamic) st.items = missIds(step.s);
    else if (step.mode === 'lc') st.items = again ? allIds(step) : newIds(step);
    else if (step.mode === 'l') st.items = allIds(step);
    else st.items = learnedIds(step);
    if (step.shuffle) st.items = seededShuffle(st.items, (Math.random() * 4294967296) >>> 0);
    return st;
  }
  function loadState(step) {
    var st = LS.get('step-' + step.id, null);
    if (st && step.mode === 'lc' && !st.done && st.v !== 2) { convertLag(st); LS.set('step-' + step.id, st); }
    return st;
  }

  /* remaining cards / minutes for a step */
  function remaining(step, st) {
    st = st || freshState(step);
    if (st.done) return { l: 0, c: 0, total: 0, doneCards: 1, allCards: 1 };
    var seq = segments(stepIds(step, st), step.mode), l = 0, c = 0, all = 0;
    seq.forEach(function (s, i) {
      all += s.ids.length;
      if (i < st.seg) return;
      var left = s.ids.length;
      if (i === st.seg && st.queue) left = Math.max(0, st.queue.length - st.pos);
      if (s.t === 'L') l += left; else c += left;
    });
    c += (st.redo || []).length;
    return { l: l, c: c, total: l + c, doneCards: Math.max(0, all - l - c + (st.redo || []).length), allCards: all };
  }
  function minutes(r) { return Math.round((r.l * paceL() + r.c * paceC()) / 60); }

  /* ---- views ---- */
  var wrap = $('card-wrap');
  var R = null;        // running step: {step, st, seq}
  var timer = { raf: 0, start: 0, dur: 0, paused: false, left: 0 };
  var shownAt = 0, answered = false, autoNext = 0;
  /* A tap meant for one card must not land on the next one: when a Learn card auto-advances just as you tap,
     the tap used to skip the new card unseen (it then showed up in Check as "never seen"). Taps and keys are
     ignored for GUARD ms after a card appears, and for CONT ms after you answer a Check. */
  var GUARD = 450, CONT = 350, cardAt = 0, answeredAt = 0;
  function tooSoon() { return performance.now() - cardAt < GUARD; }
  function userNext() { if (!tooSoon()) learnNext(); }
  function cont() { if (performance.now() - answeredAt >= CONT) { clearTimeout(autoNext); advance(); } }

  function showRunChrome(on) {
    $('runbar').hidden = !on; $('runstatus').hidden = !on;
    $('timerbar').hidden = true; $('learn-actions').hidden = true; $('hint').hidden = true;
  }

  var SUBJ = LS.get('subj', 'L') === 'R' ? 'R' : 'L';
  function renderHome() {
    stopTimer(); clearTimeout(autoNext); R = null; showRunChrome(false);
    var slot = { Now: 0, Evening: 0, Night: 0, Morning: 0 };
    var tabs = '<div class="fl-tabs">' + ['L', 'R'].map(function (s) {
      var m = 0;
      STEPS.forEach(function (st) { if (st.s === s && st.when === 'Now') m += minutes(remaining(st, loadState(st))); });
      return '<button class="fl-tab' + (SUBJ === s ? ' on' : '') + '" data-subj="' + s + '">' + SICON[s] + ' ' + SNAME[s] + '<span>' + (m ? 'now ~' + m + ' min' : 'now ✓') + '</span></button>';
    }).join('') + '</div>';
    var html = '<div class="fl-home">' + tabs +
      '<div class="fl-rule"><h2>How it works</h2><ol>' +
      '<li><b>Learn</b>: only the right answer flashes. Lock in the <mark>2-word phrase</mark>.</li>' +
      '<li><b>Check</b>: right after each Learn block, the same cards, shuffled. Pick fast. Misses come back in the next Check; everything comes back this evening, and the hardest sections tomorrow morning.</li>' +
      '<li><b>Exam</b>: read the 4 options first. The one with your phrase → pick it. One familiar word is not enough. Nothing rings a bell → answer normally.</li>' +
      '</ol></div>';
    var rows = '', learnHead = false;
    STEPS.forEach(function (step) {
      if (step.s !== SUBJ) return;
      if (step.mode === 'l' && !learnHead) { learnHead = true; rows += '<h2 style="font-size:15px;margin:18px 0 2px">Learn only</h2><div class="fl-step-sub" style="margin-bottom:6px">One section, every card, exam order, no check. Any time, as often as you like.</div>'; }
      var st = loadState(step);
      var ids = stepIds(step, st), n = ids.length;
      var all = step.dynamic ? n : allIds(step).length;
      var r = remaining(step, st);
      var min = minutes(r);
      var learnedEarlier = !st && step.mode === 'lc' && !step.dynamic && !n && all;
      var done = (st && st.done) || learnedEarlier;
      if (!done && step.when in slot) slot[step.when] += min;
      var timing = '';
      if (step.gapH && !done) {
        var last = LS.get('last-' + step.s, 0);
        if (last) { var at = new Date(last + step.gapH * 3600e3); if (Date.now() < at.getTime()) timing = ' · best from ' + at.getHours() + ':' + ('0' + at.getMinutes()).slice(-2); }
        else timing = ' · about ' + step.gapH + ' h after the Now sections';
      }
      var pct = done ? 100 : r.allCards ? Math.round(100 * r.doneCards / r.allCards) : 0;
      var acc = st && st.n ? ' · check ' + Math.round(100 * st.ok / st.n) + '% right' : '';
      var count = step.dynamic || step.mode === 'l' ? n + ' questions' : step.mode === 'c' ? (n < all ? n + ' you learned, of ' + all : all + ' questions') :
        (n < all && !(st && st.done) ? n + ' new of ' + all : all + ' questions');
      var canOpen = (step.mode === 'lc' || step.mode === 'l') && !step.dynamic ? all > 0 : n > 0;
      var go = !canOpen ? (step.mode === 'c' ? 'Learn first' : '—') : done ? 'Done ✓' : st && (st.seg || st.pos) ? 'Resume · ~' + min + ' min' : 'Start · ~' + min + ' min';
      rows += '<button class="fl-step' + (done ? ' done' : '') + '" data-step="' + step.id + '"' + (canOpen ? '' : ' disabled') + '>' +
        '<span class="fl-step-when">' + esc(step.when) + '</span>' +
        '<span class="fl-step-main"><div class="fl-step-title">' + esc(step.title) + '</div>' +
        '<div class="fl-step-sub">' + esc(step.sub) + ' · ' + count + acc + esc(timing) + '</div>' +
        '<div class="fl-step-bar"><div style="width:' + pct + '%"></div></div></span>' +
        '<span class="fl-step-go">' + go + '</span></button>';
    });
    html += '<div class="fl-total"><span>' + SNAME[SUBJ] + ': now <b>~' + slot.Now + ' min</b> · evening <b>~' + slot.Evening + '</b> · night <b>~' + slot.Night + '</b> · morning <b>~' + slot.Morning + '</b>, at ' + (PACE.l ? 'your' : 'a default') + ' pace (' +
      paceL().toFixed(1) + ' s learn, ' + paceC().toFixed(1) + ' s check)</span>' +
      '<button class="fl-reset" id="reset-all">Reset progress</button></div>' + rows +
      '<details class="fl-more"><summary>Why this order</summary>' +
      '<p>One step per exam section, hardest section first. B2, C1 and C2 are 498 of the 699 points, and one C2 question is worth 11 A1 questions.</p>' +
      '<p>An answer you already learned in another step is skipped, so nothing is learned twice.</p>' +
      '<p>Only right answers are shown. Wrong options you have seen start to feel familiar too.</p>' +
      '<p>Phrase, not word: in 7 of 10 B2+ questions a wrong option contains a word that is a right answer somewhere else. ' +
      'The highlighted 2-word phrase picks the right option in 97 of 100.</p>' +
      '<p>⚠ cards: the phrase is one word or shows up in a wrong option elsewhere, so the wrong options are listed, struck out.</p>' +
      '<p>Spacing: each question is checked right after its Learn block, again 2 or more hours later, misses once more before sleep, then after sleep. Finish the morning by about 8:00.</p></details></div>';
    wrap.innerHTML = html;
    Array.prototype.forEach.call(wrap.querySelectorAll('.fl-tab'), function (b) {
      b.addEventListener('click', function () { SUBJ = b.getAttribute('data-subj'); LS.set('subj', SUBJ); renderHome(); });
    });
    Array.prototype.forEach.call(wrap.querySelectorAll('.fl-step'), function (b) {
      b.addEventListener('click', function () { openStep(STEP_BY[b.getAttribute('data-step')]); });
    });
    $('reset-all').addEventListener('click', function () {
      if (!confirm('Reset all progress and misses, listening and reading?')) return;
      STEPS.concat(['c', 'b2lc', 'eve', 'miss', 'mc', 'b1', 'a'].map(function (id) { return { id: id }; })).forEach(function (s) { LS.del('step-' + s.id); LS.del('fin-' + s.id); });
      LEARNED = {}; LS.set('learned', LEARNED); LS.del('last-L'); LS.del('last-R');
      MISSES = {}; saveMisses(); renderHome();
    });
    $('stage').scrollTop = 0;
  }

  function openStep(step) {
    var st = loadState(step);
    if (!st || st.done) st = freshState(step, st && st.done);
    if (!stepIds(step, st).length && step.mode === 'lc' && !step.dynamic) st = freshState(step, true);   // all learned earlier: go again
    var ids = stepIds(step, st);
    if (!ids.length) return;
    R = { step: step, st: st, seq: segments(ids, step.mode) };
    showRunChrome(true);
    $('run-title').textContent = SICON[step.s] + ' ' + step.when + ' · ' + step.title;
    startSeg();
  }
  function save() { if (R) LS.set('step-' + R.step.id, R.st); }

  function seededShuffle(a, seed) {
    a = a.slice(); var s = seed >>> 0 || 1;
    for (var i = a.length - 1; i > 0; i--) { s = (s * 1664525 + 1013904223) >>> 0; var j = s % (i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function curSeg() {
    var s = R.seq[R.st.seg];
    if (s) return s;
    if ((R.st.queue && R.st.pos < R.st.queue.length) || R.st.redo.length) return { t: 'C', ids: [], extra: true };
    return null;
  }
  function startSeg() {
    var seg = curSeg();
    if (!seg) { finish(); return; }
    if (!R.st.queue) {
      var q = seg.ids.slice();
      if (seg.t === 'C') { q = seededShuffle(q, R.st.seg * 7919 + q.length).concat(R.st.redo); R.st.redo = []; }
      R.st.queue = q; R.st.pos = 0; save();
    }
    if (!R.st.queue.length) { R.st.seg++; R.st.queue = null; save(); startSeg(); return; }
    render();
  }
  function advance() {
    R.st.pos++;
    if (R.st.pos >= R.st.queue.length) { R.st.seg++; R.st.queue = null; }
    save(); startSeg();
  }
  function finish() {
    stopTimer(); R.st.done = true; save(); LS.set('fin-' + R.step.id, Date.now());
    if (R.step.dynamic) LS.del('step-' + R.step.id);  // misses list changes: next run starts fresh
    var acc = R.st.n ? Math.round(100 * R.st.ok / R.st.n) + '% right in checks. ' : '';
    var nm = missIds(R.step.s).length;
    showRunChrome(false);
    wrap.innerHTML = '<div class="fl-done"><div class="fl-done-big">✓</div><b>' + esc(SNAME[R.step.s] + ' · ' + R.step.when + ' · ' + R.step.title) + ' done.</b><br>' +
      acc + (nm ? nm + ' misses saved for the morning.' : '') +
      '<br><button class="cram-act primary" id="done-home">Back to the plan</button></div>';
    $('done-home').addEventListener('click', renderHome);
  }

  function updateStatus() {
    var seg = curSeg(), r = remaining(R.step, R.st);
    var segIdx = 0, segTot = 0;
    R.seq.forEach(function (s, i) { if (s.t === seg.t) { segTot++; if (i <= R.st.seg) segIdx++; } });
    $('run-seg').textContent = seg.extra ? '· Check again (misses)' : (seg.t === 'L' ? '· Learn ' : '· Check ') + segIdx + '/' + segTot;
    $('progress-fill').style.width = (r.allCards ? 100 * r.doneCards / r.allCards : 0) + '%';
    var acc = R.st.n ? ' · ' + Math.round(100 * R.st.ok / R.st.n) + '% right' : '';
    $('stat').textContent = '~' + minutes(r) + ' min left' + acc;
    $('t-en').classList.toggle('on', !!SET.en);
  }

  function hl(s, k) { return esc(s.slice(0, k[0])) + '<mark>' + esc(s.slice(k[0], k[1])) + '</mark>' + esc(s.slice(k[1])); }
  function badge(x) { return '<div class="fl-meta"><span class="fl-lv ' + x.lv + '">' + x.lv + '</span><span>' + (x.s === 'L' ? '🎧 Listening' : '📖 Reading') + ' · Section ' + x.sec + '</span>' + (x.tr ? '<span title="Phrase alone is not enough: wrong options listed">⚠</span>' : '') + '<span class="fl-paused" id="paused"></span></div>'; }

  function render() {
    stopTimer(); clearTimeout(autoNext); answered = false;
    var seg = curSeg(), x = BY[R.st.queue[R.st.pos]];
    updateStatus();
    shownAt = cardAt = performance.now();
    if (seg.t === 'L') renderLearn(x); else renderCheck(x);
    $('stage').scrollTop = 0;
  }

  /* ---- learn ---- */
  function renderLearn(x) {
    var others = x.o.filter(function (o, i) { return i !== x.c; });
    wrap.innerHTML = '<div class="fl-card" id="card">' + badge(x) +
      (x.st ? '<div class="fl-stem">' + esc(x.st) + '</div>' : '') +
      '<div class="fl-ans">' + hl(x.o[x.c], x.k) + '</div>' +
      (SET.en && x.e[x.c] ? '<div class="fl-en">' + esc(x.e[x.c]) + '</div>' : '') +
      (x.tr ? '<div class="fl-among"><b>Not:</b> ' + others.map(function (o) { return '<s>' + esc(o) + '</s>'; }).join(' · ') + '</div>' : '') +
      '</div>';
    $('card').addEventListener('click', userNext);
    $('learn-actions').hidden = false; $('timerbar').hidden = false;
    $('hint').hidden = false; $('hint').innerHTML = 'Tap card or <b>→</b> next · <b>Space</b> pause · <b>F</b>/<b>S</b> faster/slower · now ' + learnDur(x).toFixed(1) + ' s a card';
    $('back').disabled = R.st.pos === 0;
    startTimer(learnDur(x));
  }
  function learnNext() {
    markLearned(R.st.queue[R.st.pos]);
    var dt = (performance.now() - shownAt) / 1000;
    if (!timer.paused) { PACE.l = ema(PACE.l, Math.min(Math.max(dt, 0.4), 8)); LS.set('pace', PACE); }
    advance();
  }
  function startTimer(sec) {
    timer.dur = sec * 1000; timer.left = timer.dur; timer.start = performance.now();
    if (timer.paused) { paintPause(); $('timerfill').style.width = '100%'; return; }
    tick();
  }
  function tick() {
    cancelAnimationFrame(timer.raf);
    timer.raf = requestAnimationFrame(function step(now) {
      var el = now - timer.start, frac = Math.min(1, el / timer.left);
      $('timerfill').style.width = (100 * (1 - frac) * timer.left / timer.dur) + '%';
      if (frac >= 1) { learnNext(); return; }
      timer.raf = requestAnimationFrame(step);
    });
  }
  function stopTimer() { cancelAnimationFrame(timer.raf); timer.raf = 0; }
  function togglePause() {
    if (!R || curSeg().t !== 'L') return;
    if (timer.paused) { timer.paused = false; timer.start = performance.now(); shownAt = performance.now(); tick(); }
    else { timer.paused = true; stopTimer(); timer.left = Math.max(0, timer.left - (performance.now() - timer.start)); }
    paintPause();
  }
  function paintPause() { $('pause').textContent = timer.paused ? '▶' : '⏸'; var p = $('paused'); if (p) p.textContent = timer.paused ? 'PAUSED' : ''; }
  function setSpeed(f) {
    SET.speed = Math.min(3, Math.max(0.4, SET.speed * f)); LS.set('set', SET);
    PACE.l = null; LS.set('pace', PACE);     // re-measure at the new speed
    if (R && curSeg().t === 'L') render();
  }

  /* ---- check ---- */
  /* display order of the 4 options: as in the exam, or shuffled for a 'shuffle' step (kept while the card is up) */
  function optOrder(x) {
    if (!R.step.shuffle) return [0, 1, 2, 3];
    var k = R.st.seg + ':' + R.st.pos + ':' + x.id;
    if (!R.perm || R.perm.k !== k) R.perm = { k: k, o: seededShuffle([0, 1, 2, 3], (Math.random() * 4294967296) >>> 0) };
    return R.perm.o;
  }
  function renderCheck(x) {
    $('learn-actions').hidden = true; $('timerbar').hidden = true;
    var ord = R.ord = optOrder(x);
    wrap.innerHTML = '<div class="fl-card" style="cursor:default">' + badge(x) +
      '<div class="fl-q">' + (x.st ? esc(x.st) : 'Which one did you learn?') + '</div>' +
      '<ul class="fl-opts">' + ord.map(function (oi, i) {
        return '<li><button class="fl-opt" data-i="' + i + '"><span class="fl-l">' + 'ABCD'[i] + '</span><span class="fl-ot">' + esc(x.o[oi]) + '</span></button></li>';
      }).join('') + '</ul><div class="fl-feedback" id="fb"></div></div>';
    Array.prototype.forEach.call(wrap.querySelectorAll('.fl-opt'), function (b) {
      b.addEventListener('click', function () { pick(+b.getAttribute('data-i')); });
    });
    $('hint').hidden = false; $('hint').innerHTML = 'Tap an option or press <b>1–4</b> · go with what feels seen';
  }
  function pick(i) {
    if (answered) { cont(); return; }
    if (tooSoon()) return;
    answered = true; answeredAt = performance.now();
    var x = BY[R.st.queue[R.st.pos]], ord = R.ord || [0, 1, 2, 3], ok = ord[i] === x.c, ci = ord.indexOf(x.c);   // i = position on screen
    var dt = (performance.now() - shownAt) / 1000;
    PACE.c = ema(PACE.c, Math.min(Math.max(dt, 0.6), 15)); LS.set('pace', PACE);
    R.st.n++;
    var btns = wrap.querySelectorAll('.fl-opt');
    btns[ci].classList.add('correct');
    btns[ci].querySelector('.fl-ot').innerHTML = hl(x.o[x.c], x.k) + (SET.en && x.e[x.c] ? '<span class="fl-oe">' + esc(x.e[x.c]) + '</span>' : '');
    if (ok) {
      R.st.ok++;
      if (R.step.dynamic && MISSES[x.id]) { delete MISSES[x.id]; saveMisses(); }
      save(); updateStatus();
      $('fb').innerHTML = 'Right. Tap anywhere or press Enter. <button class="fl-guess" id="guess">I guessed · ask again</button>';
      $('guess').addEventListener('click', function (e) {
        e.stopPropagation();   // a lucky pick counts as a miss: it comes back in the next check and in your misses
        R.st.ok--;
        if (R.st.redo.indexOf(x.id) < 0) R.st.redo.push(x.id);
        MISSES[x.id] = (MISSES[x.id] || 0) + 1; saveMisses();
        save(); advance();
      });
    } else {
      btns[i].classList.add('wrong');
      if (R.st.redo.indexOf(x.id) < 0) R.st.redo.push(x.id);
      MISSES[x.id] = (MISSES[x.id] || 0) + 1; saveMisses();
      save(); updateStatus();
      $('fb').textContent = 'Comes back in the next check. Tap anywhere or press Enter.';
    }
  }

  /* ---- controls ---- */
  $('home-btn').addEventListener('click', function () { save(); renderHome(); });
  $('t-en').addEventListener('click', function () { SET.en = !SET.en; LS.set('set', SET); if (R) render(); });
  $('next').addEventListener('click', userNext);
  $('back').addEventListener('click', function () { if (R && R.st.pos > 0) { R.st.pos--; save(); render(); } });
  $('pause').addEventListener('click', togglePause);
  $('faster').addEventListener('click', function () { setSpeed(0.85); });
  $('slower').addEventListener('click', function () { setSpeed(1 / 0.85); });
  $('stage').addEventListener('click', function (e) {
    if (R && answered && !e.target.closest('.fl-opt')) cont();
  });
  document.addEventListener('keydown', function (e) {
    if (!R || e.metaKey || e.ctrlKey || e.altKey) return;
    var seg = curSeg(); if (!seg) return;
    var k = e.key;
    if (k === 'Escape') { save(); renderHome(); return; }
    if (seg.t === 'L') {
      if (k === 'ArrowRight' || k === 'Enter') { e.preventDefault(); userNext(); }
      else if (k === 'ArrowLeft') { if (R.st.pos > 0) { R.st.pos--; save(); render(); } }
      else if (k === ' ') { e.preventDefault(); togglePause(); }
      else if (k === 'f' || k === 'F') setSpeed(0.85);
      else if (k === 's' || k === 'S') setSpeed(1 / 0.85);
    } else {
      var idx = '1234'.indexOf(k); if (idx < 0) idx = 'abcd'.indexOf(k.toLowerCase());
      if (idx >= 0 && !answered) { e.preventDefault(); pick(idx); }
      else if (answered && (k === 'Enter' || k === ' ' || k === 'ArrowRight')) { e.preventDefault(); cont(); }
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && R && curSeg() && curSeg().t === 'L' && !timer.paused) togglePause();
  });

  renderHome();
})();
