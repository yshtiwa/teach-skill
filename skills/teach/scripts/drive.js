/* Injected by check_lesson.py into a temporary copy of the page: click everything and report what happened.
   The learner's file is never touched. */
(function () {
  var out = { errors: [], blank: [], deadTabs: [], wrong: [], dead: [], tabs: 0, checked: 0 };
  var calls = 0, seen = 0;
  window.addEventListener('error', function (e) { out.errors.push(String(e.message || e)); });
  ['print', 'scrollTo', 'alert', 'confirm', 'open'].forEach(function (k) { window[k] = function () { calls++; return true; }; });
  document.execCommand = function () { calls++; return true; };
  try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: function () { calls++; return Promise.resolve(); } } }); } catch (e) {}
  Element.prototype.scrollIntoView = function () { calls++; };
  var $ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var shown = function (e) { return getComputedStyle(e).display !== 'none' && !e.hidden; };
  var label = function (e) { return (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60); };
  var fire = function (e, t) { e.dispatchEvent(new Event(t, { bubbles: true })); };

  async function run() {
    await wait(300);
    new MutationObserver(function (m) { seen += m.length; }).observe(document.documentElement,
      { subtree: true, childList: true, attributes: true, characterData: true });

    var panels = $('.tabpanel, section.tab');
    var tabs = $('button[data-panel], button[data-t]');
    out.tabs = tabs.length;
    for (var i = 0; i < tabs.length; i++) {
      var id = tabs[i].getAttribute('data-panel') || tabs[i].getAttribute('data-t');
      tabs[i].click(); await wait(20);
      var mine = panels.filter(function (p) { return (p.getAttribute('data-panel') || p.id) === id; })[0];
      var open = panels.filter(shown);
      if (!mine || !shown(mine) || (panels.length > 1 && open.length !== 1)) { out.deadTabs.push(label(tabs[i])); continue; }
      var has = mine.innerText.replace(/\s+/g, ' ').trim().length;
      if (has < 80 && !mine.querySelector('svg,canvas,input,textarea')) out.blank.push(label(tabs[i]));
    }

    /* Type the page's own right answers. If the page marks them wrong, it would mark the learner wrong. */
    var used = [];
    $('.drill').forEach(function (d) {
      var b = d.querySelector('button.chk'), n = 0;
      if (!b) return;
      used.push(b);
      var ins = $('.a', d), cbs = $('.pick input', d);
      if (!ins.length && !cbs.length) return;
      ins.forEach(function (e) { e.value = (e.tagName !== 'SELECT' && e.dataset.t) ? e.dataset.t.split('|')[0] : e.dataset.a; fire(e, 'input'); fire(e, 'change'); });
      cbs.forEach(function (c) { c.checked = c.dataset.c === '1'; fire(c, 'change'); });
      b.click(); out.checked++;
      ins.forEach(function (e) { if (!e.classList.contains('ok')) n++; });
      cbs.forEach(function (c) { if (!c.parentNode.classList.contains('ok')) n++; });
      var h = d.querySelector('h4,h3');
      if (n) out.wrong.push((h ? label(h) : label(d)) + ': ' + n + ' right answer(s) not accepted');
    });
    $('.exam .part').forEach(function (p) {
      var f = p.querySelector('input'), b = p.querySelector('button.check'), v = p.querySelector('.verdict');
      if (!f || !b || !v) return;
      used.push(b);
      f.value = (p.getAttribute('data-answer') || '').split('|')[0]; fire(f, 'input');
      b.click(); out.checked++;
      if (p.hasAttribute('data-answer') && !v.classList.contains('ok')) out.wrong.push(label(p) + ': the right answer is not accepted');
    });
    $('.quiz').forEach(function (q) {
      var o = q.querySelector('.opt[data-correct]');
      if (!o) return;
      $('.opt', q).forEach(function (x) { used.push(x); });
      o.click(); out.checked++;
      if (!/\b(correct|ok|right)\b/.test(o.className)) out.wrong.push(label(q) + ': choosing the right option does nothing');
    });
    $('.wf').forEach(function (w) {
      var t = w.querySelector('textarea'), b = w.querySelector('button'), s = w.querySelector('.sol');
      if (!t || !b || !s) return;
      used.push(b);
      t.value = 'A full sentence typed as an answer to this question.'; fire(t, 'input');
      b.click(); out.checked++;
      if (!shown(s)) out.dead.push('write-first box: "' + label(b) + '" does not reveal the answer');
    });
    $('.sayit').forEach(function (s) {
      var t = s.querySelector('textarea'), b = s.querySelector('button.check'), r = s.querySelector('.rubric');
      if (!t || !b) { out.dead.push('write-then-mark box has no working answer field: ' + label(s)); return; }
      used.push(b);
      t.value = 'A full sentence typed as an answer to this question.'; fire(t, 'input');
      b.click(); out.checked++;
      if (r && !shown(r)) out.dead.push('write-then-mark box does not reveal its marks: ' + label(s));
    });

    /* Every other button must change something. Two passes: "Previous" does nothing until "Next" was pressed. */
    var rest = $('button').filter(function (b) { return tabs.indexOf(b) < 0 && used.indexOf(b) < 0; });
    for (var pass = 0; pass < 2 && rest.length; pass++) {
      var silent = [];
      for (var j = 0; j < rest.length; j++) {
        if (rest[j].disabled) continue;
        await wait(0); seen = 0; calls = 0;
        rest[j].click(); await wait(30);
        if (!seen && !calls) silent.push(rest[j]);
      }
      rest = silent;
    }
    rest.forEach(function (b) { out.dead.push('button "' + label(b) + '" does nothing'); });
  }
  function done() {
    var p = document.createElement('pre'); p.id = 'drive-report';
    p.textContent = JSON.stringify(out); document.body.appendChild(p);
  }
  function go() { run().catch(function (e) { out.errors.push('driver: ' + e); }).then(done); }
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
})();
