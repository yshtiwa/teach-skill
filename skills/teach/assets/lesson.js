/* Behaviour layer for the house style in assets/styles.css.
   Load with:  <script src="../assets/lesson.js" defer></script>

   The stylesheet documents .quiz and .exam but ships no script; this supplies
   it, once, for every lesson. Both widgets are authored as plain semantic HTML
   and upgraded on load, so a lesson still reads and prints with JS switched off.

   -------------------------------------------------------------- 1. QUIZ
   <div class="quiz" data-quiz>
     <p class="q">Stem.</p>
     <button class="opt" data-correct data-fb="Why this is right.">Option</button>
     <button class="opt" data-fb="The specific mistake this option is.">Option</button>
     <p class="fb"></p>
   </div>

   Options are shuffled on every load, so re-reading a lesson later is genuine
   retrieval rather than recall of "it was the third one". On answering, EVERY
   option's note is revealed, not just the chosen one: each distractor is a
   specific mistake with a specific explanation, and that is where most of the
   teaching in a question actually lives.

   -------------------------------------------------------------- 2. EXAM
   <div class="exam hard">
     <span class="tag">Closed book</span>
     <p class="stem">Shared setup.</p>
     <div class="part" data-answer="12.5" data-tol="0.05"
          data-fb="Worked reasoning, shown either way.">
       <p class="q">Question.</p>
       <div class="row">
         <input type="text" placeholder="…"><button class="check">Check</button>
         <span class="units">units</span>
       </div>
       <p class="verdict"></p>
     </div>
   </div>

   data-answer   pipe-separated list of accepted answers
   data-tol      present => numeric comparison within this absolute tolerance
   data-fb       revealed after checking, whether right or wrong

   Non-numeric answers are compared after case-folding, stripping whitespace
   and punctuation, and normalising the few unicode forms a student might type
   (σ² / sigma^2, β̂₁ / b1, ᵢ / i).
*/

(function () {
  'use strict';

  /* ---- shared tally ---------------------------------------------------- */

  var scored = 0, right = 0, total = 0, tallyEl = null;

  function paintTally() {
    if (!tallyEl) return;
    if (scored === 0) {
      tallyEl.textContent = total + ' checks on this page. Answer from memory — a wrong ' +
        'answer you committed to is worth more here than a right one you looked up.';
      return;
    }
    tallyEl.textContent = right + ' / ' + scored + ' right so far (' + (total - scored) +
      ' left). ' + (scored === total
        ? 'Whatever you missed is the thing to bring to office hours, or to ask me about.'
        : 'Keep going.');
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---- 1. multiple choice ---------------------------------------------- */

  function buildQuiz(root) {
    var opts = Array.prototype.slice.call(root.querySelectorAll('.opt'));
    if (!opts.length) return;
    var fb = root.querySelector('.fb') || root.appendChild(
      Object.assign(document.createElement('p'), { className: 'fb' }));

    total += 1;

    var parent = opts[0].parentNode;
    shuffle(opts).forEach(function (o) { parent.insertBefore(o, fb); });

    var done = false;

    opts.forEach(function (opt) {
      opt.addEventListener('click', function () {
        if (done) return;
        done = true;

        var ok = opt.hasAttribute('data-correct');
        scored += 1;
        if (ok) right += 1;

        opts.forEach(function (o) {
          o.disabled = true;
          if (o === opt) o.classList.add(ok ? 'correct' : 'wrong');
          else if (o.hasAttribute('data-correct')) o.classList.add('reveal-correct');
        });

        fb.className = 'fb ' + (ok ? 'ok' : 'no');
        fb.innerHTML = '';

        var head = document.createElement('p');
        head.style.margin = '0 0 .5rem';
        head.innerHTML = '<strong>' + (ok ? 'Right.' : 'Not this one.') + '</strong> ' +
          (opt.getAttribute('data-fb') || '');
        fb.appendChild(head);

        /* Every option's note, in the order they appear on screen — the
           distractors are the teaching, so they are shown even on a hit. */
        opts.forEach(function (o) {
          if (o === opt) return;
          var p = document.createElement('p');
          p.style.margin = '.4rem 0 0';
          p.style.color = 'var(--ink-soft)';
          p.innerHTML = '<em>“' + o.textContent.replace(/\s+/g, ' ').trim() + '”</em> — ' +
            (o.getAttribute('data-fb') || '');
          fb.appendChild(p);
        });

        paintTally();
      });
    });
  }

  /* ---- 2. free response ------------------------------------------------- */

  function norm(s) {
    return String(s)
      .toLowerCase()
      .replace(/σ/g, 'sigma').replace(/β/g, 'beta').replace(/Σ/g, 'sum')
      .replace(/[̂̄]/g, '')                       /* combining hat / bar */
      .replace(/[₀-₉]/g, function (d) { return String(d.charCodeAt(0) - 0x2080); })
      .replace(/ᵢ/g, 'i')
      .replace(/²/g, '2').replace(/³/g, '3')
      .replace(/[\s,$^_{}()*]/g, '')
      .replace(/[.]$/, '');
  }

  function buildExam(root) {
    root.querySelectorAll('.part').forEach(function (part) {
      var input = part.querySelector('input[type=text]');
      var btn = part.querySelector('button.check');
      var out = part.querySelector('.verdict');
      var answers = (part.getAttribute('data-answer') || '').split('|');
      var tol = part.getAttribute('data-tol');
      if (!input || !btn || !out) return;

      total += 1;
      var done = false;

      function judge() {
        if (done) return;
        var given = input.value.trim();
        if (!given) { out.className = 'verdict'; out.textContent = 'Write something first.'; return; }
        done = true;

        var ok;
        if (tol !== null && tol !== undefined) {
          var v = parseFloat(given.replace(/[^0-9eE.+-]/g, ''));
          ok = answers.some(function (a) { return Math.abs(v - parseFloat(a)) <= parseFloat(tol); });
        } else {
          ok = answers.some(function (a) { return norm(a) === norm(given); });
        }

        scored += 1;
        if (ok) right += 1;

        input.disabled = true; btn.disabled = true;
        out.className = 'verdict ' + (ok ? 'ok' : 'no');
        out.innerHTML = (ok ? 'Correct. ' : 'Not right — it is ' + answers[0] + '. ') +
          '<span style="font-weight:400;color:var(--ink-soft)">' +
          (part.getAttribute('data-fb') || '') + '</span>';
        paintTally();
      }

      btn.addEventListener('click', judge);
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') judge(); });
    });
  }

  /* ---- boot -------------------------------------------------------------- */

  document.addEventListener('DOMContentLoaded', function () {
    tallyEl = document.querySelector('[data-tally]');
    document.querySelectorAll('.quiz').forEach(buildQuiz);
    document.querySelectorAll('.exam').forEach(buildExam);
    paintTally();
  });

  /* Printing a lesson should print the checkpoints too, or the paper copy is a
     page of questions with the answers sealed inside closed <details>. */

  var reclose = [];
  window.addEventListener('beforeprint', function () {
    reclose = [];
    document.querySelectorAll('details:not([open])').forEach(function (d) {
      reclose.push(d); d.open = true;
    });
  });
  window.addEventListener('afterprint', function () {
    reclose.forEach(function (d) { d.open = false; });
    reclose = [];
  });
})();
