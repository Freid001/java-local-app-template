// The UI kit, part: Pop-ups: Basic (modal), Details, Profile, Confirmation; and what they hold: boxes, figures, columns, a picture.
// Loaded after ui.js (the kit's core: UI.el, UI.define), as every part; ui.js lists the whole kit.
(function (UI) {
  var el = UI._core.el, fill = UI._core.fill;
  // (the kit's pieces from its other parts, called as they're defined)
  function badge() { return UI.badge.apply(this, arguments); }
  function block() { return UI.block.apply(this, arguments); }
  function button() { return UI.button.apply(this, arguments); }
  function empty() { return UI.empty.apply(this, arguments); }
  function grid() { return UI.grid.apply(this, arguments); }
  function link() { return UI.link.apply(this, arguments); }
  function loading() { return UI.loading.apply(this, arguments); }
  function rows() { return UI.rows.apply(this, arguments); }
  function stat() { return UI.stat.apply(this, arguments); }
  function text() { return UI.text.apply(this, arguments); }
  function tiles() { return UI.tiles.apply(this, arguments); }
  // ---------------------------------------------------------------- pop-ups

  /** A bordered box (the pop-ups' boxes, side by side): its name (a muted note beside it, e.g. a cost), then muted bullets. */
  function box(title, items, link, note) {
    var d = el('div', 'border rounded px-2 py-1 h-100 small');
    var name = el('div', 'fw-semibold text-body');
    name.appendChild(el('span', 'ui-title', title));
    if (note) name.appendChild(el('span', 'text-muted small fw-normal ms-1 ui-box-note', note));
    d.appendChild(name);
    var ul = el('ul', 'mb-1 ps-3 text-muted');
    (items || []).forEach(function (t) { ul.appendChild(el('li', null, t)); });
    if (link) { var li = el('li'); li.appendChild(link); ul.appendChild(li); }
    d.appendChild(ul);
    return d;
  }
  /** Boxes side by side (two to a row). */
  function boxes(list) {
    var row = el('div', 'row g-2');
    list.forEach(function (b) { var col = el('div', 'col-md-6'); col.appendChild(b); row.appendChild(col); });
    return row;
  }

  /** A box of figures: its name, then [label, value, badge] rows (badge: [text, kind, tip on hover], or nothing). */
  function figures(title, list) {
    var d = el('div', 'border rounded px-2 pt-1 ui-figures');
    d.appendChild(el('div', 'small fw-semibold mb-1 ui-title', title));
    var t = el('table', 'table table-sm mb-1'), tb = el('tbody');
    list.forEach(function (r) {
      var tr = el('tr');
      tr.appendChild(el('td', 'text-muted text-nowrap', r[0]));
      tr.appendChild(el('td', 'text-end fw-semibold text-nowrap', r[1] == null ? '' : String(r[1])));
      var td = el('td', 'text-end');
      if (r[2]) { var b = badge(r[2][0], r[2][1]); if (r[2][2]) b.title = r[2][2]; td.appendChild(b); }
      tr.appendChild(td);
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    d.appendChild(t);
    return d;
  }
  /** Boxes packed in columns (a short one under a long one), so a lot fits without much scrolling. */
  function columns(list) {
    var grid = el('div', 'ui-columns');
    list.forEach(function (x) { var c = el('div', 'mb-2 ui-column'); c.appendChild(x); grid.appendChild(c); });
    return grid;
  }
  /** A round picture, or the initials in a circle when there's none (or it doesn't load). */
  function avatar(image, initials) {
    var circle = el('div', 'ui-avatar rounded-circle border d-flex align-items-center justify-content-center fw-semibold fs-4 flex-shrink-0',
      image ? null : initials);
    if (image) {
      var img = el('img', 'rounded-circle');
      img.src = image;
      img.alt = '';
      img.referrerPolicy = 'no-referrer';   // (some picture servers refuse a request from another site)
      img.addEventListener('error', function () { circle.replaceChildren(document.createTextNode(initials || '')); });
      circle.appendChild(img);
    }
    return circle;
  }

  /**
   * A profile pop-up for one person or thing (a player, a team, a project...): at the top a picture or initials, the name (the
   * title), a line under it, badges and facts ([[label, value]]: e.g. Owner You); then stat tiles ([[label, value, note, kind]]); then
   * boxes of figures ({title, rows}) packed in columns, or tabs of them ([[label, content]]); body: anything else, under
   * them. Returns the modal.
   */
  function profile(opts) {
    var top = el('div', 'd-flex align-items-center gap-3 mb-3 ui-details-head');
    top.appendChild(avatar(opts.image, opts.initials || (opts.title || '').split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase()));
    var own = function (n, kind) { n.setAttribute('data-ui-part', kind || 'text'); return n; };   // the template's own (Template Overlay)
    own(top, 'wrap');
    var who = own(el('div'), 'wrap');
    if (opts.subtitle) who.appendChild(own(el('div', 'text-muted', opts.subtitle)));
    if (opts.badges && opts.badges.length) {
      var bs = own(el('div', 'd-flex flex-wrap gap-1 mt-1'), 'wrap');
      opts.badges.forEach(function (b) { bs.appendChild(badge(b[0], b[1])); });
      who.appendChild(bs);
    }
    if (opts.facts && opts.facts.length) {
      var fs = own(el('div', 'd-flex flex-wrap gap-3 mt-1 small'));
      opts.facts.forEach(function (f) {
        var s = el('span');
        s.append(el('span', 'text-muted', f[0] + ' '), el('span', 'fw-semibold', String(f[1])));
        fs.appendChild(s);
      });
      who.appendChild(fs);
    }
    top.appendChild(who);
    var body = [top];
    if (opts.stats && opts.stats.length) {
      var row = own(el('div', 'row g-2 mb-2'), 'wrap');
      opts.stats.forEach(function (st) { var c = own(el('div', 'col'), 'wrap'); c.appendChild(stat(st[0], st[1], st[2], st[3])); row.appendChild(c); });
      body.push(row);
    }
    var packed = function (sections) { return columns(sections.map(function (sec) { return figures(sec.title, sec.rows); })); };
    if (opts.tabs && opts.tabs.length) {
      var id = 'details' + Math.random().toString(36).slice(2, 8);
      var pills = own(el('ul', 'nav nav-pills small mb-2 ui-body-tabs')), panes = own(el('div', 'tab-content'), 'wrap');
      opts.tabs.forEach(function (t, i) {
        var li = el('li', 'nav-item');
        var b = el('button', 'nav-link py-0 px-2' + (i === 0 ? ' active' : ''), t[0]);
        b.type = 'button';
        b.setAttribute('data-bs-toggle', 'pill');
        b.setAttribute('data-bs-target', '#' + id + i);
        li.appendChild(b);
        pills.appendChild(li);
        var pane = el('div', 'tab-pane fade' + (i === 0 ? ' show active' : ''));
        pane.id = id + i;
        fill(pane, Array.isArray(t[1]) && t[1].length && t[1][0] && t[1][0].rows ? packed(t[1]) : t[1]);
        panes.appendChild(pane);
      });
      body.push(pills, panes);
    } else if (opts.sections) {
      body.push(packed(opts.sections));
    }
    if (opts.body) body.push(opts.body);
    return modal({ ui: 'Pop-up: Profile', title: opts.title, size: 'xl', body: body, buttons: opts.buttons });   // (wide: its figures side by side)
  }

  /**
   * A details pop-up for one record of anything (an order, an entry, a file...): its title, its facts as rows ([[label,
   * value]]: a bold label, its value), a note under them, and anything else (body) under that. Simpler than a Profile:
   * no picture, badges or figures. Returns the modal.
   */
  function details(opts) {
    var body = [];
    var value = function (v) { return v == null ? '–' : (v.nodeType ? v : String(v)); };
    if (opts.facts && opts.facts.length) {
      // view: 'list' (the default: a row each, a bold label and its value) or 'grid' (a Stat Tile each, side by side)
      body.push(opts.view === 'grid' ? grid(opts.facts.map(function (f) { return stat(f[0], value(f[1])); }), 9)
        : rows(opts.facts.map(function (f) { return [f[0], value(f[1])]; })));
    }
    if (opts.note) { var nt = el('div', 'text-muted small mt-2', opts.note); nt.setAttribute('data-ui-part', 'text'); body.push(nt); }   // (the template's own)
    if (opts.body) body.push(opts.body);
    return modal({ ui: 'Pop-up: Details', title: opts.title, body: body, buttons: opts.buttons });
  }

  /**
   * A pop-up made on the spot (and removed once closed): title, body (an element, text or a list; a long one scrolls
   * inside; opened from another pop-up, that one steps aside and comes back when this one closes) and buttons ([{label, kind, onClick (return false to keep it open)}]; Close if
   * none). note: muted text (or a link) on the footer's left. size: 'lg' for a wide one, 'xl' wider. load: () => promise of its body (the
   * loading bar under the title until it's there, as a card's). Returns {el, body, close, buttons, loading(done)}.
   */
  var shownModals = [];   // the kit's pop-ups showing (or stepped aside for one opened from them), newest last
  function modal(opts) {
    var m = el('div', 'modal fade');
    m.setAttribute('data-ui', opts.ui || 'Pop-up: Basic');   // which template it is (Template Overlay)
    m.tabIndex = -1;
    m.setAttribute('aria-hidden', 'true');
    var dialog = el('div', 'modal-dialog modal-dialog-centered modal-dialog-scrollable' + (opts.size === 'lg' ? ' modal-lg' : opts.size === 'xl' ? ' modal-xl' : ''));
    var content = el('div', 'modal-content');
    var head = el('div', 'modal-header');
    head.appendChild(el('h2', 'modal-title h5 ui-title', opts.title));
    var x = el('button', 'btn-close');
    x.type = 'button';
    x.setAttribute('data-bs-dismiss', 'modal');
    x.setAttribute('aria-label', 'Close');
    head.appendChild(x);
    // a loading bar under the title, as a card's (not a spinner): .loading() slides, .loading([2, 5]) fills,
    // .loading(false) hides it; load: () => promise of the body: the bar until it's there
    var bar = el('div', 'ui-card-bar d-none'), fillBar = el('div', 'ui-card-bar-fill');
    bar.appendChild(fillBar);
    head.appendChild(bar);
    var loadingBar = function (done) {
      bar.classList.toggle('d-none', done === false);
      var known = typeof done === 'number' || Array.isArray(done);
      bar.classList.toggle('ui-card-bar-unknown', done !== false && !known);
      fillBar.style.width = known ? Math.round(100 * Math.min(1, Array.isArray(done) ? done[0] / done[1] : done)) + '%' : '';
    };
    var body = fill(el('div', 'modal-body small'), opts.body);
    var foot = el('div', 'modal-footer');
    if (opts.note) foot.appendChild(fill(el('span', 'small text-muted me-auto ui-modal-note'), opts.note));
    content.append(head, body);
    // a form's buttons (UI.form) go in the footer, where every pop-up's are
    var formButtons = body.querySelector('.ui-form-buttons');
    if (formButtons) { formButtons.classList.remove('mt-3'); foot.appendChild(formButtons); }
    if (!opts.buttons || opts.buttons.length || formButtons) content.appendChild(foot);   // (buttons: []: none of its own)
    dialog.appendChild(content);
    m.appendChild(dialog);
    document.body.appendChild(m);
    var bs = bootstrap.Modal.getOrCreateInstance(m);
    function close() { bs.hide(); }
    var made = [];
    (opts.buttons || [{ label: 'Close', kind: 'secondary' }]).forEach(function (b) {
      var btn = button(b.label, { kind: b.kind || 'theme', disabled: b.disabled });
      btn.addEventListener('click', function () {
        if (b.onClick && b.onClick(btn) === false) return;
        close();
      });
      if (b.id) btn.id = b.id;
      foot.appendChild(btn);
      made.push(btn);
    });
    var me = { el: m, bs: bs, aside: false };
    var under = shownModals.length ? shownModals[shownModals.length - 1] : null;
    m.addEventListener('hidden.bs.modal', function () {
      if (me.aside || shownModals.indexOf(me) < 0) return;   // stepped aside for a pop-up opened from it: back when that one closes
      shownModals.splice(shownModals.indexOf(me), 1);
      if (opts.onClose) opts.onClose();
      m.remove();
      if (under && under.aside) { under.aside = false; under.bs.show(); }
    });
    shownModals.push(me);
    if (under) {   // one pop-up at a time: the one under it hides first, then this one shows
      under.aside = true;
      var waiting = true;
      under.el.addEventListener('hidden.bs.modal', function () { if (waiting) { waiting = false; bs.show(); } });
      under.bs.hide();
    } else {
      bs.show();
    }
    if (opts.load) {
      loadingBar();
      Promise.resolve(opts.load()).then(function (c) { body.replaceChildren(); fill(body, c); loadingBar(false); },
        function () { body.replaceChildren(empty('Couldn\'t load it', 'Close it and try again.')); loadingBar(false); });
    }
    return { el: m, body: body, close: close, buttons: made, loading: function (done) { loadingBar(done); } };
  }

  /**
   * Asks first, in a pop-up: what it uses on top (top: e.g. an API's UI.usage box), its block (kind info, or danger:
   * {points or text}), boxes side by side (UI.box), Cancel and the OK button (labelled as the page's button).
   * typeToConfirm: a word to type before OK works (e.g. DELETE). ready: a promise: OK is off until it resolves true
   * (e.g. once the cost is known and there's something to do). note: muted text or a link on the footer's left.
   * Resolves true once OK is pressed, false if it's closed.
   */
  function confirm(opts) {
    return new Promise(function (resolve) {
      var done = false;
      var parts = [];
      if (opts.top) parts.push(opts.top);
      if (opts.block) parts.push(block(opts.danger ? 'danger' : 'info', null, opts.block));
      if (opts.boxes) parts.push(boxes(opts.boxes));
      if (opts.extra) parts.push(opts.extra);   // anything else under them (e.g. an app's own boxes)
      var typed = null;
      if (opts.typeToConfirm) {
        var label = el('label', 'form-label mb-1 mt-2');
        label.append(document.createTextNode('Type '), el('span', 'fw-semibold', opts.typeToConfirm), document.createTextNode(' to confirm'));
        typed = el('input', 'form-control form-control-sm');
        typed.autocomplete = 'off';
        parts.push(label, typed);
      }
      var okButton = null;
      var m = modal({ ui: opts.danger ? 'Pop-up: Danger Confirmation' : 'Pop-up: Confirmation', title: opts.title, size: opts.size, note: opts.note, body: parts, onClose: function () { if (!done) resolve(false); }, buttons: [
        { label: 'Cancel', kind: 'secondary' },
        { label: opts.ok || 'OK', kind: opts.danger ? 'danger' : 'theme', disabled: !!typed || !!opts.ready,
          onClick: function () { done = true; resolve(true); } }
      ] });
      okButton = m.buttons[1];
      if (typed) typed.addEventListener('input', function () { okButton.disabled = typed.value.trim() !== opts.typeToConfirm; });
      if (opts.ready) opts.ready.then(function (yes) { okButton.disabled = !yes; }, function () { okButton.disabled = true; });
    });
  }


  UI.define({ avatar: avatar, box: box, boxes: boxes, columns: columns, confirm: confirm, details: details, figures: figures, modal: modal, profile: profile });
  // the kit's own pieces, as it uses them inside each other, name themselves too (Template Overlay)
  avatar = UI.avatar; box = UI.box; boxes = UI.boxes; columns = UI.columns; figures = UI.figures;
})(window.UI);
