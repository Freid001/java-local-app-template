// Template Overlay (Settings → General): an overlay on every page, for building an app. Each of the template's
// templates on the page (the Templates page's: cards, card footers, pop-ups, notifications) is outlined and named,
// e.g. "Card With Table" (green); a component (the Components page's: an input, a table, a toggle) the app put on the
// page itself, outside any template, in blue (inside a template it's the template's, so only the template is named);
// a card, pop-up or notification the app made itself (no template behind it), or any part of the page's main column with
// no template or component in it (e.g. a match's header), in red, "Inline" (written in the app's own page). Plain Bootstrap inside a template isn't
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

  // ---------------------------------------------------------------- where each is shown (the template's own pages)
  var TEMPLATES_PAGE = '/ui/templates', COMPONENTS_PAGE = '/ui/components';
  var slug = function (name) { return String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  var FOOTERS = { 'Updated & Source': 'updated-source', 'Usage': 'usage', 'Pagination': 'pagination',
    'Zone': 'info-danger-zones', 'Side by Side': 'info-danger-zones' };
  var POP_UPS = ['basic', 'form', 'detailed', 'confirmation', 'danger-confirmation'];
  // a component's name → its row on the Components page
  var COMPONENTS = { 'Toggle': 'Toggle', 'Sticky Toggle': 'Sticky Toggle', 'On / Off': 'On | Off', 'Text Input': 'Text',
    'Number Input': 'Money', 'Select': 'Drop-down', 'Search': 'Search', 'Date Input': 'Date', 'Path Picker': 'Folder Picker',
    'Choice': 'Choices', 'Tiles': 'Tick tiles', 'Progress Bar': 'Progress Bars', 'Stat': 'Stat Tiles', 'Figures': 'Figures',
    'Empty': 'Empty and Loading' };
  /** The page (and the example on it) that shows this template or component: e.g. /ui/templates#ex-card-with-table. */
  function linkOf(name, component) {
    if (component) return COMPONENTS_PAGE + (COMPONENTS[name] ? '#ex-' + slug(COMPONENTS[name]) : '');
    if (/^Card/.test(name)) return TEMPLATES_PAGE + '#ex-' + slug(name);
    var m = /^Footer: (.*)$/.exec(name);
    if (m) return TEMPLATES_PAGE + (FOOTERS[m[1]] ? '#ex-' + FOOTERS[m[1]] : '#section-card-footers');
    if (/^Pop-up/.test(name)) {
      var which = name === 'Pop-up' ? 'basic' : slug(name.replace(/^Pop-up: /, ''));
      return TEMPLATES_PAGE + (POP_UPS.indexOf(which) >= 0 ? '#ex-' + which : '#section-pop-ups');
    }
    if (/^Notification: (Progress|Steps)$/.test(name)) return TEMPLATES_PAGE + '#ex-info';
    return TEMPLATES_PAGE + '#section-notifications';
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
   * A template's name as the Templates page has it: a card says what's in it (only tables in it, in its tabs too: a Card
   * With Table; else, tabs or not, a Card), the rest as they named themselves.
   */
  function nameOf(n) {
    var name = n.getAttribute('data-ui');
    if (name !== 'Card') return name;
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
        var part = c.getAttribute('data-ui-part');   // a template's own: text it was given, or a wrapper round what it holds
        if (part === 'text') return;
        if (part === 'wrap' || c.querySelector('[data-ui]')) walk(c);
        else if (visible(c) && (c.textContent || '').trim()) out.push(c);
      });
    }
    var body = (root || document).body || root;
    Array.prototype.forEach.call(body.children, function (c) { if (c.classList.contains('container')) walk(c); });
    // and inside each template: what an app put in a card's body (or tab) or a pop-up's that isn't a template or a
    // component (a hand-made table, a note in plain text) is inline too
    list(root, '[data-ui]').filter(isTemplate).forEach(function (t) {
      list(t, '.card-body, .tab-pane, .modal-body').forEach(function (b) {
        if (b.closest('[data-ui]') === t && visible(b)) walk(b);
      });
    });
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

  /** An outline round n, its name in a tab on its top-left corner (href: click it to see that one, in a new tab). */
  function outline(n, name, cls, tip, href) {
    var r = n.getBoundingClientRect ? n.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    // (in a pop-up, the top bar or a notification: it stays put as the page scrolls, so its outline does too, on top)
    var fixed = n.closest(ABOVE);
    var box = document.createElement('div');
    box.className = 'ui-inspect-box ' + cls;
    var x = r.left + (fixed ? 0 : window.scrollX || 0), y = r.top + (fixed ? 0 : window.scrollY || 0);
    box.style.cssText = 'position:' + (fixed ? 'fixed' : 'absolute') + ';left:' + x + 'px;top:' + y + 'px;width:' +
      r.width + 'px;height:' + r.height + 'px';
    var label = document.createElement(href ? 'a' : 'span');
    label.className = 'ui-inspect-label';
    label.textContent = name;
    if (href) {
      label.href = href;
      var here = href.split('#')[0] === location.pathname;   // already on that page: go to the example on it
      if (!here) { label.target = '_blank'; label.rel = 'noopener'; }
      else label.addEventListener('click', function (e) {
        if (location.hash !== '#' + href.split('#')[1]) return;   // (a new hash: the page brings it into view itself)
        e.preventDefault();   // the same one again: bring it into view again
        window.dispatchEvent(new Event('hashchange'));
      });
    }
    if (tip) label.title = tip + (href ? '\nClick to see it on the ' + (href.indexOf(COMPONENTS_PAGE) === 0 ? 'Components' : 'Templates') + ' page' : '');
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
      var name = nameOf(n);
      outline(n, name, 'ui-inspect-tpl', name + ' (a parent template)' + (opts ? ' · options: ' + opts : ''), linkOf(name));
    });
    s.component.forEach(function (n) {
      var opts = n.getAttribute('data-ui-opts');
      var name = n.getAttribute('data-ui');
      outline(n, name, 'ui-inspect-cmp', name + ' (a parent component)' + (opts ? ' · options: ' + opts : ''), linkOf(name, true));
    });
    s.own.forEach(function (n) { outline(n, 'Inline', 'ui-inspect-own', 'Written in the app\'s own page, not from the parent'); });
    pill.textContent = UI.plural(s.template.length, 'parent template') + ' · ' + UI.plural(s.component.length, 'parent component') +
      ' · ' + s.own.length + ' inline';
  }
  /** Draws it again soon (once, however many changes come in a row). */
  function later() {
    if (!timer) timer = setTimeout(draw, 150);
  }

  /** The list behind the count: each parent template on the page (how many, and the options used), the parent components, the inline parts. */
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
      var inside = n.parentNode && n.parentNode.closest && n.parentNode.closest('[data-ui]');
      var where = n.id ? ' (#' + n.id + ')' : (n.closest('[id]') ? ' (in #' + n.closest('[id]').id + ')' : '');
      var what = n.matches('.card') ? 'Card' : n.matches('.modal') ? 'Pop-up' : n.matches('.toast') ? 'Notification'
        : (n.matches('table') ? 'Table' : 'Content') + (inside && isTemplate(inside) ? ' in ' + nameOf(inside) : ' on the page') + where;
      own[what] = (own[what] || 0) + 1;
    });
    UI.modal({ ui: 'Pop-up: Templates on This Page', title: 'Templates on This Page', size: 'lg', body: [
      UI.heading('Parent Templates'),
      UI.table({ columns: [{ key: 'name', label: 'Template' }, { key: 'count', label: 'On this page', align: 'end' },
        { key: 'opts', label: 'Options used', sort: false }], rows: rows }),
      UI.heading('Parent Components'),
      parts.length
        ? UI.table({ columns: [{ key: 'name', label: 'Component' }, { key: 'count', label: 'On this page', align: 'end' },
            { key: 'opts', label: 'Options used', sort: false }], rows: parts })
        : UI.empty('None', 'No parent components outside a template on this page.'),
      UI.heading('Inline'),
      Object.keys(own).length
        ? UI.table({ columns: [{ key: 'what', label: 'Written in the app\'s page' }, { key: 'count', label: 'On this page', align: 'end' }],
            rows: Object.keys(own).sort().map(function (w) { return { what: w, count: own[w] }; }) })
        : UI.empty('None', 'Everything on this page is made from the parent.')] });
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

  return { isOn: isOn, set: set, scan: scan, linkOf: linkOf, refresh: function () { if (layer) draw(); } };
})();
