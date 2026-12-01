// Card templates: the cards every app is made of, each one ready to use with its own data, the way the demo app's
// Templates page (/templates) shows them, with their code. Built from the UI kit (ui.js), loaded on every page after it. Each takes an options
// object and returns the card (an element to put on the page); anything a template doesn't cover, build with UI.card.
//
// Cards.basic({title, image, parts: [[heading, content]] or body, actions, updated, source})   Card
// Cards.basic({title, tabs: [[label, content, onOpen]], ...}) a Card with tabs (Cards.tabs: the same)  Card
// Every card type is a Card (title, actions, note, updated, source, footer, image) and takes tabs: [[label, that tab's
// own options (as the card's: columns and rows, rows, tiles, a chart), onOpen]] (no tabs: the card's options make it).
// Its tabs can load or refresh as a Card's: {label, load: () => promise of that tab's options (e.g. {rows})}, or
// {label, refresh: {every, load}}. A stream (live) is a Card's only.
// Cards.table({title, columns, rows, sort, totals, search, empty, onRow, actions, pageSize, className, source, updated})
//   Card Table (search: a placeholder, or false for none; headers: false for no heading row; pageSize: pages, with Footers.pagination as its footer;
//   card.table is the table: .add, .remove, .redraw, .refresh; with tabs, card.tables: one each, the search box finds in all)
// Cards.chart({title, views: [{label, type, labels, values, format, title}], updated, source})   Card Chart
//   (one view: no tabs; several: a tab each)
// Cards.inputs({title, rows: [[name, control, note]]})                                         Card Inputs
// Cards.grid({title, tiles: [{title, note, kind, buttons} | {title, value, note, kind} | {title, figures}], minRem, view, every})                                     Card Grid
// A Card's tabs can load (any of them; Cards.loading: the same):                                Card
//   a tab: {label, content}  (as [label, content]: there to start with)
//          {label, load: () => promise of its content}  (the bar slides until it's there; content as a Card's: parts,
//          or {parts, image}: a new picture too; what was there stays while it loads)
//          again: true: loads again each time its tab's clicked (else once)
//          {label, refresh: {every, load: () => promise of its content}}  (fetched again every `every` ms, replacing it;
//          the bar under the header counts down to the next)
//          {label, steps: n, step: i => promise, done: content}  (the bar fills a step at a time)
//          {label, live: {every, items, next: () => item, max}}  (a timeline: something new every `every` ms, Play /
//          Pause next to the title, +N on the tab, the refresh bar; starts when the tab's first opened)
// Every card takes footer: one of the footer templates below (or anything else), under its content.
//
// Footer templates (Footers.*), for any card's footer:
// Footers.updated(text, [name, url])      "Updated 2 minutes ago" on the left, "Source: Example API" on the right
// Footers.usage([UI.usage options])       the APIs' usage boxes: what the settings above cost (as Settings › APIs)
// Footers.zone('danger' | 'info', title, points, button)   a Danger Zone (e.g. deleting) or an Info Zone (good to know)
// Footers.pagination(table)               a table's pages (pageSize): "Showing 1–5 of 12" and ‹ 1 2 3 ›
// Footers.side([footer, footer])          footers side by side, the same height
// Footers.steps({back, last, saves, on})  a step's Back and Next / Finish (Setup's steps)
window.Cards = (function () {
  'use strict';
  var el = UI.el;
  var uid = function (p) { return p + Math.random().toString(36).slice(2, 8); };
  var common = function (o) {
    return { title: o.title, actions: o.actions, updated: o.updated, source: o.source, note: o.note, image: o.image, footer: o.footer, remember: o.remember };
  };
  var withOpts = function (o, extra) { var x = common(o); Object.keys(extra).forEach(function (k) { x[k] = extra[k]; }); return x; };

  /** Card: a title, an optional picture (on the right), its content; parts: [[heading, content]] split it up. */
  /** Text a card's given as is (a part or a tab): the template's own (Template Overlay doesn't call it custom). */
  function textPart(text) { return UI.para(text); }   // the kit's Text (a part's content: Heading + Text)

  /** Card: its content (body, or parts: [[sub-heading, content]]), or tabs ([[label, content, onOpen]]: none, none shown). */
  /** A tab's content: text, nodes, or parts ([[sub-heading, content], ...]). */
  function partsOf(c) {
    if (typeof c === 'string') return [textPart(c)];
    if (Array.isArray(c) && c.length && Array.isArray(c[0]) && typeof c[0][0] === 'string') {
      var out = [];
      c.forEach(function (p) { out.push(UI.heading(p[0])); out.push(typeof p[1] === 'string' ? textPart(p[1]) : p[1]); });
      return out;
    }
    return [].concat(c);
  }
  function basic(o) {
    if (o.tabs && o.tabs.some(function (t) { return !Array.isArray(t); })) return loading(o);   // a tab that loads
    if (o.tabs) return tabs(o);
    var body = o.body;
    if (o.parts) {
      body = [];
      o.parts.forEach(function (p) { body.push(UI.heading(p[0])); body.push(typeof p[1] === 'string' ? textPart(p[1]) : p[1]); });
    }
    return UI.card(withOpts(o, { body: body }));
  }

  /** A Card's tabs: a tab each ([[label, content, onOpen(pane)]]), on the header's right (Cards.basic with tabs). */
  function tabs(o) {
    return UI.card(withOpts(o, { tabs: o.tabs.map(function (t) {
      return [uid('tab'), t[0], partsOf(t[1]), t[2]];
    }) }));
  }

  /**
   * Any card type's tabs, as Card's: o.tabs: [[label, the options for that tab's content (as the card's own: columns
   * and rows, rows, tiles...; or {body}: content of its own; id: the tab's, to find it by), onOpen(pane)]]; make(options) builds one: {body: [...], table: (a table, if any)}.
   * Without tabs, the card's own options make its one body. The card's tables are on card.tables (and card.table: the
   * first); a search box in the header searches all of them.
   */
  function variant(o, make, extra) {
    if (o.tabs && o.tabs.some(function (t) { return !Array.isArray(t); })) return variantLoading(o, make, extra);
    var made = o.tabs ? o.tabs.map(function (t) {
      if (t[1] && t[1].body) return { body: [].concat(t[1].body) };   // a tab with its own content (as Card's)
      return make(Object.assign({}, o, { tabs: null }, t[1] || {}), t[1] || {});
    }) : [make(o, o)];
    var tables = made.map(function (m) { return m.table; }).filter(Boolean);
    var x = extra ? extra(tables) : {};
    if (o.tabs) {
      x.tabs = o.tabs.map(function (t, i) { return [(t[1] && t[1].id) || uid('tab'), t[0], made[i].body, t[2]]; });   // (id: the tab's, if set)
    } else {
      x.body = made[0].body;
    }
    var c = UI.card(withOpts(o, x));
    c.tables = tables;
    c.table = tables[0];
    return c;
  }

  /**
   * Any card type's tabs that load or refresh, as Card's: {label, load | steps | refresh} (a stream, live, is Card's
   * only: its content is a timeline). What a tab
   * loads is that card type's own content: its options (e.g. {rows} for a Card Table, {tiles} for a Card Grid), made as
   * its tabs are; or {body}, or text or parts, as a Card's. A plain tab ([label, options]) is there to start with.
   */
  function variantLoading(o, make, extra) {
    var tables = [];   // (the card's tables, as they're made: the search box finds in all of them)
    var build = function (spec) {
      var m = make(Object.assign({}, o, { tabs: null }, spec || {}), spec || {});
      if (m.table) tables.push(m.table);
      return m.body;
    };
    var toContent = function (v) {   // (a card type's: its own options, e.g. {rows})
      if (v && typeof v === 'object' && !v.nodeType && !Array.isArray(v)) return v.body ? [].concat(v.body) : build(v);
      return partsOf(v == null ? '' : v);
    };
    var tabs = o.tabs.map(function (t) {
      if (t.live) throw new Error('A stream tab is a Card\'s (Cards.basic): its content is a timeline, not this card\'s');
      if (!Array.isArray(t)) return t;
      return { label: t[0], id: t[1] && t[1].id, content: t[1] && t[1].body ? [].concat(t[1].body) : build(t[1]), onOpen: t[2] };
    });
    var c = loading(Object.assign({}, o, { tabs: tabs }), toContent, extra ? extra(tables) : {});
    c.tables = tables;
    Object.defineProperty(c, 'table', { get: function () { return tables[0]; }, configurable: true });
    return c;
  }

  /** Card Table: the table in the card's body (as any card's content), a search box in the header (unless search: false), its source below. Tabs: a table each. */
  function table(o) {
    return variant(o, function (t) {
      var made = UI.table({ columns: t.columns, rows: t.rows, sort: t.sort, totals: t.totals, empty: t.empty, onRow: t.onRow,
        actions: t.actions, pageSize: t.pageSize, headers: t.headers, limit: t.limit, className: t.className });
      // pages: under the table (the card's footer; with tabs, in its tab)
      var body = [made];
      if (o.tabs && t.pageSize) { var pages = Footers.pagination(made); pages.classList.add('ui-tab-pages'); body.push(pages); }
      return { body: body, table: made };
    }, function (tables) {
      return { search: o.search === false || (!tables.length && !o.tabs) ? null   // (tabs that load: their tables come later)
        : [o.search || 'Search', function (q) { tables.forEach(function (t) { t.find(q); }); }],
        footer: o.footer || (!o.tabs && o.pageSize ? Footers.pagination(tables[0]) : null) };
    });
  }

  /** Card Chart: one chart, or a tab for each ([[label, chart]], or views: [{label, type: bar | line | pie, labels, values, format}]). */
  function chart(o) {
    var tabs = o.tabs || (o.views && o.views.length > 1 ? o.views.map(function (v) { return [v.label, v]; }) : null);
    var one = o.views ? o.views[0] : o;
    return variant(Object.assign({}, o, { tabs: tabs }), function (all, own) { return { body: [UI.chart(tabs ? own : one)] }; });
  }

  /** Card Inputs: Settings-style rows ([[name, control, note]]: the name on the left, the control, its note under it). Tabs: rows each. */
  function inputs(o) {
    return variant(o, function (t) { return { body: [UI.rows(t.rows || [])] }; });
  }

  /**
   * Card Grid: tiles, a glance at how things stand: each a Tile ({title, note, kind, buttons}), a Stat Tile ({title,
   * value, note, kind}: one big number) or Figures ({title, figures: [[label, value, badge]]}: several numbers). view: 'grid' (as many to a row as
   * fit) or 'carousel' (one at a time, the next every few seconds: every, in ms). Tabs: tiles each.
   */
  function grid(o) {
    var card = null;
    // a carousel shows how long until its next tile in the card's bar under the header (as a stream's next refresh)
    var onStep = function (fraction, carousel) {
      var pane = carousel.closest('.tab-pane');
      if (card) card.countdown(fraction, pane ? pane.id : null, 'The next one in a moment');
    };
    card = variant(o, function (t) {
      // each tile, whichever piece fits it: figures (several numbers: Figures), a value (one big number: a Stat Tile),
      // or a Tile (a name, a note, buttons)
      var tiles = (t.tiles || []).map(function (x) {
        if (x.figures) { var f = UI.figures(x.title, x.figures); f.classList.add('h-100'); return f; }
        if (x.value != null) return UI.stat(x.title, x.value, x.note, x.kind);
        return UI.tile({ title: x.title, note: x.note, kind: x.kind, buttons: x.buttons });
      });
      return { body: [(t.view || o.view) === 'carousel' ? UI.carousel(tiles, { every: t.every || o.every, onStep: onStep })
        : UI.grid(tiles, t.minRem || o.minRem || 9)] };
    });
    return card;
  }

  /**
   * A Card whose tabs load (Cards.basic with a tab {label, load | steps | live}; Cards.loading: the same): each loads
   * when it's first opened, then looks as any Card tab does (its content: text, or parts [[sub-heading, content]]).
   * Once and Steps show the card's bar while they load; Live (a stream) adds something new every few seconds, with
   * Play / Pause next to the title (on every tab). A plain tab ([label, content]) is there to start with.
   */
  function loading(o, toContent, extra) {
    // what a tab's given or loads, as its content: text or parts; or {parts, image} (a new picture too)
    toContent = toContent || function (c, pane) {
      if (c && typeof c === 'object' && !Array.isArray(c) && !c.nodeType) {
        var img = c.image && pane && pane.querySelector('img.ui-card-img');
        if (img) { img.src = Array.isArray(c.image) ? c.image[0] : c.image; img.alt = Array.isArray(c.image) ? c.image[1] : ''; }
        return partsOf(c.parts == null ? '' : c.parts);
      }
      return partsOf(c == null ? '' : c);
    };
    var card, busy = false, live = null;
    var spot = function (pane) { return pane.uiContent || pane; };   // (beside the card's picture, if it has one)
    var tabsList = o.tabs.map(function (t) {
      if (Array.isArray(t)) t = { label: t[0], content: t[1], onOpen: t[2] };
      var id = t.id || uid('load');
      if (t.live) {
        live = t.live;
        live.id = id;
        live.feed = UI.timeline(live.items || [], { live: true });
        return [id, t.label, [live.feed], function () { if (!live.sent) play(); }, true];   // (the full width: no picture)
      }
      if (t.refresh) {   // its content fetched when it's opened, then again every few seconds (replaced, not added to)
        var r = t.refresh, started = false, again = function (pane) {
          // the countdown starts as each refresh does: on the same clock as the timer, so it's full when the next one starts
          card.nextRefresh(r.every || 10000, id);
          card.loading();
          Promise.resolve(r.load()).then(function (c) {
            spot(pane).replaceChildren.apply(spot(pane), toContent(c, pane));
          }, function () { spot(pane).replaceChildren(UI.empty('Couldn\'t refresh it', 'It tries again in a moment.')); })
            .then(function () { card.loading(false); card.updatedAt(); });
        };
        return [id, t.label, partsOf(t.start || 'Refreshes while its tab is open.'), function (pane) {
          if (started) return;
          started = true;
          again(pane);
          card._refresh = setInterval(function () { again(pane); }, r.every || 10000);
        }];
      }
      if (!t.load && !t.steps) return [id, t.label, partsOf(t.content == null ? '' : t.content), t.onOpen];
      var loaded = false;
      return [id, t.label, partsOf(t.start || 'Opens when its tab is clicked.'), function (pane) {
        if (busy || (loaded && !t.again)) return;   // (again: each time its tab's clicked, even when it's open)
        busy = true;
        // (what's there stays while it loads: the bar under the header shows it's loading)
        var finish = function (content, failed) {
          card.loading(false);
          busy = false;
          loaded = !failed;
          spot(pane).replaceChildren.apply(spot(pane), failed ? [UI.empty('Couldn\'t load it', 'Click the tab to try again.')]
            : toContent(content == null ? 'Loaded.' : content, pane));
          card.updatedAt();
        };
        if (t.steps) {
          card.loading([0, t.steps]);
          var i = 0, next = function () {
            if (i >= t.steps) { finish(typeof t.done === 'function' ? t.done() : t.done); return; }
            Promise.resolve(t.step ? t.step(i) : null).then(function () { i++; card.loading([i, t.steps]); next(); });
          };
          next();
        } else {
          card.loading();
          Promise.resolve(t.load()).then(function (c) { finish(c); }, function () { finish(null, true); });
        }
      }];
    });
    var timer = null, button = null;
    function play() {
      if (!live || timer) return;
      live.sent = live.sent || 0;
      button.set('pause', 'Pause');
      live.feed.live(true);
      card.nextRefresh(live.every, live.id);
      timer = setInterval(function () {
        live.feed.add(live.next(live.sent++));
        card.bump(live.id).updatedAt().nextRefresh(live.every, live.id);
        if (live.max && live.sent % live.max === 0) pause();   // (left running: pauses itself after a while)
      }, live.every);
    }
    function pause() {
      clearInterval(timer);
      timer = null;
      button.set('play', 'Play');
      live.feed.live(false);
      card.nextRefresh(false);
    }
    if (live) button = UI.headButton('play', 'Play', function () { timer ? pause() : play(); });
    var x = extra || {};
    x.actions = button ? [button].concat(o.actions || []) : o.actions;
    x.tabs = tabsList;
    card = UI.card(withOpts(o, x));
    // a first tab that loads: it's the one shown, so it loads now (not only once it's clicked)
    var first = o.tabs[0];
    if (first && !Array.isArray(first) && (first.load || first.steps || first.refresh)) tabsList[0][3](card.querySelector('.tab-pane'));
    card.play = play;
    card.pause = pause;
    if (live) card.timeline = live.feed;
    return card;
  }

  // each card says which template it is (Template Overlay), and the options it was made with
  var api = { basic: basic, tabs: tabs, table: table, chart: chart, inputs: inputs, grid: grid, loading: loading };
  var NAMES = { basic: 'Card', tabs: 'Card', table: 'Card Table', chart: 'Card Chart',
    inputs: 'Card Inputs', grid: 'Card Grid', loading: 'Card' };   // (loading: a Card whose tabs load)
  Object.keys(NAMES).forEach(function (k) {
    var make = api[k];
    api[k] = function (o) { return UI.mark(make.apply(this, arguments), NAMES[k], o); };
  });
  return api;
})();

/** Footer templates: what goes under a card's content (pass one as a card template's footer). */
window.Footers = (function () {
  'use strict';
  var el = UI.el;
  /** "Updated 2 minutes ago" on the left, "Source: Example API" (a link) on the right. */
  function updated(text, source) {
    var f = el('div', 'd-flex justify-content-between gap-2 text-muted ui-footer-updated');
    f.appendChild(el('span', null, text || ''));
    var src = el('span');
    if (source) {
      src.appendChild(document.createTextNode('Source: '));
      src.appendChild(Array.isArray(source) ? UI.link(source[0], source[1], { external: true }) : document.createTextNode(source));
    }
    f.appendChild(src);
    return f;
  }
  /** The APIs' usage boxes (UI.usages): each one's allowance, and what the settings above cost. */
  function usage(list) {
    var f = el('div', 'py-1 ui-footer-usage');
    f.appendChild(UI.usages(list));
    return f;
  }
  /** A Danger Zone (red: e.g. deleting everything) or an Info Zone (blue: good to know), its button inside. */
  function zone(kind, title, points, button) {
    var z = UI.block(kind || 'danger', title || (kind === 'info' ? 'Info Zone' : 'Danger Zone'), points, button);
    z.classList.add('my-1', 'ui-footer-zone');
    z.classList.remove('mb-2');
    return z;
  }
  /** A table's pages (made with pageSize): "Showing 1–5 of 12" on the left, ‹ 1 2 3 › on the right; follows the table. */
  function pagination(table) {
    var f = el('div', 'd-flex justify-content-between align-items-center gap-2 text-muted ui-footer-pages');
    var text = el('span'), nav = el('ul', 'pagination pagination-sm mb-0');
    f.append(text, nav);
    function item(label, to, active, disabled, title) {
      var li = el('li', 'page-item' + (active ? ' active' : '') + (disabled ? ' disabled' : ''));
      var b = el('button', 'page-link', label);
      b.type = 'button';
      if (title) { b.title = title; b.setAttribute('aria-label', title); }
      if (!disabled && !active) b.addEventListener('click', function () { table.goTo(to); });
      li.appendChild(b);
      nav.appendChild(li);
    }
    table.onDraw(function () {
      var p = table.paging(), from = p.count ? p.page * p.size + 1 : 0, to = Math.min(p.count, (p.page + 1) * p.size);
      text.textContent = p.count ? 'Showing ' + from + '–' + to + ' of ' + p.count : 'Nothing to show';
      nav.replaceChildren();
      nav.classList.toggle('d-none', p.pages < 2);
      item('‹', p.page - 1, false, p.page === 0, 'Previous page');
      for (var i = 0; i < p.pages; i++) item(String(i + 1), i, i === p.page, false);
      item('›', p.page + 1, false, p.page >= p.pages - 1, 'Next page');
    });
    return f;
  }
  /** Two (or more) footers side by side, the same height (e.g. an Info Zone and a Danger Zone). */
  function side(list) {
    var row = el('div', 'row g-2');
    list.forEach(function (f) { var col = el('div', 'col-md-6'); f.classList.add('h-100'); col.appendChild(f); row.appendChild(col); });
    return row;
  }
  /**
   * A step's buttons (e.g. Setup's): Back on the left (unless it's the first), on the right Next or Finish. opts: {back,
   * last (Finish rather than Next), saves (it saves something first), on (Finish on from the start)}. The buttons carry
   * data-back / data-next / id="setupFinish" (and data-save-storage) for the page's script to act on.
   */
  function steps(opts) {
    opts = opts || {};
    var f = el('div', 'd-flex gap-2 ' + (opts.back ? 'justify-content-between' : 'justify-content-end') + ' ui-footer-steps');
    if (opts.back) {
      var back = UI.button('Back', { kind: 'outline' });
      back.setAttribute('data-back', '');
      f.appendChild(back);
    }
    var go = UI.button(opts.last ? 'Finish' : 'Next', { disabled: !!opts.last && !opts.saves && !opts.on });
    if (opts.last) go.id = 'setupFinish'; else go.setAttribute('data-next', '');
    if (opts.saves) {
      go.setAttribute('data-save-storage', '');
      go.title = opts.last ? 'Saves where to keep your data, then you\'re set up' : 'Saves where to keep your data, then on to the next step';
    }
    f.appendChild(go);
    return f;
  }
  var api = { updated: updated, usage: usage, zone: zone, pagination: pagination, side: side, steps: steps };
  var NAMES = { updated: 'Footer: Updated & Source', usage: 'Footer: Usage', zone: 'Footer: Zone', pagination: 'Footer: Pagination',
    side: 'Footer: Side by Side', steps: 'Footer: Steps' };
  Object.keys(NAMES).forEach(function (k) {
    var make = api[k];
    api[k] = function (o) { return UI.mark(make.apply(this, arguments), NAMES[k], o); };
  });
  return api;
})();
