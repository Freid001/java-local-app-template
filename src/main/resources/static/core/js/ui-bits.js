// The UI kit, part: Bits: badges, chips, progress and usage bars, stat tiles, empty and loading, tooltips, code blocks.
// Loaded after ui.js (the kit's core: UI.el, UI.define), as every part; ui.js lists the whole kit.
(function (UI) {
  var el = UI._core.el, fill = UI._core.fill, icon = UI._core.icon;
  // (the kit's pieces from its other parts, called as they're defined)
  function box() { return UI.box.apply(this, arguments); }
  function button() { return UI.button.apply(this, arguments); }
  function iconButton() { return UI.iconButton.apply(this, arguments); }
  function text() { return UI.text.apply(this, arguments); }
  // ---------------------------------------------------------------- bits

  var BADGES = { theme: 'theme-bg', success: 'text-bg-success', warning: 'text-bg-warning', danger: 'text-bg-danger',
                 info: 'text-bg-info', muted: 'text-bg-light border' };
  /** A badge (a pill): kind theme, success, warning, danger, info or muted, or an app's own class (its colours). */
  function badge(text, kind) {
    return el('span', 'badge rounded-pill ' + (BADGES[kind || 'muted'] || kind), text);
  }
  /** A chip: a label with an × to remove it (onRemove; none: no ×); before: an element in front of it (e.g. a logo). */
  function chip(text, onRemove, before) {
    var c = el('span', 'ui-chip d-inline-flex align-items-center gap-1 border rounded-pill px-2 small');
    if (before) c.appendChild(before);
    c.appendChild(el('span', null, text));
    if (onRemove) {
      var x = iconButton('x', 'Remove ' + text, function () { onRemove(); c.remove(); });
      x.classList.remove('ms-1');
      c.appendChild(x);
    }
    return c;
  }
  /**
   * A progress (usage) bar: green, yellow from 75%, red from 90% (as budget alerts are); text under it, right: [text, tip].
   * next: what's about to be used (e.g. a refresh's cost), a lighter piece on the end of the bar.
   */
  function progressBar(used, limit, text, right, next) {
    var box = el('div', 'ui-progress');
    if (!(limit > 0) || used == null || isNaN(used)) {
      box.appendChild(el('div', 'small text-muted', text || 'Nothing used yet.'));
      return box;
    }
    var pct = Math.max(0, Math.min(100, 100 * used / limit));
    var outer = el('div', 'progress');
    outer.style.height = '.4rem';
    outer.setAttribute('role', 'progressbar');
    outer.setAttribute('aria-valuenow', String(Math.round(pct)));
    var inner = el('div', 'progress-bar ' + (pct >= 90 ? 'bg-danger' : pct >= 75 ? 'bg-warning' : 'bg-success'));
    inner.style.width = pct + '%';
    outer.appendChild(inner);
    var more = next > 0 ? Math.max(0, Math.min(100 - pct, 100 * next / limit)) : 0;
    if (more) {
      var piece = el('div', 'progress-bar ui-progress-next');
      piece.style.width = more + '%';
      piece.title = 'This one';
      outer.appendChild(piece);
    }
    var under = el('div', 'small text-muted mt-1 d-flex justify-content-between gap-3');
    under.appendChild(el('span', '', text));
    if (right) {
      var r = el('span', 'fw-semibold text-body text-nowrap', right[0]);
      if (right[1]) r.title = right[1];
      under.appendChild(r);
    }
    box.append(outer, under);
    return box;
  }
  /**
   * An API's usage box (as the betting app's Settings › APIs): a bordered box with the API's name (and an ⓘ for more
   * about it), a Low / Medium / High Usage badge on the right, what each thing costs (one line each, [text, bold]), and
   * at the bottom its usage bar ("40 of 100 calls used · 60 left · resets 00:00", what that leaves on the right).
   * u: {api, info: onClick for the ⓘ, level: [label, kind, tip], costs: [[text, bold]], used, limit, text, right: [text, tip],
   * next (what's about to be used: a lighter piece on the bar), notes (muted lines under it)}.
   * Put two side by side with UI.usages([...]).
   */
  function usage(u) {
    var d = el('div', 'border rounded px-2 py-1 h-100 d-flex flex-column ui-usage');
    var head = el('div', 'd-flex align-items-baseline gap-2 mb-1');
    var title = el('span', 'fw-semibold me-auto text-body', u.api);
    if (u.info) title.appendChild(iconButton('info', 'About ' + u.api, u.info));
    head.appendChild(title);
    if (u.level) {
      var b = badge(u.level[0], u.level[1]);
      b.classList.add('flex-shrink-0');
      if (u.level[2]) b.title = u.level[2];
      head.appendChild(b);
    }
    d.appendChild(head);
    if (u.costs && u.costs.length) {
      var t = el('table', 'table table-sm table-borderless mb-0 small'), tb = el('tbody');
      u.costs.forEach(function (c) {
        var tr = el('tr');
        tr.appendChild(el('td', 'ps-0 py-0 w-100' + (c[1] ? ' fw-semibold text-body' : ''), c[0]));
        tb.appendChild(tr);
      });
      t.appendChild(tb);
      d.appendChild(t);
    }
    var bar = el('div', 'mt-auto pt-2');
    bar.appendChild(progressBar(u.used, u.limit, u.text || 'Usage shows after the first call.', u.right, u.next));
    (u.notes || []).forEach(function (n) { if (n) bar.appendChild(el('div', 'small text-muted', n)); });
    d.appendChild(bar);
    return d;
  }
  /** Usage boxes side by side while there's room for them (under each other in a narrow card), the same height. */
  function usages(list) {
    var grid = el('div', 'ui-usages');
    list.forEach(function (u) { grid.appendChild(usage(u)); });
    return grid;
  }
  /** A stat tile: a big number, its label, a note (kind colours the number: success, danger...). */
  function stat(label, value, note, kind) {
    var d = el('div', 'ui-stat border rounded px-3 py-2 h-100');
    d.appendChild(el('div', 'small text-muted', label));
    d.appendChild(fill(el('div', 'fs-4 fw-semibold' + (kind ? ' text-' + kind : '')), value && value.nodeType ? value : String(value)));   // (a badge, say)
    if (note) d.appendChild(el('div', 'small text-muted', note));
    return d;
  }
  /** What a page or table says when there's nothing to show: a title, a sentence, a button to do something about it. */
  function empty(title, text, button) {
    var d = el('div', 'ui-empty text-center text-muted py-4');
    d.appendChild(el('div', 'fw-semibold text-body ui-title', title));
    if (text) d.appendChild(el('div', 'small', text));
    if (button) { button.classList.add('mt-2'); d.appendChild(button); }
    return d;
  }
  /** A spinner and "Loading…" (or the text given). */
  function loading(text) {
    var d = el('div', 'ui-loading d-flex align-items-center gap-2 text-muted small');
    var sp = el('span', 'spinner-border spinner-border-sm');
    sp.setAttribute('aria-hidden', 'true');
    d.append(sp, el('span', null, text || 'Loading…'));
    return d;
  }
  /** A tooltip on an element (shown on hover; text on several lines with \n). */
  function tooltip(element, text) {
    element.title = text;
    element.setAttribute('data-bs-toggle', 'tooltip');
    if (window.bootstrap && bootstrap.Tooltip) bootstrap.Tooltip.getOrCreateInstance(element);
    return element;
  }
  /**
   * Code laid out neatly (opts.format): what fits on a line stays on it; a longer object, list or call is broken up,
   * one option (or statement) a line, two spaces in for each level. Comments are left out.
   */
  function pretty(src, width) {
    width = width || 56;   // (about what a code block in a half-width card shows without scrolling)
    // the code as text, strings (kept whole) and bracketed groups ({ [ () with what's inside them
    var root = { kids: [] }, stack = [root], i = 0, closeOf = { '{': '}', '[': ']', '(': ')' };
    function add(node) { stack[stack.length - 1].kids.push(node); }
    while (i < src.length) {
      var ch = src[i];
      if (ch === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; add({ t: 'text', v: ' ' }); continue; }
      if (ch === "'" || ch === '"') {
        var j = i + 1;
        while (j < src.length && src[j] !== ch) j += src[j] === '\\' ? 2 : 1;
        add({ t: 'str', v: src.slice(i, j + 1) });
        i = j + 1;
        continue;
      }
      if (closeOf[ch]) { var g = { t: 'group', o: ch, c: closeOf[ch], kids: [] }; add(g); stack.push(g); i++; continue; }
      if ((ch === '}' || ch === ']' || ch === ')') && stack.length > 1) { stack.pop(); i++; continue; }
      add({ t: 'text', v: /\s/.test(ch) ? ' ' : ch });
      i++;
    }
    /** A group's contents split at its own commas (or ;) into items. */
    function items(kids, sep) {
      var out = [[]];
      kids.forEach(function (k) {
        if (k.t === 'text' && k.v === sep) out.push([]); else out[out.length - 1].push(k);
      });
      return out.filter(function (it) { return flat(it).trim(); });
    }
    function flat(nodes) {
      return nodes.map(function (k) {
        if (k.t !== 'group') return k.v;
        var inner = items(k.kids, ',').map(function (it) { return flat(it).trim(); }).join(', ');
        return k.o === '{' ? (inner ? '{ ' + inner + ' }' : '{}') : k.o + inner + k.c;
      }).join('').replace(/ {2,}/g, ' ');
    }
    function pad(n) { return new Array(n + 1).join(' '); }
    /** Nodes laid out from column col at indent: groups that don't fit are broken up. */
    function layout(nodes, indent, col) {
      var out = '';
      nodes.forEach(function (k) {
        var line = out.slice(out.lastIndexOf('\n') + 1), at = out.indexOf('\n') < 0 ? col + out.length : line.length;
        if (k.t !== 'group') { if (k.v === '.') out = out.replace(/\) +$/, ')'); out += k.v; return; }   // (a .then( on its own line: joined on)
        var f = flat([k]);
        if (at + f.length <= width) { out += f; return; }
        var list = items(k.kids, ',');
        if (k.o === '(' && list.length === 1) { out += '(' + layout(trim(list[0]), indent, at + 1) + ')'; return; }
        // a call whose last argument is an object, list or function: the others stay on the line, the last opens there
        var last = list.length > 1 ? trim(list[list.length - 1]) : null, lastEnd = last && last[last.length - 1];
        if (k.o === '(' && lastEnd && lastEnd.t === 'group' && lastEnd.o === '{') {
          var lead = '(' + list.slice(0, -1).map(function (it) { return flat(it).trim(); }).join(', ') + ', ';
          if (at + lead.length + flat(last).indexOf(lastEnd.o) + 1 <= width) { out += lead + layout(last, indent, at + lead.length) + ')'; return; }
        }
        if (k.o === '{' && list.length === 1 && items(list[0], ';').length > 1) list = items(list[0], ';').map(endStatement);
        var body = list.map(function (it) { return pad(indent + 2) + layout(trim(it), indent + 2, indent + 2); });
        var semi = list.length && flat(list[0]).trim().slice(-1) === ';';
        out += k.o + '\n' + body.join(semi ? '\n' : ',\n') + '\n' + pad(indent) + k.c;
      });
      return out.replace(/ +\n/g, '\n');
    }
    /** A statement with its ; (not after a closing brace: if (…) { … } has none). */
    function endStatement(st) {
      st = trim(st);
      var end = st[st.length - 1];
      return end && end.t === 'group' && end.o === '{' && !/=\s*$/.test(flat(st.slice(0, -1))) && /\)\s*$/.test(flat(st.slice(0, -1))) ? st
        : st.concat([{ t: 'text', v: ';' }]);
    }
    function trim(nodes) {   // without the spaces at its ends
      nodes = nodes.slice();
      while (nodes.length && nodes[0].t === 'text' && nodes[0].v === ' ') nodes.shift();
      while (nodes.length && nodes[nodes.length - 1].t === 'text' && nodes[nodes.length - 1].v === ' ') nodes.pop();
      return nodes;
    }
    // several statements: one after another, each laid out on its own
    var statements = items(root.kids, ';');
    var laidOut = statements.length > 1 ? statements.map(function (st) { return layout(endStatement(st), 0, 0); }).join('\n')
      : layout(trim(root.kids), 0, 0);
    return laidOut.replace(/ {2,}(?=\S)/g, function (m, off, all) {
      return all.lastIndexOf('\n', off) === off - 1 || off === 0 ? m : ' ';   // (spaces at a line's start are its indent)
    });
  }

  /**
   * A block of code, coloured as an editor shows it: strings, numbers, keywords (function, return…), names before a
   * colon (option names), what's called (Cards.table, UI.button…) and comments; a copy icon at its top right copies it
   * in one click. opts.format lays it out neatly first (see pretty). Scrolls if long.
   */
  function code(src, opts) {
    if (opts && opts.format) src = pretty(src);
    var box = el('div', 'ui-code-box'), pre = el('pre', 'ui-code');
    var re = /(\/\/[^\n]*)|('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")|\b(function|return|var|new|true|false|null|undefined|if|else)\b|\b(\d+(?:\.\d+)?)\b|([A-Za-z_$][\w$]*)(?=\s*:(?!:))|([A-Za-z_$][\w$.]*)(?=\s*\()/g;
    var kinds = ['comment', 'string', 'keyword', 'number', 'key', 'call'], at = 0, m;
    while ((m = re.exec(src))) {
      if (m.index > at) pre.appendChild(document.createTextNode(src.slice(at, m.index)));
      var k = 1;
      while (!m[k]) k++;
      pre.appendChild(el('span', 'ui-code-' + kinds[k - 1], m[0]));
      at = m.index + m[0].length;
    }
    if (at < src.length) pre.appendChild(document.createTextNode(src.slice(at)));
    var copy = el('button', 'btn btn-sm ui-code-copy');
    copy.type = 'button';
    copy.title = 'Copy';
    copy.setAttribute('aria-label', 'Copy the code');
    copy.appendChild(icon('copy'));
    copy.addEventListener('click', function () {
      var done = function () {
        copy.replaceChildren(icon('check'));
        copy.title = 'Copied';
        if (window.notify) notify('Copied.', 'success');
        setTimeout(function () { copy.replaceChildren(icon('copy')); copy.title = 'Copy'; }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(src).then(done, function () {});
      else {   // (an older browser: through a hidden box)
        var t = el('textarea'); t.value = src; document.body.appendChild(t); t.select();
        try { document.execCommand('copy'); done(); } catch (e) { /* not copied */ }
        t.remove();
      }
    });
    box.copyText = src;
    box.append(copy, pre);
    return box;
  }

  /** A small icon for a card's header (e.g. Pause / Play): no box, the header's colour, its title on hover. */

  UI.define({ badge: badge, chip: chip, code: code, empty: empty, loading: loading, progressBar: progressBar, stat: stat, tooltip: tooltip, usage: usage, usages: usages });
  // the kit's own pieces, as it uses them inside each other, name themselves too (Template Overlay)
  badge = UI.badge; chip = UI.chip; empty = UI.empty; loading = UI.loading; progressBar = UI.progressBar; stat = UI.stat;
})(window.UI);
