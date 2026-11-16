/* Instrument layer for the house style in assets/styles.css.
   Load AFTER lesson.js:
     <script src="../assets/lesson.js" defer></script>
     <script src="../assets/instrument.js" defer></script>

   lesson.js makes a lesson answerable. This makes it sittable: tabs, flashcard
   decks, a progress bar, a scorecard, and the handoff sentence that carries a
   result back to the course agent.

   Three deliberate choices:

     1. Decks are authored in HTML, not as JavaScript arrays. An agent writes one
        <details> list and gets both the flashcards and the printable all-cards
        view from it.
     2. Marks persist. v5 lost "needs work" on reload; here it survives.
     3. Nothing is hardcoded. v5 named its decks and its #tab-cards panel in the
        engine; this reads whatever is on the page.

   It OBSERVES .quiz and .exam rather than rebuilding them, and shares no state
   with lesson.js, which has drifted apart across the three courses.

   Everything degrades. With JS off you get one scrollable lesson, every panel
   visible, and every flashcard as a readable question-and-answer list. That is
   also exactly what printing gives you.

   -------------------------------------------------------------- 1. TABS

   <div class="tabbar" data-tabs>
     <button class="tab" data-panel="review">Review</button>
     <button class="tab" data-panel="cards">Flashcards</button>
   </div>
   <div class="tabpanel" data-panel="review"> ... </div>
   <div class="tabpanel" data-panel="cards">  ... </div>

   ids, aria wiring and hidden state are added on load. The chosen tab is
   remembered per lesson. Left/right arrows move between tabs.

   -------------------------------------------------------------- 2. DECKS

   Author ONLY this. The card stage, the toolbar, the progress bar and the deck
   picker are all built for you:

   <section class="deck" data-deck="formulas"
            data-title="Formulas &amp; definitions"
            data-sub="write it down cold"
            data-note="The formula sheet gives you variances, not standard errors.">
     <div class="decklist">
       <details data-tag="The model">
         <summary>Write the population simple linear regression model.</summary>
         <div class="lans">
           <b class="big">y = b0 + b1x + e</b>
           <span class="note">The parameters never get a hat in the model line.</span>
         </div>
       </details>
     </div>
   </section>

   Keys: Space flips, right-arrow marks known, 1 marks needs work, left-arrow
   goes back. Add data-mk to the section to run the math mini-language (see mk)
   over card text.

   -------------------------------------------------------------- 3. SCORING

   <div class="prog" data-prog><div class="bar"><span></span></div><span class="lbl"></span></div>
   <div class="score" data-score hidden></div>
   <div class="handoff" data-handoff data-course="STAT-101" data-topic="the OLS derivation"></div>

   Questions are numbered in document order across BOTH .quiz and .exam .part.
*/

(function () {
  'use strict';

  var KEY = 'lesson:' + (location.pathname || 'x') + ':';
  var store = {
    get: function (k) { try { return localStorage.getItem(KEY + k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(KEY + k, v); } catch (e) {} }
  };
  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  /* ---- math mini-language, opt in with data-mk ------------------------- */
  /* $x$ italic variable · _a subscript · ^b superscript
     ~f{num}{den} fraction · ~r{x} radical                                   */
  function mk(s) {
    s = String(s);
    s = s.replace(/_\{([^{}]*)\}/g, '<sub>$1</sub>').replace(/\^\{([^{}]*)\}/g, '<sup>$1</sup>');
    s = s.replace(/_([A-Za-z0-9])/g, '<sub>$1</sub>').replace(/\^([A-Za-z0-9])/g, '<sup>$1</sup>');
    for (var g = 0; g < 6; g++) {
      var before = s;
      s = s.replace(/~f\{([^{}]*)\}\{([^{}]*)\}/g, '<span class="fr"><span class="nu">$1</span><span class="de">$2</span></span>');
      s = s.replace(/~r\{([^{}]*)\}/g, '<span class="rad">&radic;<i>$1</i></span>');
      if (s === before) break;
    }
    s = s.replace(/\$([^$]*)\$/g, '<span class="m">$1</span>');
    s = s.replace(/Σ/g, '<span class="sum">Σ</span>');
    return s;
  }

  function shuffle(a) {
    var r = a.slice();
    for (var i = r.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = r[i]; r[i] = r[j]; r[j] = t;
    }
    return r;
  }

  /* ====================================================================== */
  /* 1. TABS                                                                */
  /* ====================================================================== */

  var TABS = null;

  function buildTabs(bar) {
    var tabs = [].slice.call(bar.querySelectorAll('button'));
    if (!tabs.length) return;
    var panels = tabs.map(function (t) {
      return document.querySelector('.tabpanel[data-panel="' + t.getAttribute('data-panel') + '"]');
    });
    if (panels.some(function (p) { return !p; })) return;   /* incomplete markup: leave it scrolling */

    bar.setAttribute('role', 'tablist');
    if (!bar.getAttribute('aria-label')) bar.setAttribute('aria-label', 'Lesson sections');

    tabs.forEach(function (t, i) {
      var name = t.getAttribute('data-panel');
      var pid = 'panel-' + slug(name), tid = 'tab-' + slug(name);
      t.id = tid; t.type = 'button';
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-controls', pid);
      panels[i].id = pid;
      panels[i].setAttribute('role', 'tabpanel');
      panels[i].setAttribute('aria-labelledby', tid);
      panels[i].setAttribute('tabindex', '0');
      if (!panels[i].getAttribute('data-print-title')) {
        panels[i].setAttribute('data-print-title', t.textContent.replace(/\s+/g, ' ').trim());
      }
    });

    function select(i, focus) {
      tabs.forEach(function (t, j) {
        var on = i === j;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.setAttribute('tabindex', on ? '0' : '-1');
        panels[j].hidden = !on;
      });
      store.set('tab', tabs[i].getAttribute('data-panel'));
      if (focus) tabs[i].focus();
      redrawVisibleDeck();
    }

    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(i, false); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1
              : e.key === 'Home' ? -999 : e.key === 'End' ? 999 : 0;
        if (!d) return;
        e.preventDefault();
        var n = d === -999 ? 0 : d === 999 ? tabs.length - 1 : (i + d + tabs.length) % tabs.length;
        select(n, true);
      });
    });

    var saved = store.get('tab'), start = 0;
    tabs.forEach(function (t, i) { if (t.getAttribute('data-panel') === saved) start = i; });
    select(start, false);
    TABS = { tabs: tabs, panels: panels };

    /* A link into a hidden panel must open that panel, or the contents list lies. */
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      var target = document.getElementById(a.getAttribute('href').slice(1));
      if (!target) return;
      panels.forEach(function (p, i) { if (p === target || p.contains(target)) select(i, false); });
    });
  }

  /* ====================================================================== */
  /* 2. FLASHCARD DECKS                                                     */
  /* ====================================================================== */

  var DECKS = {};   /* name -> {sec, cards, st} */

  function readCards(sec) {
    var list = sec.querySelector('.decklist');
    if (!list) return [];
    var useMk = sec.hasAttribute('data-mk');
    return [].slice.call(list.querySelectorAll(':scope > details')).map(function (d, i) {
      var sum = d.querySelector('summary'), ans = d.querySelector('.lans');
      var q = sum ? sum.innerHTML : '', a = ans ? ans.innerHTML : '';
      /* strip a generated number chip if the page is re-initialised */
      q = q.replace(/<span class="cnum">[\s\S]*?<\/span>/, '');
      return {
        tag: d.getAttribute('data-tag') || 'Card ' + (i + 1),
        q: useMk ? mk(q) : q,
        a: useMk ? mk(a) : a
      };
    });
  }

  function buildChrome(sec, name, cards) {
    /* Author writes the deck and its list; everything else is built here. */
    var head = el('div', 'deckhead');
    if (sec.getAttribute('data-title')) head.appendChild(el('h3', null, sec.getAttribute('data-title')));
    if (sec.getAttribute('data-note')) head.appendChild(el('p', null, sec.getAttribute('data-note')));

    var bar = el('div', 'deckbar');
    bar.appendChild(el('span', 'counter', '1 / ' + cards.length));
    bar.appendChild(el('span', 'pilelabel', ''));
    [['shuffle', 'Shuffle'], ['flagged', 'Review flagged'], ['list', 'All cards'], ['restart', 'Restart']]
      .forEach(function (p) {
        var b = el('button', 'dbtn', p[1]);
        b.type = 'button';
        b.setAttribute('data-act', p[0]);
        bar.appendChild(b);
      });

    var stage = el('div', 'cardstage');

    var foot = el('div', 'deckfoot');
    [['prev', 'dbtn', '← Back'], ['flip', 'dbtn flip', 'Flip'],
     ['hard', 'dbtn hard', 'Needs work'], ['easy', 'dbtn easy', 'Got it →']]
      .forEach(function (p) {
        var b = el('button', p[1], p[2]);
        b.type = 'button';
        b.setAttribute('data-act', p[0]);
        foot.appendChild(b);
      });

    var prog = el('div', 'deckprog', '<i class="got"></i><i class="hard"></i>');
    var note = el('div', 'decknote', '');
    var kbd = el('p', 'kbdhint',
      '<kbd>Space</kbd> flip · <kbd>→</kbd> got it · <kbd>←</kbd> back · <kbd>1</kbd> needs work');

    var list = sec.querySelector('.decklist');
    sec.insertBefore(head, list);
    sec.insertBefore(bar, list);
    sec.insertBefore(stage, list);
    sec.insertBefore(foot, list);
    sec.insertBefore(prog, list);
    sec.insertBefore(note, list);
    sec.appendChild(kbd);

    /* number the authored list so "All cards" matches the deck order */
    [].slice.call(list.querySelectorAll(':scope > details > summary')).forEach(function (s, i) {
      if (!s.querySelector('.cnum')) s.insertBefore(el('span', 'cnum', String(i + 1)), s.firstChild);
    });
  }

  function activeList(d) {
    return d.st.filter ? d.st.order.filter(function (i) { return d.st.marks[i] === 'hard'; }) : d.st.order;
  }

  function saveMarks(name, d) {
    var out = [];
    Object.keys(d.st.marks).forEach(function (k) { out.push(k + ':' + d.st.marks[k]); });
    store.set('deck:' + name, out.join(','));
  }
  function loadMarks(name) {
    var raw = store.get('deck:' + name), m = {};
    if (!raw) return m;
    raw.split(',').forEach(function (p) {
      var b = p.split(':');
      if (b.length === 2 && (b[1] === 'easy' || b[1] === 'hard')) m[b[0]] = b[1];
    });
    return m;
  }

  function draw(name) {
    var d = DECKS[name];
    if (!d) return;
    var sec = d.sec, st = d.st, cards = d.cards, total = cards.length;
    var list = activeList(d);
    var stage = sec.querySelector('.cardstage');
    var got = 0, hard = 0;
    Object.keys(st.marks).forEach(function (k) { st.marks[k] === 'easy' ? got++ : hard++; });

    sec.querySelector('.deckprog .got').style.width = (100 * got / total) + '%';
    sec.querySelector('.deckprog .hard').style.width = (100 * hard / total) + '%';
    sec.querySelector('[data-act="flagged"]').setAttribute('aria-pressed', String(st.filter));
    sec.querySelector('[data-act="list"]').setAttribute('aria-pressed', String(st.list));

    var listBox = sec.querySelector('.decklist');
    listBox.hidden = !st.list;
    stage.hidden = st.list;
    sec.querySelector('.deckfoot').hidden = st.list;
    sec.querySelector('.deckprog').hidden = st.list;
    if (st.list) { sec.querySelector('.counter').textContent = total + ' cards'; return; }

    sec.querySelector('.pilelabel').textContent = st.filter
      ? 'Showing flagged cards only'
      : (hard ? hard + ' flagged · ' + got + ' known' : got + ' of ' + total + ' marked known');

    if (!list.length) {
      sec.querySelector('.counter').textContent = '0 / 0';
      stage.style.height = 'auto';
      stage.innerHTML = '';
      var done = el('div', 'deckdone');
      done.appendChild(el('h4', null, st.filter ? 'No cards flagged' : 'Deck complete'));
      done.appendChild(el('p', null, st.filter
        ? 'Nothing is marked <b>Needs work</b> in this deck. Switch the filter off to see all ' + total + ' cards.'
        : 'You have been through all ' + total + ' cards.'));
      var b = el('button', 'dbtn', st.filter ? 'Show all cards' : 'Start over');
      b.type = 'button';
      b.setAttribute('data-act', st.filter ? 'flagged' : 'restart');
      done.appendChild(b);
      stage.appendChild(done);
      sec.querySelector('.decknote').textContent = '';
      return;
    }

    if (st.pos >= list.length) st.pos = list.length - 1;
    if (st.pos < 0) st.pos = 0;
    var idx = list[st.pos], card = cards[idx], mark = st.marks[idx];
    sec.querySelector('.counter').textContent = (st.pos + 1) + ' / ' + list.length;
    sec.querySelector('.decknote').innerHTML = mark === 'easy' ? 'Marked <b>known</b>.'
      : mark === 'hard' ? 'Marked <b>needs work</b>. It comes back under “Review flagged”.'
      : 'Not yet marked.';

    stage.style.height = 'auto';
    stage.innerHTML =
      '<div class="fcard' + (st.flipped ? ' flipped' : '') + (mark === 'hard' ? ' isflag' : '') +
        '" tabindex="0" role="button" aria-label="Flashcard. Activate to flip.">' +
        '<div class="face front"><span class="tag">' + card.tag + '</span><span class="flag">Needs work</span>' +
          '<div class="fq">' + card.q + '</div>' +
          '<span class="hint">Click the card, or press Space, to flip</span></div>' +
        '<div class="face back"><span class="tag">Answer</span><span class="flag">Needs work</span>' +
          '<div class="fa">' + card.a + '</div></div>' +
      '</div>';

    /* Both faces are absolutely positioned, so the stage needs an explicit height. */
    var faces = stage.querySelectorAll('.face');
    var h = Math.max(300, faces[0].offsetHeight, faces[1].offsetHeight);
    stage.style.height = h + 'px';
    stage.querySelector('.fcard').style.height = h + 'px';
  }

  function act(name, a) {
    var d = DECKS[name];
    if (!d) return;
    var st = d.st;
    var len = function () { return Math.max(activeList(d).length, 1); };
    if (a === 'flip') st.flipped = !st.flipped;
    else if (a === 'prev') { st.flipped = false; st.pos = (st.pos - 1 + len()) % len(); }
    else if (a === 'next') { st.flipped = false; st.pos = (st.pos + 1) % len(); }
    else if (a === 'easy' || a === 'hard') {
      var cur = activeList(d);
      if (cur.length) st.marks[cur[st.pos]] = a;
      st.flipped = false;
      var after = activeList(d);
      if (after.length) st.pos = (st.pos + (st.filter && a === 'easy' ? 0 : 1)) % after.length;
      saveMarks(name, d);
    }
    else if (a === 'shuffle') { st.order = shuffle(st.order); st.pos = 0; st.flipped = false; }
    else if (a === 'restart') {
      st.order = d.cards.map(function (_, i) { return i; });
      st.pos = 0; st.flipped = false; st.marks = {}; st.filter = false; st.list = false;
      saveMarks(name, d);
    }
    else if (a === 'flagged') { st.filter = !st.filter; st.pos = 0; st.flipped = false; }
    else if (a === 'list') { st.list = !st.list; st.flipped = false; }
    draw(name);
  }

  function visibleDeck() {
    var names = Object.keys(DECKS);
    for (var i = 0; i < names.length; i++) {
      var sec = DECKS[names[i]].sec;
      if (!sec.hidden && sec.offsetParent !== null) return names[i];
    }
    return null;
  }
  function redrawVisibleDeck() { var n = visibleDeck(); if (n) draw(n); }

  function buildDeckPicker(names) {
    if (names.length < 2) return;
    var first = DECKS[names[0]].sec;
    var picker = document.querySelector('.subtabs[data-decks]');
    var made = false;
    if (!picker) { picker = el('div', 'subtabs'); picker.setAttribute('data-decks', ''); made = true; }
    if (made || !picker.children.length) {
      names.forEach(function (n) {
        var sec = DECKS[n].sec;
        var b = el('button', null,
          (sec.getAttribute('data-title') || n) +
          (sec.getAttribute('data-sub') ? '<span>' + sec.getAttribute('data-sub') + '</span>' : ''));
        b.type = 'button';
        b.setAttribute('data-deck', n);
        picker.appendChild(b);
      });
    }
    if (made) first.parentNode.insertBefore(picker, first);

    function show(n) {
      names.forEach(function (m) { DECKS[m].sec.hidden = (m !== n); });
      [].slice.call(picker.querySelectorAll('button')).forEach(function (b) {
        b.setAttribute('aria-selected', String(b.getAttribute('data-deck') === n));
      });
      store.set('deck', n);
      draw(n);
    }
    picker.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-deck]');
      if (b) show(b.getAttribute('data-deck'));
    });
    var saved = store.get('deck');
    show(names.indexOf(saved) > -1 ? saved : names[0]);
  }

  function initDecks() {
    var secs = [].slice.call(document.querySelectorAll('.deck'));
    if (!secs.length) return;
    var names = [];
    secs.forEach(function (sec, i) {
      var name = sec.getAttribute('data-deck') || ('deck' + (i + 1));
      sec.setAttribute('data-deck', name);
      var cards = readCards(sec);
      if (!cards.length) return;
      DECKS[name] = {
        sec: sec, cards: cards,
        st: { order: cards.map(function (_, k) { return k; }), pos: 0, flipped: false, marks: loadMarks(name), filter: false, list: false }
      };
      names.push(name);
      buildChrome(sec, name, cards);
    });
    if (!names.length) return;

    document.addEventListener('click', function (e) {
      var sec = e.target.closest('.deck');
      if (!sec) return;
      var b = e.target.closest('[data-act]');
      if (b) { act(sec.getAttribute('data-deck'), b.getAttribute('data-act')); return; }
      if (e.target.closest('.fcard')) act(sec.getAttribute('data-deck'), 'flip');
    });

    document.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var n = visibleDeck();
      if (!n || DECKS[n].st.list) return;
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); act(n, 'flip'); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); act(n, 'easy'); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); act(n, 'prev'); }
      else if (e.key === '1') { e.preventDefault(); act(n, 'hard'); }
    });

    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(redrawVisibleDeck, 120);
    });

    if (names.length > 1) buildDeckPicker(names);
    else draw(names[0]);
  }

  /* ====================================================================== */
  /* 3. SCORING                                                             */
  /* ====================================================================== */

  var Qs = [];

  function collect() {
    [].slice.call(document.querySelectorAll('.quiz, .exam .part')).forEach(function (e) {
      var kind = e.classList.contains('quiz') ? 'quiz' : 'exam';
      if (kind === 'quiz' && !e.querySelector('.opt')) return;
      if (kind === 'exam' && !e.querySelector('button.check')) return;
      Qs.push({ n: Qs.length + 1, el: e, kind: kind, state: 'open' });
      e.setAttribute('data-qn', Qs.length);
    });
  }

  function resolve(q) {
    if (q.state !== 'open') return false;
    if (q.kind === 'quiz') {
      if (q.el.querySelector('.opt.wrong')) q.state = 'wrong';
      else if (q.el.querySelector('.opt.correct')) q.state = 'right';
    } else {
      var v = q.el.querySelector('.verdict');
      if (!v) return false;
      if (v.classList.contains('no')) q.state = 'wrong';
      else if (v.classList.contains('ok')) q.state = 'right';
    }
    return q.state !== 'open';
  }

  function tally() {
    var answered = 0, right = 0, missed = [];
    Qs.forEach(function (q) {
      if (q.state === 'open') return;
      answered++;
      if (q.state === 'right') right++; else missed.push(q.n);
    });
    return { answered: answered, right: right, missed: missed, total: Qs.length };
  }

  function paintProg(t) {
    var box = document.querySelector('[data-prog]');
    if (!box) return;
    var fill = box.querySelector('.bar > span'), lbl = box.querySelector('.lbl');
    if (fill) fill.style.width = (t.total ? (t.answered / t.total) * 100 : 0).toFixed(1) + '%';
    if (lbl) {
      lbl.textContent = t.answered === 0
        ? t.total + ' questions. Answer from memory; a wrong answer you committed to is worth more than a right one you looked up.'
        : t.answered + ' of ' + t.total + ' answered, ' + t.right + ' right' + (t.answered === t.total ? '.' : ' so far.');
    }
  }

  function tier(pct) {
    if (pct >= 0.8) return ['t-strong', 'Strong.', 'Review the ones you missed and move on.'];
    if (pct >= 0.5) return ['t-mixed', 'Mixed.', 'The gaps are specific, not general. Work the missed ones before the exam.'];
    return ['t-weak', 'Not yet.', 'Worth a second pass rather than a reread. Hand the result back and get it rebuilt around the gaps.'];
  }

  function paintScore(t) {
    var box = document.querySelector('[data-score]');
    if (!box || !t.total) return;
    if (t.answered < t.total) { box.hidden = true; return; }
    var tr = tier(t.right / t.total);
    box.className = 'score ' + tr[0];
    box.hidden = false;
    box.innerHTML =
      '<div class="n">' + t.right + ' / ' + t.total + ' <small>correct</small></div>' +
      '<p class="tier">' + tr[1] + '</p><p>' + tr[2] + '</p>' +
      (t.missed.length ? '<p class="missed">Missed: question ' + t.missed.join(', ') + '.</p>'
                       : '<p class="missed">Nothing missed.</p>');
    store.set('score', t.right + '/' + t.total);
    store.set('missed', t.missed.join(','));
  }

  function copyText(text, btn) {
    function ok() {
      var was = btn.textContent;
      btn.textContent = 'Copied';
      btn.classList.add('done');
      setTimeout(function () { btn.textContent = was; btn.classList.remove('done'); }, 1600);
    }
    function legacy() {
      var ta = el('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:absolute;left:-9999px;top:0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); ok(); } catch (e) { btn.textContent = 'Select it and copy'; }
      document.body.removeChild(ta);
    }
    /* file:// is not a secure context everywhere, so always keep the fallback. */
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, legacy);
    } else legacy();
  }

  function paintHandoff(t) {
    var box = document.querySelector('[data-handoff]');
    if (!box || !t.total) return;
    if (t.answered < t.total) { box.hidden = true; return; }
    var course = box.getAttribute('data-course') || 'this course';
    var topic = box.getAttribute('data-topic') || document.title;
    /* The hand-back sentence gives a score out of 10; the scorecard shows the true count. */
    var outOf10 = Math.round((t.right / t.total) * 10);
    var sentence = 'Revise my lesson for ' + course + ' on "' + topic + '". ' +
      'I scored ' + outOf10 + '/10. I got question' + (t.missed.length === 1 ? ' ' : 's ') +
      (t.missed.length ? t.missed.join(', ') : 'none') + ' wrong and I did not understand ____.';

    box.hidden = false;
    box.innerHTML =
      '<span class="lbl">Paste this back to your teacher</span>' +
      '<p class="sentence"></p><button class="copy" type="button">Copy</button>' +
      '<p class="note">Fill in the blank before you send it. What you could not follow is more useful than the score.</p>';
    box.querySelector('.sentence').textContent = sentence;
    box.querySelector('.copy').addEventListener('click', function () { copyText(sentence, this); });
  }

  function repaint() { var t = tally(); paintProg(t); paintScore(t); paintHandoff(t); }

  function watchAnswers() {
    if (!Qs.length) return;
    function sweep() {
      setTimeout(function () {
        var changed = false;
        Qs.forEach(function (q) { if (resolve(q)) changed = true; });
        if (changed) repaint();
      }, 0);
    }
    /* Delegated and deferred a tick, so lesson.js has written its classes first.
       We read the result off the DOM instead of calling into it. */
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.quiz .opt, .exam button.check')) sweep();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.closest && e.target.closest('.exam input[type=text]')) sweep();
    });
  }

  /* ====================================================================== */
  /* 4. DERIVATION WALKER (added 14 Oct 2026)                               */
  /* ====================================================================== */
  /* <div class="walk"><ol class="steps"><li>line<span class="why">reason</span></li>…</ol>
     <p class="done-note">optional closing remark</p></div>
     Starts with no lines shown so the reader writes the next line first.
     data-start="all" starts fully open. Height is never animated; a new line
     fades in, and the page does not jump because nothing above it changes.  */

  function buildWalk(w) {
    var list = w.querySelector('ol.steps');
    if (!list) return;
    var items = [].slice.call(list.children).filter(function (li) { return li.tagName === 'LI'; });
    if (!items.length) return;
    var n = items.length;
    var shown = w.getAttribute('data-start') === 'all' ? n : 0;

    var hint = el('p', 'walkhint', 'Write the next line on paper first, then press <b>Next step</b> to check it.');
    var bar = el('div', 'walkbar');
    var next = el('button', 'btn solid', 'Next step');
    var all = el('button', 'btn', 'Show all');
    var reset = el('button', 'btn', 'Reset');
    var count = el('span', 'count');
    [next, all, reset].forEach(function (b) { b.type = 'button'; bar.appendChild(b); });
    bar.appendChild(count);
    w.insertBefore(bar, list);
    w.insertBefore(hint, bar);

    function paint(fresh) {
      items.forEach(function (li, i) {
        li.classList.toggle('pending', i >= shown);
        li.classList.toggle('now', i === shown - 1 && shown < n);
        li.classList.remove('enter');
        if (fresh && fresh.indexOf(i) > -1) {
          void li.offsetWidth;            /* restart the keyframe on re-show */
          li.classList.add('enter');
        }
      });
      count.textContent = shown === 0 ? n + ' steps' : 'Step ' + shown + ' of ' + n;
      next.disabled = shown >= n;
      all.disabled = shown >= n;
      reset.disabled = shown === 0;
      w.classList.toggle('finished', shown >= n);
    }

    next.addEventListener('click', function () {
      if (shown >= n) return;
      shown += 1;
      paint([shown - 1]);
    });
    all.addEventListener('click', function () {
      var fresh = [];
      for (var i = shown; i < n; i++) fresh.push(i);
      shown = n;
      paint(fresh);
    });
    reset.addEventListener('click', function () { shown = 0; paint(null); });
    paint(null);
  }

  /* Print shows every step regardless of where the reader stopped. */
  window.addEventListener('beforeprint', function () {
    [].slice.call(document.querySelectorAll('.walk .steps > li.pending')).forEach(function (li) {
      li.classList.add('print-was-pending'); li.classList.remove('pending');
    });
  });
  window.addEventListener('afterprint', function () {
    [].slice.call(document.querySelectorAll('.walk .steps > li.print-was-pending')).forEach(function (li) {
      li.classList.remove('print-was-pending'); li.classList.add('pending');
    });
  });


  /* -------------------------------------------------------------- 7. SAY IT, THEN MARK IT

     Reading a template is not the same as producing one: a page that taught two
     model sentences word for word still saw both come out wrong on the paper. This makes the reader write the answer first, then marks it
     against the instructor's rubric, one row per thing that earns a mark.

       <div class="sayit" data-id="unique-id" data-topic="Bias and variance">
         <p class="q">The question, spec only. No hints.</p>
         <ul class="rubric">
           <li data-pts="1" data-kw="variance">What earns the mark, in plain words.</li>
         </ul>
         <div class="model">The full-marks answer, as it would be written on paper.</div>
       </div>

     data-kw is a regex (case-insensitive) used only to SUGGEST a tick when the
     answer appears to contain that idea. The reader decides; the suggestion is
     marked as such. An empty answer is refused: a blank scores 0 on paper too.
     Answers and ticks persist in localStorage. [data-sayit-tally] shows the total
     and lists every topic not yet at full marks; [data-sayit-report] gives a
     copyable line for the course agent. */

  var SAY = [];
  function sayKey(id) { return 'sayit:' + location.pathname + ':' + id; }
  function sayLoad(id) { try { return JSON.parse(localStorage.getItem(sayKey(id)) || 'null'); } catch (e) { return null; } }
  function saySave(id, v) { try { localStorage.setItem(sayKey(id), JSON.stringify(v)); } catch (e) {} }

  function buildSayit(box, n) {
    var id = box.getAttribute('data-id') || ('s' + n);
    var rub = box.querySelector('.rubric');
    var model = box.querySelector('.model');
    if (!rub) return;
    var rows = [].slice.call(rub.querySelectorAll(':scope > li'));
    var max = rows.reduce(function (a, li) { return a + parseFloat(li.getAttribute('data-pts') || '1'); }, 0);

    var ta = document.createElement('textarea');
    ta.rows = 3; ta.placeholder = 'Write it the way you would on the paper. Full sentences.';
    ta.setAttribute('aria-label', 'Your answer');
    var bar = el('div', 'sayit-bar');
    var go = el('button', 'check', 'Mark my answer');
    var again = el('button', 'again', 'Try again');
    go.type = again.type = 'button'; again.hidden = true;
    var out = el('span', 'sayit-score');
    bar.appendChild(go); bar.appendChild(again); bar.appendChild(out);
    rub.parentNode.insertBefore(ta, rub);
    rub.parentNode.insertBefore(bar, rub);
    var head = el('p', 'boxlabel', 'His marks. Tick what your answer actually contains.');
    rub.parentNode.insertBefore(head, rub);
    var hint = el('p', 'sayit-note');
    rub.parentNode.insertBefore(hint, rub.nextSibling);

    var boxes = rows.map(function (li) {
      var cb = document.createElement('input'); cb.type = 'checkbox';
      var pts = el('span', 'pts', '+' + (li.getAttribute('data-pts') || '1'));
      li.insertBefore(cb, li.firstChild); li.appendChild(pts);
      cb.addEventListener('change', function () { save(); paint(); });
      return cb;
    });

    var st = { box: box, id: id, max: max, got: 0, marked: false,
               topic: box.getAttribute('data-topic') || id };
    SAY.push(st);

    function show(on) {
      head.hidden = rub.hidden = hint.hidden = !on;
      if (model) model.hidden = !on;
      again.hidden = !on; box.classList.toggle('marked', on);
    }
    function score() {
      return rows.reduce(function (a, li, i) {
        return a + (boxes[i].checked ? parseFloat(li.getAttribute('data-pts') || '1') : 0);
      }, 0);
    }
    function paint() {
      st.got = st.marked ? score() : 0;
      out.textContent = st.marked ? (st.got + ' / ' + max) : '';
      out.className = 'sayit-score ' + (!st.marked ? '' : st.got >= max ? 'ok' : st.got >= max / 2 ? 'mid' : 'no');
      paintSay();
    }
    function save() {
      saySave(id, { t: ta.value, m: st.marked, c: boxes.map(function (b) { return b.checked; }) });
    }
    function mark(auto) {
      if (!ta.value.trim()) { out.textContent = 'Write something first. A blank part scores 0 on paper.'; out.className = 'sayit-score no'; return; }
      st.marked = true;
      if (auto) {
        var said = ta.value.toLowerCase().replace(/²/g, '2').replace(/³/g, '3').replace(/\s+/g, ' '), any = false;
        rows.forEach(function (li, i) {
          var kw = li.getAttribute('data-kw'); var hit = false;
          if (kw) { try { hit = new RegExp(kw, 'is').test(said); } catch (e) {} }
          boxes[i].checked = hit; li.classList.toggle('sugg', hit); if (hit) any = true;
        });
        hint.textContent = any
          ? 'Dashed rows are ticked because your answer seems to contain that idea. Untick any you did not really say; tick any it missed.'
          : 'Nothing was auto-ticked. Compare your answer with each row and tick only what you actually wrote.';
      }
      show(true); save(); paint();
    }
    go.addEventListener('click', function () { mark(true); });
    again.addEventListener('click', function () {
      st.marked = false; boxes.forEach(function (b) { b.checked = false; });
      rows.forEach(function (li) { li.classList.remove('sugg'); });
      show(false); save(); paint(); ta.focus();
    });
    ta.addEventListener('input', save);

    var prev = sayLoad(id);
    if (prev) {
      ta.value = prev.t || '';
      if (prev.m) { st.marked = true; (prev.c || []).forEach(function (c, i) { if (boxes[i]) boxes[i].checked = !!c; }); show(true); hint.textContent = 'Restored from your last visit.'; }
      else show(false);
    } else show(false);
    paint();
  }

  function paintSay() {
    var tal = document.querySelector('[data-sayit-tally]');
    var rep = document.querySelector('[data-sayit-report]');
    if (!tal && !rep) return;
    var got = 0, max = 0, done = 0, weak = {};
    SAY.forEach(function (s) {
      max += s.max;
      if (s.marked) { done++; got += s.got; if (s.got < s.max) weak[s.topic] = (weak[s.topic] || 0) + (s.max - s.got); }
    });
    var w = Object.keys(weak).sort(function (a, b) { return weak[b] - weak[a]; });
    if (tal) {
      tal.innerHTML = done
        ? '<b>' + got + ' / ' + SAY.filter(function (s) { return s.marked; }).reduce(function (a, s) { return a + s.max; }, 0) +
          '</b> marks on the ' + done + ' of ' + SAY.length + ' written answers you have marked.' +
          (w.length ? ' Marks still lost in: <b>' + w.join('</b>, <b>') + '</b>.' : ' Nothing lost yet.')
        : SAY.length + ' written answers on this page, ' + max + ' marks. None marked yet.';
    }
    if (rep) {
      var line = done
        ? 'Quiz-prep written answers: ' + got + ' marks on ' + done + '/' + SAY.length + ' marked. Lost marks in: ' + (w.join('; ') || 'none') + '.'
        : '';
      rep.innerHTML = '';
      if (line) {
        rep.appendChild(el('p', null, line));
        var b = el('button', 'copy', 'Copy for @Tutor'); b.type = 'button';
        b.addEventListener('click', function () { copyText(line, b); });
        rep.appendChild(b);
      }
    }
  }

  /* A countdown for a timed mock. <div class="timer" data-min="18"></div> */
  function buildTimer(t) {
    var mins = parseFloat(t.getAttribute('data-min') || '18'), left = mins * 60, h = null;
    var face = el('span', 'face'), b = el('button', 'check', 'Start ' + mins + ' min');
    b.type = 'button'; t.appendChild(face); t.appendChild(b);
    function fmt() { var m = Math.floor(left / 60), s = Math.floor(left % 60); face.textContent = m + ':' + (s < 10 ? '0' : '') + s; }
    fmt();
    b.addEventListener('click', function () {
      if (h) { clearInterval(h); h = null; b.textContent = 'Resume'; return; }
      b.textContent = 'Pause';
      h = setInterval(function () {
        left -= 1; fmt();
        if (left <= 0) { clearInterval(h); h = null; face.textContent = 'Pens down'; t.classList.add('over'); b.hidden = true; }
      }, 1000);
    });
  }

  /* ---- boot ------------------------------------------------------------ */

  document.addEventListener('DOMContentLoaded', function () {
    [].slice.call(document.querySelectorAll('[data-tabs], .tabbar')).forEach(buildTabs);
    [].slice.call(document.querySelectorAll('.walk')).forEach(buildWalk);
    [].slice.call(document.querySelectorAll('.sayit')).forEach(buildSayit);
    [].slice.call(document.querySelectorAll('.timer')).forEach(buildTimer);
    initDecks();
    collect();
    watchAnswers();
    repaint();
    redrawVisibleDeck();
  });
})();
