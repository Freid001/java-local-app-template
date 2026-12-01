// Template Overlay (Settings → General): an overlay on every page, for building an app. Each of the template's
// templates on the page (the Templates page's: cards, card footers, pop-ups, notifications) is outlined and named,
// e.g. "Card Table" (green); a component (the Components page's: an input, a table, a toggle) the app put on the
// page itself, outside any template, in blue (inside a template it's the template's, so only the template is named);
// a card, pop-up or notification the app made itself (no template behind it), or any part of the page's main column with
// no template or component in it (e.g. a match's header), in red, "App Component" (made by the app itself). Plain Bootstrap inside a template isn't
// labelled.
// A count sits in the bottom-left corner; click it for the list (with each one's options). Remembered in this browser.
//   Inspect.isOn()        is it on?
//   Inspect.set(on)       turn it on or off (Settings' On | Off): on, a button bottom left counts what's outlined
//   Inspect.toggle()      hides or shows the outlines (the button's click; remembered: Inspect.isShown())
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
  /** The outlines shown (the floating button hides and shows them; on to start with). */
  var SHOWN = 'ui.inspect.shown';
  function isShown() {
    try { return localStorage.getItem(SHOWN) !== 'off'; } catch (e) { return true; }
  }
  /** The floating button: hides the outlines, or shows them again (remembered in this browser). */
  function toggle() {
    try { localStorage.setItem(SHOWN, isShown() ? 'off' : 'on'); } catch (e) { /* this page only */ }
    draw();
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
    'Empty': 'Empty and Loading', 'Heading': 'Sub-headings and Text', 'Text': 'Sub-headings and Text' };
  /** The page (and the example on it) that shows this template or component: e.g. /ui/templates#ex-card-table. */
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
  /** On the Templates and Components pages: what each template's built from is shown too (its components). */
  function showsInside() {
    return /^\/ui\/(templates|components)$/.test(location.pathname || '');
  }
  function isComponent(n) {
    var name = n.getAttribute('data-ui') || '';
    if (!name || TEMPLATES.test(name) || LAYOUT.test(name)) return false;
    var inside = showsInside();
    for (var p = n.parentNode; p && p.getAttribute; p = p.parentNode) {
      var up = p.getAttribute('data-ui');
      if (!up || LAYOUT.test(up)) continue;
      if (inside && TEMPLATES.test(up)) continue;   // (there: in a template is fine; in another component isn't)
      return false;
    }
    return true;
  }

  /**
   * A template's name as the Templates page has it: a card says what's in it (only tables in it, in its tabs too: a Card
   * Table; else, tabs or not, a Card), the rest as they named themselves.
   */
  function nameOf(n) {
    var name = n.getAttribute('data-ui');
    if (name !== 'Card') return name;
    // tables in it (in a tab or more), and nothing else but what goes with tables: an Empty or Loading in their place
    // (a tab with none yet), a button or link under them (Show all)
    var bodies = list(n, '.card-body');
    var WITH = /^(Table|Compare|Empty|Loading|Button|Link|Icon Button)$/;
    var tables = bodies.length && bodies.every(function (b) {
      return b.children.length && Array.prototype.every.call(b.children, function (c) {
        return WITH.test(c.getAttribute('data-ui') || '') || c.classList.contains('d-none') || !c.matches('div, table');
      });
    }) && list(n, '[data-ui]').some(function (t) { return /^(Table|Compare)$/.test(t.getAttribute('data-ui')); });
    return tables ? 'Card Table' : name;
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
    // component (a hand-made table, a note in plain text) is an app component too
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
    if (!isShown()) {
      pill.textContent = 'Template Overlay · click to show';
      pill.classList.add('ui-inspect-pill-off');
      pill.title = 'Shows where each part of the page comes from (Settings → General → Template Overlay: Off to remove this button)';
      return;
    }
    pill.classList.remove('ui-inspect-pill-off');
    pill.title = 'Click to hide the outlines (Settings → General → Template Overlay: Off to remove this button)';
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
    s.own.forEach(function (n) { outline(n, 'App Component', 'ui-inspect-own', 'Made by the app itself, not from the parent'); });
    pill.textContent = UI.plural(s.template.length, 'parent template') + ' · ' + UI.plural(s.component.length, 'parent component') +
      ' · ' + UI.plural(s.own.length, 'app component');
  }
  /** Draws it again soon (once, however many changes come in a row). */
  function later() {
    if (!timer) timer = setTimeout(draw, 150);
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
    pill.addEventListener('click', toggle);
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

  return { isOn: isOn, isShown: isShown, toggle: toggle, set: set, scan: scan, linkOf: linkOf, refresh: function () { if (layer) draw(); } };
})();
