// Template Overlay (Settings → General): an overlay on every page, for building an app. Each of the template's
// templates on the page (the Templates page's: cards, card footers, pop-ups, notifications) is outlined and named,
// e.g. "Card With Table" (green); a component (the Components page's: an input, a table, a toggle) the app put on the
// page itself, outside any template, in blue (inside a template it's the template's, so only the template is named);
// a card, pop-up or notification the app made itself (no template behind it), or any part of the page's main column with
// no template or component in it (e.g. a match's header), in red, "Custom". Plain Bootstrap inside a template isn't
// labelled.
// A count sits in the bottom-left corner; click it for the list (with each one's options). Remembered in this browser.
//   Inspect.isOn()        is it on?
//   Inspect.set(on)       turn it on or off (Settings' On | Off)
//   Inspect.scan(root)    {template, component, own: [elements]}: what it outlines (the visible ones)
window.Inspect = (function () {
  var KEY = 'ui.inspect';
  // the templates (as on the Templates page), and what an app might make by hand in their place
  var TEMPLATES = /^(Card|Footer|Pop-up|Notification)/;
  var LAYOUT = /^(Inline)$/;   // a row of components: not one itself (its components are named)
  var KINDS = '.card, .modal, .toast';
  // two layers: the page's outlines go under the top bar and any pop-up (as the page does); those of the top bar, a
  // pop-up or a notification go over everything
  var layer = null, top = null, pill = null, timer = null, observer = null;
  var ABOVE = '.modal, .toast, .site-bar, .sticky-top, .fixed-top';

  function isOn() {
    try { return localStorage.getItem(KEY) === 'on'; } catch (e) { return false; }
  }

  /** Shown on the page now (not in a hidden tab, a closed pop-up or a d-none box). */
  function visible(n) {
    if (n.closest('.d-none') || n.closest('[data-inspect]')) return false;
    if (!n.getBoundingClientRect) return true;
    var r = n.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function isTemplate(n) { return TEMPLATES.test(n.getAttribute('data-ui') || ''); }
  /** A component on its own: not a template, and not in a template or another component (theirs, so not named). */
  function isComponent(n) {
    var name = n.getAttribute('data-ui') || '';
    if (!name || TEMPLATES.test(name) || LAYOUT.test(name)) return false;
    for (var p = n.parentNode; p && p.getAttribute; p = p.parentNode) {
      var up = p.getAttribute('data-ui');
      if (up && !LAYOUT.test(up)) return false;
    }
    return true;
  }

  /**
   * A template's name as the Templates page has it: a card says what's in it (the kit's own card with tabs: Card With
   * Tabs; with only tables in its body: Card With Table), the rest as they named themselves.
   */
  function nameOf(n) {
    var name = n.getAttribute('data-ui');
    if (name !== 'Card') return name;
    if (list(n, '.card-header .nav-link').length) return 'Card With Tabs';
    var bodies = list(n, '.card-body');
    var tables = bodies.length && bodies.every(function (b) {
      return b.children.length && Array.prototype.every.call(b.children, function (c) {
        return /^(Table|Compare)$/.test(c.getAttribute('data-ui') || '') || c.classList.contains('d-none') || !c.matches('div, table');
      }) && list(b, '[data-ui]').some(function (t) { return /^(Table|Compare)$/.test(t.getAttribute('data-ui')); });
    });
    return tables ? 'Card With Table' : name;
  }

  function list(root, sel) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /**
   * The app's own parts of the page: anything in the page's main column (body > .container) with no template or
   * component in it (e.g. a match's header: its teams, crests and kick-off), found by going down into the parts that do
   * have some (a row of cards) until it reaches ones that don't.
   */
  function blocks(root) {
    var out = [];
    function walk(n) {
      Array.prototype.forEach.call(n.children, function (c) {
        if (/^(SCRIPT|STYLE|TEMPLATE)$/.test(c.tagName) || c.hasAttribute('data-ui') || c.hasAttribute('data-inspect')) return;
        if (c.querySelector('[data-ui]')) walk(c);
        else if (visible(c) && (c.textContent || '').trim()) out.push(c);
      });
    }
    var body = (root || document).body || root;
    Array.prototype.forEach.call(body.children, function (c) { if (c.classList.contains('container')) walk(c); });
    return out;
  }

  function scan(root) {
    var own = blocks(root);
    return {
      template: list(root, '[data-ui]').filter(function (n) { return isTemplate(n) && visible(n); }),
      component: list(root, '[data-ui]').filter(function (n) { return isComponent(n) && visible(n); }),
      own: own.concat(list(root, KINDS).filter(function (n) {
        return visible(n) && !n.hasAttribute('data-ui') && !own.some(function (b) { return b.contains(n); });
      }))
    };
  }

  /** An outline round n, its name in a tab on its top-left corner. */
  function outline(n, name, cls, tip) {
    var r = n.getBoundingClientRect ? n.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    // (in a pop-up, the top bar or a notification: it stays put as the page scrolls, so its outline does too, on top)
    var fixed = n.closest(ABOVE);
    var box = document.createElement('div');
    box.className = 'ui-inspect-box ' + cls;
    var x = r.left + (fixed ? 0 : window.scrollX || 0), y = r.top + (fixed ? 0 : window.scrollY || 0);
    box.style.cssText = 'position:' + (fixed ? 'fixed' : 'absolute') + ';left:' + x + 'px;top:' + y + 'px;width:' +
      r.width + 'px;height:' + r.height + 'px';
    var label = document.createElement('span');
    label.className = 'ui-inspect-label';
    label.textContent = name;
    if (tip) label.title = tip;
    box.appendChild(label);
    (fixed ? top : layer).appendChild(box);
    // one starting at the same corner as another (a footer and the zone in it): its name goes beside, not on top
    if (!label.getBoundingClientRect) return;
    for (var i = 0; i < 20; i++) {
      var me = label.getBoundingClientRect();
      var hit = placed.filter(function (p) {
        return me.left < p.right && me.right > p.left && me.top < p.bottom && me.bottom > p.top;
      })[0];
      if (!hit) break;
      label.style.left = (parseFloat(label.style.left || '-2') + hit.right - me.left + 2) + 'px';
    }
    placed.push(label.getBoundingClientRect());
  }
  var placed = [];

  function draw() {
    timer = null;
    if (!layer) return;
    layer.replaceChildren();
    top.replaceChildren();
    placed = [];
    var s = scan();
    s.template.forEach(function (n) {
      var opts = n.getAttribute('data-ui-opts');
      outline(n, nameOf(n), 'ui-inspect-tpl', opts ? 'Options: ' + opts : null);
    });
    s.component.forEach(function (n) {
      var opts = n.getAttribute('data-ui-opts');
      outline(n, n.getAttribute('data-ui'), 'ui-inspect-cmp', 'A component' + (opts ? ' · options: ' + opts : ''));
    });
    s.own.forEach(function (n) { outline(n, 'Custom', 'ui-inspect-own', 'Made by the app itself, not from a template'); });
    pill.textContent = UI.plural(s.template.length, 'template') + ' · ' + UI.plural(s.component.length, 'component') +
      ' · ' + s.own.length + ' custom';
  }
  /** Draws it again soon (once, however many changes come in a row). */
  function later() {
    if (!timer) timer = setTimeout(draw, 150);
  }

  /** The list behind the count: each template on the page (how many, and the options used), the components, the custom. */
  function details() {
    var s = scan();
    function tally(nodes, named) {
      var counts = {}, opts = {};
      nodes.forEach(function (n) {
        var name = named(n);
        counts[name] = (counts[name] || 0) + 1;
        (n.getAttribute('data-ui-opts') || '').split(', ').filter(Boolean).forEach(function (o) {
          opts[name] = opts[name] || {};
          opts[name][o] = true;
        });
      });
      return Object.keys(counts).sort().map(function (name) {
        return { name: name, count: counts[name], opts: Object.keys(opts[name] || {}).join(', ') || '–' };
      });
    }
    var rows = tally(s.template, nameOf), parts = tally(s.component, function (n) { return n.getAttribute('data-ui'); });
    var own = {};
    s.own.forEach(function (n) {
      var what = n.matches('.card') ? 'Card' : n.matches('.modal') ? 'Pop-up' : n.matches('.toast') ? 'Notification'
        : 'Part of the page' + (n.id ? ' (#' + n.id + ')' : '');
      own[what] = (own[what] || 0) + 1;
    });
    UI.modal({ ui: 'Pop-up: Templates on This Page', title: 'Templates on This Page', size: 'lg', body: [
      UI.table({ columns: [{ key: 'name', label: 'Template' }, { key: 'count', label: 'On this page', align: 'end' },
        { key: 'opts', label: 'Options used', sort: false }], rows: rows }),
      UI.heading('Components'),
      parts.length
        ? UI.table({ columns: [{ key: 'name', label: 'Component' }, { key: 'count', label: 'On this page', align: 'end' },
            { key: 'opts', label: 'Options used', sort: false }], rows: parts })
        : UI.empty('None', 'No components outside a template on this page.'),
      UI.heading('Custom'),
      Object.keys(own).length
        ? UI.table({ columns: [{ key: 'what', label: 'Made by the app' }, { key: 'count', label: 'On this page', align: 'end' }],
            rows: Object.keys(own).sort().map(function (w) { return { what: w, count: own[w] }; }) })
        : UI.empty('None', 'Everything on this page is made from the template.')] });
  }

  function start() {
    if (layer) return;
    layer = document.createElement('div');
    layer.className = 'ui-inspect';
    layer.setAttribute('data-inspect', '');
    top = document.createElement('div');
    top.className = 'ui-inspect ui-inspect-top';
    top.setAttribute('data-inspect', '');
    pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'ui-inspect-pill';
    pill.setAttribute('data-inspect', '');
    pill.title = 'Template Overlay is on (Settings → General): click for the list';
    pill.addEventListener('click', details);
    document.body.append(layer, top, pill);
    if (window.MutationObserver) {   // redrawn as the page changes (not for its own outlines)
      observer = new MutationObserver(function (records) {
        if (records.some(function (r) { return !(r.target.closest && r.target.closest('[data-inspect]')); })) later();
      });
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    }
    window.addEventListener('resize', later);
    window.addEventListener('scroll', later, true);
    draw();
  }

  function stop() {
    if (!layer) return;
    if (observer) observer.disconnect();
    window.removeEventListener('resize', later);
    window.removeEventListener('scroll', later, true);
    layer.remove(); top.remove(); pill.remove();
    layer = top = pill = observer = null;
  }

  function set(on) {
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* this page only */ }
    if (on) start(); else stop();
  }

  // on every page, once it's built
  if (isOn()) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else setTimeout(start, 0);
  }

  return { isOn: isOn, set: set, scan: scan, refresh: function () { if (layer) draw(); } };
})();
