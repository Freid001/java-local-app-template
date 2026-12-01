// The UI kit, part: Charts: bars, a line or a pie, with a hover box over each value.
// Loaded after ui.js (the kit's core: UI.el, UI.define), as every part; ui.js lists the whole kit.
(function (UI) {
  var el = UI._core.el, mark = UI._core.mark;
  // (the kit's pieces from its other parts, called as they're defined)
  function text() { return UI.text.apply(this, arguments); }
  /**
   * A small chart of one series (spending per month, weight per week...), in the theme's colour: type 'bar' (rounded
   * tops on a baseline) or 'line' (a 2px line, a dot per point). Light grid lines and labels; hovering a bar or point
   * shows its label and value. opts: {type, labels, values, format (a value as text), title (what it's of)}.
   */
  /** A chart's hover box: its label (bold), value and note, over the point (x, y: % of the chart). */
  function tipShow(tip, label, value, note, x, y) {
    tip.replaceChildren(el('div', 'fw-semibold', label), el('div', null, value));
    if (note) tip.appendChild(el('div', 'text-muted', note));
    tip.style.left = x + '%';
    tip.style.top = y + '%';
    tip.classList.remove('d-none');
  }
  function chart(opts) {
    if (opts.type === 'pie') return pie(opts);
    var NS = 'http://www.w3.org/2000/svg', W = 600, H = 220, L = 48, R = 8, T = 10, B = 26;
    var labels = opts.labels || [], values = opts.values || [], fmt = opts.format || function (v) { return String(v); };
    var wrap = el('div', 'ui-chart');
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', (opts.title ? opts.title + ': ' : '') + labels.map(function (l, i) { return l + ' ' + fmt(values[i]); }).join(', '));
    function node(tag, attrs, text) {
      var n = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, String(attrs[k])); });
      if (text != null) n.textContent = text;
      svg.appendChild(n);
      return n;
    }
    // a round top for the axis: 4 steps of 1, 2, 2.5 or 5 x 10^n
    var max = Math.max.apply(null, values.concat([0])) || 1, raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var step = [1, 2, 2.5, 5, 10].map(function (m) { return m * mag; }).find(function (s) { return s >= raw; }), top = step * 4;
    var y = function (v) { return T + (H - T - B) * (1 - v / top); }, slot = (W - L - R) / Math.max(1, values.length);
    for (var g = 0; g <= 4; g++) {
      var gy = y(step * g);
      node('line', { x1: L, x2: W - R, y1: gy, y2: gy, 'class': g ? 'ui-chart-grid' : 'ui-chart-base' });
      node('text', { x: L - 6, y: gy + 4, 'text-anchor': 'end', 'class': 'ui-chart-label' }, fmt(step * g));
    }
    labels.forEach(function (l, i) {
      node('text', { x: L + slot * (i + 0.5), y: H - 8, 'text-anchor': 'middle', 'class': 'ui-chart-label' }, l);
    });
    if (opts.type === 'line') {
      var pts = values.map(function (v, i) { return [L + slot * (i + 0.5), y(v)]; });
      node('polyline', { points: pts.map(function (p) { return p.join(','); }).join(' '), 'class': 'ui-chart-line' });
      var marks = pts.map(function (p) { return node('circle', { cx: p[0], cy: p[1], r: 4, 'class': 'ui-chart-dot' }); });
    } else {
      var w = Math.min(48, slot * 0.6);
      var marks = values.map(function (v, i) {
        var x = L + slot * (i + 0.5) - w / 2, top0 = y(v), base = y(0), rr = Math.min(4, (base - top0) / 2);
        return node('path', { d: 'M' + x + ',' + base + 'V' + (top0 + rr) + 'Q' + x + ',' + top0 + ' ' + (x + rr) + ',' + top0 + 'H' + (x + w - rr) +
          'Q' + (x + w) + ',' + top0 + ' ' + (x + w) + ',' + (top0 + rr) + 'V' + base + 'Z', 'class': 'ui-chart-bar' });
      });
    }
    // hover: a tall target per label (bigger than the mark); its box shows the label, the value and its note
    // (opts.notes[i]); a line chart's guide line and a bigger dot mark the point, a bar is highlighted
    var guide = opts.type === 'line' ? node('line', { x1: 0, x2: 0, y1: T, y2: H - B, 'class': 'ui-chart-guide d-none' }) : null;
    var tip = el('div', 'ui-chart-tip d-none');
    labels.forEach(function (l, i) {
      var hit = node('rect', { x: L + slot * i, y: T, width: slot, height: H - T - B, 'class': 'ui-chart-hit' });
      hit.addEventListener('mouseenter', function () {
        var cx = L + slot * (i + 0.5), cy = y(values[i]);
        marks.forEach(function (m, k) { m.classList.toggle('ui-chart-on', k === i); if (opts.type === 'line') m.setAttribute('r', k === i ? 6 : 4); });
        if (guide) { guide.setAttribute('x1', cx); guide.setAttribute('x2', cx); guide.classList.remove('d-none'); }
        tipShow(tip, l, fmt(values[i]), opts.notes && opts.notes[i], 100 * cx / W, 100 * cy / H);
      });
      hit.addEventListener('mouseleave', function () {
        marks.forEach(function (m) { m.classList.remove('ui-chart-on'); if (opts.type === 'line') m.setAttribute('r', 4); });
        if (guide) guide.classList.add('d-none');
        tip.classList.add('d-none');
      });
    });
    wrap.appendChild(tip);
    wrap.appendChild(svg);
    return wrap;
  }

  /**
   * A pie (drawn as a donut, the total in its middle): one whole split into parts, up to 6 (fold the rest into
   * "Other"). Each part takes the next of the series colours in a fixed order (blue, orange, aqua, yellow, magenta,
   * green), with a thin gap between parts; the legend beside it gives each part's name, amount and share, so colour is
   * never the only way to tell them apart. Hovering a part shows the same. opts: {labels, values, format, title}.
   */
  function pie(opts) {
    var NS = 'http://www.w3.org/2000/svg', S = 200, C = S / 2, RO = 92, RI = 58;
    var labels = (opts.labels || []).slice(0, 6), values = (opts.values || []).slice(0, 6);
    var fmt = opts.format || function (v) { return String(v); };
    var total = values.reduce(function (a, v) { return a + (v > 0 ? v : 0); }, 0);
    var share = function (v) { return total ? Math.round(100 * v / total) + '%' : '0%'; };
    var wrap = el('div', 'ui-chart ui-pie d-flex flex-wrap align-items-center gap-4');
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + S + ' ' + S);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', (opts.title ? opts.title + ': ' : '') + labels.map(function (l, i) {
      return l + ' ' + fmt(values[i]) + ' (' + share(values[i]) + ')'; }).join(', '));
    function node(tag, attrs, text, parent) {
      var n = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, String(attrs[k])); });
      if (text != null) n.textContent = text;
      (parent || svg).appendChild(n);
      return n;
    }
    var pt = function (r, a) { return [C + r * Math.sin(a), C - r * Math.cos(a)]; };
    var at = 0;
    var pieTip = el('div', 'ui-chart-tip d-none'), legend = el('ul', 'list-unstyled mb-0 small ui-pie-legend');
    var holder = el('div', 'position-relative');   // (the box goes over the pie)
    values.forEach(function (v, i) {
      if (!(v > 0) || !total) return;
      var span = 2 * Math.PI * v / total, end = at + Math.min(span, 2 * Math.PI - 1e-4), big = span > Math.PI ? 1 : 0;
      var a = pt(RO, at), b = pt(RO, end), c = pt(RI, end), d = pt(RI, at);
      var slice = node('path', { d: 'M' + a + 'A' + RO + ',' + RO + ' 0 ' + big + ' 1 ' + b + 'L' + c + 'A' + RI + ',' + RI + ' 0 ' + big + ' 0 ' + d + 'Z',
        'class': 'ui-pie-part ui-series-' + (i + 1) });
      var mid = pt((RO + RI) / 2, at + span / 2);
      slice.addEventListener('mouseenter', function () {
        slice.classList.add('ui-chart-on');
        tipShow(pieTip, labels[i], fmt(v) + ' · ' + share(v), opts.notes && opts.notes[i], 100 * mid[0] / S, 100 * mid[1] / S);
        if (legend.children[i]) legend.children[i].classList.add('ui-pie-on');
      });
      slice.addEventListener('mouseleave', function () {
        slice.classList.remove('ui-chart-on');
        pieTip.classList.add('d-none');
        if (legend.children[i]) legend.children[i].classList.remove('ui-pie-on');
      });
      at += span;
    });
    node('text', { x: C, y: C - 2, 'text-anchor': 'middle', 'class': 'ui-pie-total' }, fmt(total));
    node('text', { x: C, y: C + 16, 'text-anchor': 'middle', 'class': 'ui-chart-label' }, 'Total');
    labels.forEach(function (l, i) {
      var li = el('li', 'd-flex align-items-center gap-2');
      li.append(el('span', 'ui-swatch ui-series-' + (i + 1)), el('span', 'me-auto', l),
        el('span', 'fw-semibold text-body ms-3', fmt(values[i])), el('span', 'text-muted ui-pie-share', share(values[i])));
      legend.appendChild(li);
    });
    holder.append(svg, pieTip);
    wrap.append(holder, legend);
    return wrap;
  }


  UI.define({ chart: chart });
})(window.UI);
