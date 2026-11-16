/* pictures.js: small helpers for interactive inline-SVG pictures in a lesson. No libraries.

   A picture mounts into <div data-w="name"></div>. Register it from a lesson-specific script:

     Pictures.register('sigmoid', function (root, P) {
       var svg = P.mk(root, 460, 250, 'The S-shaped curve');     // accessible label is required
       P.el('line', { x1: 40, y1: 200, x2: 440, y2: 200, stroke: '#555' }, svg);
       var ctl = P.h('div', 'wctl', root), out = P.h('p', 'wout', root);
       var s = P.slider(ctl, 'Input', -6, 6, 0.25, 0, function (v) { out.textContent = 'Value ' + P.fx(v, 2); });
     });

   Helpers: el (SVG node), h (HTML node), mk (an <svg> with a viewBox), fx / trim (number formatting with a
   real minus sign), slider, seg (segmented buttons), drag (pointer drag in SVG coordinates), cross, clamp, snap,
   arrowDefs, Plane (a square coordinate grid with px/py/ux/uy), C (the semantic palette).

   Every picture gets a read-out under it (.wout) that says, in a full sentence, what the learner should notice.
   Style lives in the "pictures" block of styles.css. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var C = { model: '#0F6E5C', modelT: '#DCEEE8', err: '#7B3F86', errT: '#EFE3F1', flag: '#A8700B', no: '#A32E2E',
            ink: '#16211D', ink2: '#4A5B55', ink3: '#7A8A84', rule: '#C9D5D0', grid: '#E3E9E6', region: '#7fb8b0' };

  function el(tag, attrs, parent, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function h(tag, cls, parent, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  }
  function mk(parent, w, hh, label, cls) {
    return el('svg', { viewBox: '0 0 ' + w + ' ' + hh, role: 'img', 'aria-label': label || '', 'class': 'wsvg' + (cls ? ' ' + cls : '') }, parent);
  }
  function fx(x, d) {
    var s = (+x).toFixed(d == null ? 2 : d);
    if (/^-0(\.0+)?$/.test(s)) s = s.slice(1);
    return s.replace('-', '−');
  }
  function trim(x, d) { return fx(x, d).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''); }
  function slider(parent, label, min, max, step, val, fn) {
    var lab = h('label', '', parent);
    h('span', '', lab, label);
    var inp = h('input', '', lab);
    inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = val;
    var out = h('span', 'val', lab, '');
    inp.addEventListener('input', function () { fn(+inp.value, out); });
    inp._out = out;
    return inp;
  }
  function seg(parent, names, start, fn) {
    var box = h('span', 'seg', parent), btns = [];
    names.forEach(function (n, i) {
      var b = h('button', '', box, n);
      b.type = 'button';
      b.setAttribute('aria-pressed', i === start ? 'true' : 'false');
      b.addEventListener('click', function () {
        btns.forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        fn(i);
      });
      btns.push(b);
    });
    return box;
  }
  function svgPoint(svg, evt) {
    var p = svg.createSVGPoint();
    var t = evt.touches && evt.touches[0] ? evt.touches[0] : evt;
    p.x = t.clientX; p.y = t.clientY;
    var m = svg.getScreenCTM();
    return m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }
  function drag(svg, fn) {
    var on = false;
    function move(e) { if (!on) return; var p = svgPoint(svg, e); fn(p.x, p.y); e.preventDefault(); }
    svg.addEventListener('pointerdown', function (e) { on = true; try { svg.setPointerCapture(e.pointerId); } catch (x) {} move(e); });
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerup', function () { on = false; });
    svg.addEventListener('pointercancel', function () { on = false; });
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function snap(v, s) { return Math.round(v / s) * s; }
  function cross(g, x, y, r, col, w) {
    return el('path', { d: 'M' + (x - r) + ',' + (y - r) + ' L' + (x + r) + ',' + (y + r) + ' M' + (x - r) + ',' + (y + r) + ' L' + (x + r) + ',' + (y - r), stroke: col, 'stroke-width': w || 2.6, fill: 'none', 'stroke-linecap': 'round' }, g);
  }
  function arrowDefs(svg, id, col) {
    var d = el('defs', {}, svg);
    var m = el('marker', { id: id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, d);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: col }, m);
  }

  /* ---------- beta-plane helpers (shared by anatomy, shapes, explorer) ---------- */
  function Plane(svg, x0, y0, size, lo, hi) {
    this.svg = svg; this.x0 = x0; this.y0 = y0; this.S = size; this.lo = lo; this.hi = hi;
  }
  Plane.prototype.px = function (x) { return this.x0 + (x - this.lo) / (this.hi - this.lo) * this.S; };
  Plane.prototype.py = function (y) { return this.y0 + this.S - (y - this.lo) / (this.hi - this.lo) * this.S; };
  Plane.prototype.ux = function (px) { return this.lo + (px - this.x0) / this.S * (this.hi - this.lo); };
  Plane.prototype.uy = function (py) { return this.lo + (this.y0 + this.S - py) / this.S * (this.hi - this.lo); };
  Plane.prototype.grid = function (g) {
    var k, a = this;
    for (k = this.lo; k <= this.hi + 1e-9; k += 0.5) {
      var whole = Math.abs(k - Math.round(k)) < 1e-9;
      el('line', { x1: a.px(k), y1: a.y0, x2: a.px(k), y2: a.y0 + a.S, stroke: whole ? '#c4cdc9' : '#e6ebe9', 'stroke-width': 0.7 }, g);
      el('line', { x1: a.x0, y1: a.py(k), x2: a.x0 + a.S, y2: a.py(k), stroke: whole ? '#c4cdc9' : '#e6ebe9', 'stroke-width': 0.7 }, g);
      if (whole) {
        el('text', { x: a.px(k), y: a.y0 + a.S + 13, 'font-size': 10, 'text-anchor': 'middle', fill: C.ink2 }, g, String(Math.round(k)).replace('-', '−'));
        el('text', { x: a.x0 - 6, y: a.py(k) + 3.5, 'font-size': 10, 'text-anchor': 'end', fill: C.ink2 }, g, String(Math.round(k)).replace('-', '−'));
      }
    }
    el('line', { x1: a.px(0), y1: a.y0, x2: a.px(0), y2: a.y0 + a.S, stroke: '#555', 'stroke-width': 1.1 }, g);
    el('line', { x1: a.x0, y1: a.py(0), x2: a.x0 + a.S, y2: a.py(0), stroke: '#555', 'stroke-width': 1.1 }, g);
    el('text', { x: a.x0 + a.S / 2, y: a.y0 + a.S + 28, 'font-size': 12, 'text-anchor': 'middle', fill: C.ink }, g, 'β₁');
    el('text', { x: a.x0 - 26, y: a.y0 + a.S / 2 + 4, 'font-size': 12, 'text-anchor': 'middle', fill: C.ink }, g, 'β₂');
  };
  Plane.prototype.region = function (g, kind, r, attrs) {
    var a = this, base = { fill: C.region, 'fill-opacity': 0.45, stroke: '#2b7a70', 'stroke-width': 1.4 }, k;
    for (k in attrs || {}) base[k] = attrs[k];
    if (kind === 'ridge') {
      base.cx = a.px(0); base.cy = a.py(0); base.r = a.px(r) - a.px(0);
      return el('circle', base, g);
    }
    base.d = 'M' + a.px(r) + ',' + a.py(0) + ' L' + a.px(0) + ',' + a.py(r) + ' L' + a.px(-r) + ',' + a.py(0) + ' L' + a.px(0) + ',' + a.py(-r) + 'Z';
    return el('path', base, g);
  };
  Plane.prototype.ellipse = function (A, o, c, n) {
    var a = A[0][0], b = A[0][1], d = A[1][1], tr = a + d, det = a * d - b * b;
    var root = Math.sqrt(Math.max(0, tr * tr / 4 - det));
    var l1 = tr / 2 + root, l2 = tr / 2 - root, v1;
    if (Math.abs(b) > 1e-12) v1 = [l1 - d, b]; else v1 = a >= d ? [1, 0] : [0, 1];
    var nv = Math.sqrt(v1[0] * v1[0] + v1[1] * v1[1]);
    v1 = [v1[0] / nv, v1[1] / nv];
    var v2 = [-v1[1], v1[0]], r1 = Math.sqrt(c / l1), r2 = Math.sqrt(c / l2), pts = [], i, t, x, y;
    n = n || 120;
    for (i = 0; i <= n; i++) {
      t = 2 * Math.PI * i / n;
      x = o[0] + r1 * Math.cos(t) * v1[0] + r2 * Math.sin(t) * v2[0];
      y = o[1] + r1 * Math.cos(t) * v1[1] + r2 * Math.sin(t) * v2[1];
      pts.push(this.px(x).toFixed(1) + ',' + this.py(y).toFixed(1));
    }
    return 'M' + pts.join(' L') + 'Z';
  };
  function quad(A, b, o) {
    var d1 = b[0] - o[0], d2 = b[1] - o[1];
    return A[0][0] * d1 * d1 + 2 * A[0][1] * d1 * d2 + A[1][1] * d2 * d2;
  }
  function inside(kind, b, r) {
    return kind === 'ridge' ? b[0] * b[0] + b[1] * b[1] <= r * r + 1e-9 : Math.abs(b[0]) + Math.abs(b[1]) <= r + 1e-9;
  }
  function solve(kind, A, o, r) {
    if (inside(kind, o, r)) return { b: o, inside: true, c: 0 };
    var best = null, bc = Infinity, n = 3600, i, t, c, s, rr, p, q;
    for (i = 0; i < n; i++) {
      t = 2 * Math.PI * i / n; c = Math.cos(t); s = Math.sin(t);
      rr = kind === 'ridge' ? r : r / (Math.abs(c) + Math.abs(s));
      p = [rr * c, rr * s]; q = quad(A, p, o);
      if (q < bc) { bc = q; best = p; }
    }
    return { b: best, inside: false, c: bc };
  }
  function clipFor(svg, P, id) {
    var d = el('defs', {}, svg), cp = el('clipPath', { id: id }, d);
    el('rect', { x: P.x0, y: P.y0, width: P.S, height: P.S }, cp);
  }

  var REG = {};
  function init() {
    [].slice.call(document.querySelectorAll('[data-w]')).forEach(function (n) {
      var fn = REG[n.getAttribute('data-w')];
      if (!fn || n._drawn) return;
      n._drawn = true; n.classList.add('wfig');
      try { fn(n, API); } catch (e) { n.textContent = 'Picture failed to draw: ' + e.message; }
    });
  }
  var API = { el: el, h: h, mk: mk, fx: fx, trim: trim, slider: slider, seg: seg, svgPoint: svgPoint, drag: drag,
              clamp: clamp, snap: snap, cross: cross, arrowDefs: arrowDefs, Plane: Plane, C: C,
              register: function (name, fn) { REG[name] = fn; if (document.readyState !== 'loading') init(); }, draw: init };
  window.Pictures = API;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
