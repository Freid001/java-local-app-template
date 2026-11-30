// Template Overlay (Settings → General): an overlay on every page, for building an app. Each part of the page made from
// the template (its kit marks them: data-ui) is outlined and named, e.g. "Card With Table"; the parts the app made
// itself (a card, table, pop-up, button group or note with no template behind it) are outlined in red, "App's Own".
// A count sits in the bottom-left corner; click it for the list (with each one's options). Remembered in this browser.
//   Inspect.isOn()        is it on?
//   Inspect.set(on)       turn it on or off (Settings' On | Off)
//   Inspect.scan(root)    {template: [elements], own: [elements]}: what it outlines (the visible ones)
window.Inspect = (function () {
  var KEY = 'ui.inspect';
  // what an app might make by hand, and so is checked for a template behind it
  var KINDS = '.card, table, .modal, .btn-group, .alert, .toast, .list-group, .progress';
  // templates that hold other things (a card's body, a pop-up's, a box's...): what's put in them isn't theirs, except
  // their own header and footer (a card's tabs, a pop-up's buttons)
  var HOLDERS = /^(Card|Pop-up|Page Title|Top Bar|Footer|Inline|Box|Block|Empty|Grid|Tile)/;
  var CHROME = '.card-header, .card-footer, .modal-header, .modal-footer';
  var layer = null, pill = null, timer = null, observer = null;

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

  /** Is this made from the template? Marked itself, or a part of a marked piece (a table's own table, a toggle's group). */
  function fromTemplate(n) {
    var owner = n.closest('[data-ui]');
    if (!owner) return false;
    if (owner === n || !HOLDERS.test(owner.getAttribute('data-ui'))) return true;
    var chrome = n.closest(CHROME);   // a card's tabs, a pop-up's buttons: the holder's own
    return !!chrome && chrome.closest('[data-ui]') === owner;
  }

  function list(root, sel) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function scan(root) {
    return {
      template: list(root, '[data-ui]').filter(visible),
      own: list(root, KINDS).filter(function (n) { return visible(n) && !fromTemplate(n); })
    };
  }

  /** An outline round n, its name in a tab on its top-left corner. */
  function outline(n, name, cls, tip) {
    var r = n.getBoundingClientRect ? n.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    // (in a pop-up, the top bar or a notification: it stays put as the page scrolls, so its outline does too)
    var fixed = n.closest('.modal, .sticky-top, .fixed-top, .toast');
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
    layer.appendChild(box);
  }

  function draw() {
    timer = null;
    if (!layer) return;
    layer.replaceChildren();
    var s = scan();
    s.template.forEach(function (n) {
      var opts = n.getAttribute('data-ui-opts');
      outline(n, n.getAttribute('data-ui'), 'ui-inspect-tpl', opts ? 'Options: ' + opts : null);
    });
    s.own.forEach(function (n) { outline(n, 'App\'s Own', 'ui-inspect-own', 'Made by the app, not from a template'); });
    pill.textContent = UI.plural(s.template.length, 'template') + ' · ' + s.own.length + ' app\'s own';
  }
  /** Draws it again soon (once, however many changes come in a row). */
  function later() {
    if (!timer) timer = setTimeout(draw, 150);
  }

  /** The list behind the count: each template on the page (how many, and the options used), then the app's own. */
  function details() {
    var s = scan(), counts = {}, opts = {};
    s.template.forEach(function (n) {
      var name = n.getAttribute('data-ui');
      counts[name] = (counts[name] || 0) + 1;
      (n.getAttribute('data-ui-opts') || '').split(', ').filter(Boolean).forEach(function (o) {
        opts[name] = opts[name] || {};
        opts[name][o] = true;
      });
    });
    var rows = Object.keys(counts).sort().map(function (name) {
      return { name: name, count: counts[name], opts: Object.keys(opts[name] || {}).join(', ') || '–' };
    });
    var own = {};
    s.own.forEach(function (n) {
      var what = n.matches('.card') ? 'Card' : n.matches('table') ? 'Table' : n.matches('.modal') ? 'Pop-up'
        : n.matches('.btn-group') ? 'Button group' : n.matches('.alert') ? 'Note' : n.matches('.toast') ? 'Notification'
        : n.matches('.progress') ? 'Progress bar' : 'List';
      own[what] = (own[what] || 0) + 1;
    });
    UI.modal({ ui: 'Pop-up: Templates on This Page', title: 'Templates on This Page', size: 'lg', body: [
      UI.table({ columns: [{ key: 'name', label: 'Template' }, { key: 'count', label: 'On this page', align: 'end' },
        { key: 'opts', label: 'Options used', sort: false }], rows: rows }),
      UI.heading('App\'s Own'),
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
    pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'ui-inspect-pill';
    pill.setAttribute('data-inspect', '');
    pill.title = 'Template Overlay is on (Settings → General): click for the list';
    pill.addEventListener('click', details);
    document.body.append(layer, pill);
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
    layer.remove(); pill.remove();
    layer = pill = observer = null;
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
