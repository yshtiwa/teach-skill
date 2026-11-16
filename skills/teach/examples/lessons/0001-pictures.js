/* Pictures for the example lesson. One register() call per picture. */
Pictures.register('balance', function (root, P) {
  var vals = [2, 4, 4, 5, 10], mean = 5, pivot = 3;
  var svg = P.mk(root, 520, 200, 'Five weights on a plank and a pivot you can drag');
  function X(v) { return 40 + v / 12 * 440; }
  var plank = P.el('line', { stroke: P.C.ink, 'stroke-width': 5, 'stroke-linecap': 'round' }, svg);
  var gw = P.el('g', {}, svg), tri = P.el('path', { fill: P.C.no, style: 'cursor:grab' }, svg);
  for (var t = 0; t <= 12; t += 2) P.el('text', { x: X(t), y: 190, 'font-size': 10, 'text-anchor': 'middle' }, svg, String(t));
  var out = P.h('p', 'wout', root);
  function draw() {
    var torque = 0; vals.forEach(function (v) { torque += v - pivot; });
    var tilt = P.clamp(torque * 1.2, -14, 14), rad = tilt * Math.PI / 180;
    function Y(v) { return 110 + (X(v) - X(pivot)) * Math.tan(rad); }
    plank.setAttribute('x1', X(0)); plank.setAttribute('y1', Y(0)); plank.setAttribute('x2', X(12)); plank.setAttribute('y2', Y(12));
    gw.innerHTML = ''; var seen = {};
    vals.forEach(function (v) { seen[v] = (seen[v] || 0) + 1; P.el('circle', { cx: X(v), cy: Y(v) - 12 - (seen[v] - 1) * 20, r: 9, fill: P.C.model }, gw); });
    tri.setAttribute('d', 'M' + X(pivot) + ',114 l-14,30 l28,0 z');
    var left = 0, right = 0; vals.forEach(function (v) { if (v < pivot) left += pivot - v; else right += v - pivot; });
    out.className = 'wout' + (Math.abs(torque) < 1e-9 ? '' : ' warn');
    out.innerHTML = 'Pivot at <b>' + P.trim(pivot, 1) + '</b>. Distances to the left add to ' + P.trim(left, 1) + ' and to the right add to ' + P.trim(right, 1) + '. ' +
      (Math.abs(torque) < 1e-9 ? 'They are equal, so the plank balances. This is the mean.' : 'They are not equal, so the plank tips. Move the pivot toward the heavier side.');
  }
  P.drag(svg, function (x) { pivot = P.clamp(P.snap((x - 40) / 440 * 12, 0.5), 0, 12); draw(); });
  draw();
});
