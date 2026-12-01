// The UI kit, part: Layout: the page title, cards (title, tabs, bars, footer), the timeline, tiles in a grid, the carousel, forms, sub-headings and text.
// Loaded after ui.js (the kit's core: UI.el, UI.define), as every part; ui.js lists the whole kit.
(function (UI) {
  var el = UI._core.el, fill = UI._core.fill, icon = UI._core.icon, mark = UI._core.mark;
  // (the kit's pieces from its other parts, called as they're defined)
  function box() { return UI.box.apply(this, arguments); }
  function button() { return UI.button.apply(this, arguments); }
  function iconButton() { return UI.iconButton.apply(this, arguments); }
  function link() { return UI.link.apply(this, arguments); }
  function rows() { return UI.rows.apply(this, arguments); }
  function search() { return UI.search.apply(this, arguments); }
  function text() { return UI.text.apply(this, arguments); }
  function tiles() { return UI.tiles.apply(this, arguments); }
  // ---------------------------------------------------------------- layout

  /**
   * A timeline (like the betting app's commentary): one thin line per thing that happened, newest on top, its left edge
   * coloured by kind (success, info, warning, danger, theme, muted). Items: {time, text, detail, initials, kind, flash}.
   * opts.live: the newest line has a blinking dot. .add(item) puts a new one on top: it slides in, glows in the
   * theme's colour with a NEW label (and flashes three times with flash: true); in a tab that isn't open, that waits
   * until it's opened. Returns the list.
   */
  function timeline(items, opts) {
    opts = opts || {};
    var list = el('div', 'ui-feed');
    function line(it) {
      var row = el('div', 'ui-feed-line' + (it.kind ? ' ui-feed-' + it.kind : ''));
      row.appendChild(el('span', 'ui-feed-time', it.time || ''));
      if (it.initials) row.appendChild(el('span', 'ui-feed-face', it.initials));
      var what = el('span', 'ui-feed-text', it.text);
      if (it.detail) { what.appendChild(el('span', 'ui-feed-detail', ' · ')); what.appendChild(el('span', 'ui-feed-detail', it.detail)); }
      row.appendChild(what);
      return row;
    }
    function latest() {
      list.querySelectorAll('.ui-feed-latest').forEach(function (r) { r.classList.remove('ui-feed-latest'); });
      if (opts.live && list.firstElementChild) list.firstElementChild.classList.add('ui-feed-latest');
    }
    (items || []).forEach(function (it) { list.appendChild(line(it)); });
    latest();
    /** Live or not (e.g. paused): the newest line's blinking dot on or off. */
    list.live = function (on) { opts.live = !!on; latest(); return list; };
    list.add = function (it) {
      var row = line(it);
      row.classList.add('ui-new');
      if (it.flash) row.classList.add('ui-flash');
      row.appendChild(el('span', 'ui-new-pill', 'NEW'));
      // done after 5 seconds on screen (with the +N): in a tab that isn't open it waits until it's opened; paused or
      // not, it clears
      var seenMs = 0, check = setInterval(function () {
        if (row.offsetParent === null) return;   // not on screen
        seenMs += 250;
        if (seenMs < 5000) return;
        clearInterval(check);
        row.classList.remove('ui-new', 'ui-flash');
        var p = row.querySelector('.ui-new-pill');
        if (p) p.remove();
      }, 250);
      list.prepend(row);
      latest();
      return row;
    };
    return list;
  }

  /** "just now", "12 seconds ago", "3 minutes ago", "2 hours ago". */
  function ago(ms) {
    var secs = Math.max(0, Math.round(ms / 1000));
    if (secs < 5) return 'just now';
    if (secs < 60) return secs + ' seconds ago';
    var mins = Math.floor(secs / 60);
    if (mins < 60) return mins === 1 ? '1 minute ago' : mins + ' minutes ago';
    var hours = Math.floor(mins / 60);
    return hours === 1 ? '1 hour ago' : hours + ' hours ago';
  }

  /**
   * A form to add or edit a record: its fields as Settings-style rows (a bold name on the left), Save and Cancel under
   * them. fields: [{key, label, type: 'text' | 'money' | 'number' | 'date' | 'select', options: [[value, label]],
   * required, placeholder, note}]. Save checks first: a missing field says "Needed.", a money or number field that isn't
   * one says "A number, please." (and nothing's saved); then onSave(values) (a promise: Save is busy until it's done).
   * Cancel: onCancel, or back to how it started. Returns the form, with .values(), .fill(values) and .reset().
   */
  function form(opts) {
    var f = el('form', 'ui-form');
    f.noValidate = true;
    var start = Object.assign({}, opts.values || {}), boxes = {}, errors = {};
    var list = opts.fields.map(function (fd) {
      var box;
      if (fd.type === 'select') {
        box = el('select', 'form-select form-select-sm w-auto');
        (fd.options || []).forEach(function (o) { var op = el('option', null, o[1]); op.value = o[0]; box.appendChild(op); });
      } else {
        box = el('input', 'form-control form-control-sm');
        box.type = fd.type === 'date' ? 'date' : 'text';
        if (fd.type === 'money' || fd.type === 'number') box.inputMode = 'decimal';
        if (fd.placeholder) box.placeholder = fd.placeholder;
      }
      box.name = fd.key;
      box.id = 'form-' + fd.key + '-' + Math.random().toString(36).slice(2, 7);
      box.addEventListener('input', function () { check(fd, true); });
      boxes[fd.key] = box;
      var control = box;
      if (fd.type === 'money') {
        control = el('div', 'input-group input-group-sm ui-number');
        control.append(el('span', 'input-group-text', '£'), box);
      }
      var err = el('div', 'small text-danger mt-1 d-none');
      errors[fd.key] = err;
      // each field says which input it is (Template Overlay), as the kit's own inputs do
      mark(control, fd.type === 'select' ? 'Select' : fd.type === 'date' ? 'Date Input' : fd.type === 'money' || fd.type === 'number' ? 'Number Input' : 'Text Input');
      var cell = [control, err];
      if (fd.note) cell.push(el('div', 'text-muted small mt-1', fd.note));
      var label = el('label', null, fd.label + (fd.required ? '' : ' (optional)'));
      label.htmlFor = box.id;
      return [label, cell];
    });
    f.appendChild(rows(list));
    /** "Needed." / "A number, please." under a field, or nothing; quiet: only clears (while typing). */
    function check(fd, quiet) {
      var v = boxes[fd.key].value.trim(), msg = '';
      if (fd.required && !v) msg = 'Needed.';
      else if (v && (fd.type === 'money' || fd.type === 'number') && isNaN(Number(v.replace(/,/g, '')))) msg = 'A number, please.';
      if (quiet && msg) return true;
      boxes[fd.key].classList.toggle('is-invalid', !!msg);
      errors[fd.key].textContent = msg;
      errors[fd.key].classList.toggle('d-none', !msg);
      return !msg;
    }
    f.values = function () {
      var out = {};
      opts.fields.forEach(function (fd) {
        var v = boxes[fd.key].value.trim();
        out[fd.key] = (fd.type === 'money' || fd.type === 'number') && v ? Number(v.replace(/,/g, '')) : v;
      });
      return out;
    };
    f.fill = function (values) {
      opts.fields.forEach(function (fd) {
        var v = (values || {})[fd.key];
        boxes[fd.key].value = v == null ? (fd.type === 'select' && fd.options && fd.options[0] ? fd.options[0][0] : '') :
          fd.type === 'money' ? Number(v).toFixed(2) : String(v);
        boxes[fd.key].classList.remove('is-invalid');
        errors[fd.key].classList.add('d-none');
      });
      return f;
    };
    f.reset = function () { return f.fill(start); };
    var save = button(opts.saveLabel || 'Save', { onClick: function () {
      var ok = opts.fields.map(function (fd) { return check(fd); }).every(Boolean);
      if (!ok) return;
      return Promise.resolve(opts.onSave ? opts.onSave(f.values()) : null);
    } });
    var cancel = button('Cancel', { kind: 'secondary', onClick: function () { if (opts.onCancel) opts.onCancel(); else f.reset(); } });
    // as every pop-up's: on the right, Cancel first, the main action last (in a pop-up: moved into its footer)
    var bar = el('div', 'd-flex justify-content-end gap-2 mt-3 ui-form-buttons');
    bar.append(cancel, save);
    f.appendChild(bar);
    f.addEventListener('submit', function (e) { e.preventDefault(); save.click(); });   // Enter in a box: Save
    f.save = save;
    return f.fill(start);
  }

  /**
   * A tile: a bordered box (a coloured block with kind: success, warning, danger, info) with its name, a short note, and
   * its button(s) at the bottom, so tiles side by side line up. opts: {title, note, kind, buttons}.
   */
  function tile(opts) {
    var d = el('div', (opts.kind ? 'alert alert-' + opts.kind + ' mb-0' : 'border rounded') + ' px-3 py-2 h-100 d-flex flex-column ui-tile-box');
    if (opts.kind) d.setAttribute('data-bs-theme', 'light');   // a coloured tile: as in light mode (as UI.block)
    d.appendChild(el('div', 'fw-semibold ui-title mb-1', opts.title));
    if (opts.note) d.appendChild(fill(el('div', opts.kind ? null : 'text-muted'), opts.note));
    if (opts.buttons) {
      var bottom = el('div', 'mt-auto pt-3 d-flex flex-wrap gap-2');
      fill(bottom, opts.buttons);
      d.appendChild(bottom);
    }
    return d;
  }
  /** Tiles in a grid: as many to a row as fit (each at least minRem wide, 12 by default), all the same height. */
  function grid(tiles, minRem) {
    var g = el('div', 'ui-grid');
    g.style.gridTemplateColumns = 'repeat(auto-fill, minmax(' + (minRem || 12) + 'rem, 1fr))';
    tiles.forEach(function (t) { g.appendChild(t && t.nodeType ? t : tile(t)); });
    return g;
  }

  /**
   * Tiles as a carousel: one at a time, the next every few seconds (every: ms, 8000 by default), a thin bar filling
   * until then, ‹ › and "2 / 5" under it, held while the mouse is over it. .go(i) shows one; .stop() stops it turning.
   * opts.onStep(fraction, carousel): something else shows how long until the next (a card's bar under its header:
   * Card Grid does that), so it has no bar of its own.
   */
  function carousel(tiles, opts) {
    opts = opts || {};
    var box = el('div', 'ui-carousel'), slides = el('div', 'ui-carousel-slides'), at = 0, timer = null, held = false;
    var every = opts.every || 8000, STEPS = 50, gone = 0, turns = tiles.length > 1 && opts.every !== 0;
    var items = tiles.map(function (t) {
      var s = el('div', 'ui-carousel-slide');
      s.appendChild(t && t.nodeType ? t : tile(t));
      slides.appendChild(s);
      return s;
    });
    var track = el('div', 'ui-carousel-timer'), fill = el('div', 'ui-carousel-fill');   // how long until the next
    track.appendChild(fill);
    var bar = el('div', 'd-flex align-items-center justify-content-center gap-2 mt-1 small text-muted');
    var count = el('span', 'ui-carousel-count');
    var prev = iconButton('chevron-left', 'Previous', function () { go(at - 1); });
    var next = iconButton('chevron-right', 'Next', function () { go(at + 1); });
    bar.append(prev, count, next);
    box.append(slides, track, bar);
    function step(fraction) {
      fill.style.width = Math.min(100, fraction * 100) + '%';
      if (opts.onStep) opts.onStep(Math.min(1, fraction), box);
    }
    function go(i) {
      if (!items.length) return;
      at = (i + items.length) % items.length;
      items.forEach(function (s, k) { s.classList.toggle('d-none', k !== at); });
      count.textContent = (at + 1) + ' / ' + items.length;
      gone = 0;
      if (turns) step(0);
    }
    box.addEventListener('mouseenter', function () { held = true; });
    box.addEventListener('mouseleave', function () { held = false; });
    if (turns) timer = setInterval(function () {   // a step at a time, so the bar holds where it is while held
      if (held) return;
      gone++;
      step(gone / STEPS);
      if (gone >= STEPS) go(at + 1);
    }, every / STEPS);
    if (items.length < 2) bar.classList.add('d-none');
    if (!turns || opts.onStep) track.classList.add('d-none');
    go(0);
    box.go = go;
    box.stop = function () { clearInterval(timer); track.classList.add('d-none'); };
    return box;
  }

  function headButton(name, title, onClick) {
    var b = el('button', 'btn btn-sm ui-head-btn');
    b.type = 'button';
    b.title = title;
    b.setAttribute('aria-label', title);
    b.appendChild(icon(name));
    if (onClick) b.addEventListener('click', onClick);
    b.set = function (n, t) { b.replaceChildren(icon(n)); b.title = t; b.setAttribute('aria-label', t); return b; };
    return b;
  }

  /** Pieces side by side on a line (wrapping if they need to), a little space between them. */
  function inline(list) { return fill(el('div', 'd-flex flex-wrap align-items-center gap-2'), list); }

  /** A sub-heading inside a card (or pop-up), splitting it into parts. */
  function heading(text) { return el('div', 'fw-semibold mt-3 mb-1 ui-title ui-heading', text); }
  /** Text: a part's content under its sub-heading (a Card's parts are Heading + Text), or any short passage. */
  function para(content) { return fill(el('div', 'ui-text'), content); }

  /** The page's title, its buttons on the right. */
  function page(title, buttons) {
    var head = el('div', 'd-flex align-items-center flex-wrap gap-2 mb-3 page-head');
    head.appendChild(el('h1', 'h3 mb-0 me-auto ui-title', title));
    var bar = el('div', 'd-flex flex-wrap gap-2');
    fill(bar, buttons || []);
    head.appendChild(bar);
    return head;
  }

  /** A tab's +N: lit 4 seconds then a 1-second fade, gone with the new lines' glow and NEW label (all 5 seconds). */
  function fadeCount(n) {
    n.style.animation = 'uiPop .4s ease-out both, uiPill 5s ease-out forwards';
    n.timer = setTimeout(function () { n.remove(); }, 5000);
  }

  /**
   * A card: its title in the theme-coloured header (tabs on the right: [[id, label, body], ...], each showing its body),
   * its body and its footer. The footer is usually small and muted: when it was updated on the left (updated: text, e.g.
   * "Updated 2 minutes ago") and where it's from on the right (source: [name, url], several [[name, url], ...], or text).
   * footer: anything else.
   * opts: {title, tabs, body, footer, updated, source, note (muted text on the header's right)}.
   */
  function card(opts) {
    /** content into box; with opts.image, a square picture on its right, in a border (image: url or [url, description]). */
    function withImage(box, content) {
      if (!opts.image) return fill(box, content);
      var row = el('div', 'd-flex gap-3 align-items-start');   // (inside it: a tab pane hides itself with display)
      var img = el('img', 'img-thumbnail ui-card-img');
      img.src = Array.isArray(opts.image) ? opts.image[0] : opts.image;
      img.alt = Array.isArray(opts.image) ? opts.image[1] : '';
      var holds = fill(el('div', 'flex-grow-1'), content);
      holds.setAttribute('data-ui-part', 'wrap');   // the card's own (Template Overlay looks inside it)
      img.setAttribute('data-ui-part', 'text');
      row.append(holds, img);
      box.appendChild(row);
      box.uiContent = holds;   // where its content goes (a tab that loads replaces just this: the picture stays)
      return box;
    }
    var c = el('div', 'card shadow-sm mb-3');
    var head = el('div', 'card-header py-2 d-flex align-items-center flex-wrap gap-2');
    head.appendChild(el('span', 'fw-semibold ui-title', opts.title));
    if (opts.actions) fill(head, opts.actions);   // small icons next to the title (UI.headButton: e.g. Pause / Play)
    head.appendChild(el('span', 'me-auto'));
    if (opts.note) head.appendChild(el('span', 'small text-muted', opts.note));
    if (opts.search) {
      var find = search(opts.search[0], opts.search[1]);
      find.classList.add('ui-card-search');
      head.appendChild(find);
      c.search = find.input;
    }
    c.appendChild(head);
    // a loading bar under the header: c.loading() slides (not known how long), c.loading(0.4) or ([2, 5]) fills,
    // c.loading(false) hides it
    // (both lie over the header's bottom edge: showing or hiding them never moves what's under it)
    var bar = el('div', 'ui-card-bar d-none'), fillBar = el('div', 'ui-card-bar-fill');
    bar.appendChild(fillBar);
    head.appendChild(bar);
    var nextBar = el('div', 'ui-card-bar ui-card-bar-next d-none'), nextFill = el('div', 'ui-card-bar-fill');   // (nextRefresh)
    nextBar.appendChild(nextFill);
    head.appendChild(nextBar);
    /** The countdown's fill: it grows smoothly, but starts again at once (no shrinking back, which looks like a bounce). */
    var nextAt = 0;
    function nextWidth(pct) {
      nextFill.style.transition = pct < nextAt ? 'none' : '';
      nextFill.style.width = pct + '%';
      nextAt = pct;
    }
    c.loading = function (done) {
      bar.classList.toggle('d-none', done === false);
      var known = typeof done === 'number' || Array.isArray(done);
      bar.classList.toggle('ui-card-bar-unknown', done !== false && !known);
      fillBar.style.width = known ? Math.round(100 * Math.min(1, Array.isArray(done) ? done[0] / done[1] : done)) + '%' : '';
      return c;
    };
    if (opts.tabs) {
      var pills = el('ul', 'nav nav-pills small');
      pills.setAttribute('role', 'tablist');
      var panes = el('div', 'tab-content'), tabButtons = {};
      opts.tabs.forEach(function (t, i) {
        var li = el('li', 'nav-item');
        var b = el('button', 'nav-link py-0 px-2' + (i === 0 ? ' active' : ''), t[1]);
        b.type = 'button';
        b.setAttribute('data-bs-toggle', 'tab');
        b.setAttribute('data-bs-target', '#' + t[0]);
        if (t[3]) b.addEventListener('click', function () { t[3](pane); });   // on opening: e.g. load its content
        b.addEventListener('click', function () {   // opened: its +N goes with the new lines' glow
          var n = b.querySelector('.ui-tab-count');
          if (n) { clearTimeout(n.timer); fadeCount(n); }
        });
        tabButtons[t[0]] = b;
        li.appendChild(b);
        pills.appendChild(li);
        var pane = el('div', 'card-body small tab-pane fade' + (i === 0 ? ' show active' : ''));
        pane.id = t[0];
        if (t[4]) fill(pane, t[2]); else withImage(pane, t[2]);   // the card's picture beside each tab's content (t[4]: not this one, e.g. a stream: the full width)
        panes.appendChild(pane);
      });
      head.appendChild(pills);
      c.appendChild(panes);
      // remember: a key: the tab picked last is opened again next time (this browser)
      if (opts.remember) {
        var opened = null;
        try { opened = localStorage.getItem(opts.remember); } catch (e) { /* not remembered */ }
        opts.tabs.forEach(function (t) {
          var b = tabButtons[t[0]];
          b.addEventListener('click', function () { try { localStorage.setItem(opts.remember, t[1]); } catch (e) { /* not remembered */ } });
          if (opened !== null && t[1] === opened) {   // open it now (as a click would, without loading anything twice)
            Array.prototype.forEach.call(pills.querySelectorAll('.nav-link'), function (x) { x.classList.toggle('active', x === b); });
            Array.prototype.forEach.call(panes.children, function (p) { var on = p.id === t[0]; p.classList.toggle('show', on); p.classList.toggle('active', on); });
          }
        });
      }
      /**
       * Something new in a tab (the betting app's +N): on the open tab it shows for 4 seconds; on one that isn't, it
       * adds up until the tab is opened, then goes 4 seconds later.
       */
      c.bump = function (id, by) {
        var b = tabButtons[id];
        if (!b) return c;
        var n = b.querySelector('.ui-tab-count'), open = b.classList.contains('active');
        if (!n || open) {
          if (n) n.remove();
          n = el('span', 'ui-tab-count ms-1'); n.count = 0; b.appendChild(n);
        }
        n.count += by || 1;
        n.textContent = '+' + n.count;
        clearTimeout(n.timer);
        if (open) fadeCount(n);
        return c;
      };
    } else {
      var cardBody = el('div', 'card-body small');
      withImage(cardBody, opts.body);
      c.appendChild(cardBody);
    }
    if (opts.updated || opts.source) {
      var foot = el('div', 'card-footer bg-transparent py-1 small text-muted d-flex justify-content-between gap-2');
      foot.setAttribute('data-ui', 'Footer: Updated & Source');   // the footer template, built in (Template Overlay)
      foot.appendChild(el('span', null, opts.updated || ''));
      var src = el('span');
      if (opts.source) {   // [name, url], or several: [[name, url], ...] (joined with ·), or text
        src.appendChild(document.createTextNode('Source: '));
        var many = Array.isArray(opts.source) && Array.isArray(opts.source[0]) ? opts.source : [opts.source];
        many.forEach(function (one, i) {
          if (i) src.appendChild(document.createTextNode(' · '));
          src.appendChild(Array.isArray(one) ? link(one[0], one[1], { external: true }) : document.createTextNode(one));
        });
      }
      foot.appendChild(src);
      c.appendChild(foot);
    }
    if (opts.footer) c.appendChild(fill(el('div', 'card-footer bg-transparent small'), opts.footer));
    /** When it was last updated (a date, or now): the footer says "Updated 12 seconds ago", and keeps counting. */
    c.updatedAt = function (when) {
      var at = when ? new Date(when).getTime() : Date.now(), span = c.querySelector('.card-footer span');
      if (!span) return c;
      clearInterval(c._ago);
      var tick = function () { span.textContent = 'Updated ' + ago(Date.now() - at); };
      tick();
      c._ago = setInterval(tick, 5000);
      return c;
    };
    /**
     * The refresh bar (the betting app's): its own bar under the header, filling up until the next refresh, everyMs
     * from now; with tabId, only while that tab is open. nextRefresh(false) stops it and hides it.
     */
    /**
     * The same bar, filled to a fraction (0 to 1) by something with its own clock (e.g. a carousel's next tile); with
     * tabId, only while that tab is open. title: what it's counting down to.
     */
    c.countdown = function (fraction, tabId, title) {
      var shown = !tabId || !tabButtons || !tabButtons[tabId] || tabButtons[tabId].classList.contains('active');
      nextBar.classList.toggle('d-none', !shown);
      nextWidth(Math.round(100 * Math.max(0, Math.min(1, fraction))));
      if (title) nextBar.title = title;
      return c;
    };
    c.nextRefresh = function (everyMs, tabId) {
      clearInterval(c._next);
      if (!everyMs) { nextBar.classList.add('d-none'); return c; }
      var start = Date.now();
      var tick = function () {
        var shown = !tabId || !tabButtons || !tabButtons[tabId] || tabButtons[tabId].classList.contains('active');
        var left = Math.max(0, start + everyMs - Date.now());
        nextBar.classList.toggle('d-none', !shown);
        nextWidth(Math.round(100 * (1 - left / everyMs)));
        nextBar.title = left > 0 ? 'Next refresh in ' + Math.ceil(left / 1000) + 's' : 'Refreshing…';
      };
      tick();
      c._next = setInterval(tick, 500);
      return c;
    };
    return c;
  }


  UI.define({ ago: ago, card: card, carousel: carousel, form: form, grid: grid, headButton: headButton, heading: heading, inline: inline, page: page, para: para, tile: tile, timeline: timeline });
  // the kit's own pieces, as it uses them inside each other, name themselves too (Template Overlay)
  carousel = UI.carousel; grid = UI.grid; heading = UI.heading; inline = UI.inline; para = UI.para; tile = UI.tile;
})(window.UI);
