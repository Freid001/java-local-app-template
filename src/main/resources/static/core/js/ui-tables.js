// The UI kit, part: Tables (sort, search, totals, pages), comparisons and Settings-style rows.
// Loaded after ui.js (the kit's core: UI.el, UI.define), as every part; ui.js lists the whole kit.
(function (UI) {
  var el = UI._core.el, fill = UI._core.fill, icon = UI._core.icon;
  // (the kit's pieces from its other parts, called as they're defined)
  function empty() { return UI.empty.apply(this, arguments); }
  function iconButton() { return UI.iconButton.apply(this, arguments); }
  function page() { return UI._raw.page.apply(this, arguments); }
  function search() { return UI.search.apply(this, arguments); }
  function text() { return UI.text.apply(this, arguments); }
  function tooltip() { return UI.tooltip.apply(this, arguments); }
  // ---------------------------------------------------------------- tables

  /**
   * A data table. opts: {columns: [{key, label, align ('end' for numbers, 'center'), width (e.g. '5rem': the same
   * widths in every table, so tables one under another line up), format(value, row), render(value, row) (an element),
   * sort (false: not sortable), sortValue(row) (what it sorts by, if not the value), desc (true: highest first on the
   * first click, as a leaderboard), title (the heading's tip), total (true: summed in the totals row)}], rows: [{...}],
   * limit (only the first so many, after sorting: a top 10), headers (false: no heading row, for a list that says
   * what it is in its first column), search (a search box over every column),
   * totals (a totals row), empty ([title, text]: what to say with no rows), sort ([key, 'asc' | 'desc'])}.
   * Click a heading to sort by it (again: the other way). Returns the element (its .refresh(rows) draws new rows).
   */
  function table(opts) {
    var wrap = el('div', 'ui-table');
    var page = 0, size = opts.pageSize || 0, drawn = [];   // (pageSize: that many rows a page; see Footers.pagination)
    var rows = opts.rows || [], query = '', sortKey = opts.sort ? opts.sort[0] : null, dir = opts.sort ? opts.sort[1] : 'asc';
    var t = el('table', 'table table-sm align-middle mb-0' + (opts.className ? ' ' + opts.className : '')),
      thead = el('thead'), tbody = el('tbody'), tfoot = el('tfoot');
    var ALIGN = { end: 'text-end', center: 'text-center' };
    function alignOf(c) { return ALIGN[c.align] || null; }
    if (opts.columns.some(function (c) { return c.width; })) {   // set widths: fixed layout, so every table's columns match
      var cols = el('colgroup');
      opts.columns.forEach(function (c) { var col = el('col'); if (c.width) col.style.width = c.width; cols.appendChild(col); });
      if (opts.actions) cols.appendChild(el('col'));
      t.appendChild(cols);
      t.classList.add('ui-table-fixed');
    }
    if (opts.search) {
      var s = search(opts.search === true ? 'Search' : opts.search, function (q) { query = q.toLowerCase(); draw(); });
      s.classList.add('mb-2');
      wrap.appendChild(s);
    }
    var hr = el('tr');
    opts.columns.forEach(function (c) {
      var th = el('th', (alignOf(c) || '') + (c.sort === false ? '' : ' sortable'), c.label);
      th.setAttribute('scope', 'col');
      if (c.title) th.title = c.title;
      if (c.sort !== false) {
        if (!c.title) th.title = 'Sort by ' + c.label;
        th.addEventListener('click', function () {
          var first = c.desc ? 'desc' : 'asc', other = c.desc ? 'asc' : 'desc';
          dir = sortKey === c.key && dir === first ? other : first;
          sortKey = c.key;
          draw();
        });
      }
      hr.appendChild(th);
    });
    if (opts.actions) hr.appendChild(el('th', 'text-end'));   // (each row's Edit, Delete... icons)
    thead.appendChild(hr);
    if (opts.headers === false) thead.classList.add('d-none');
    t.append(thead, tbody, tfoot);
    wrap.appendChild(t);
    var none = el('div');
    wrap.appendChild(none);

    function text(c, r) { var v = r[c.key]; return c.format ? c.format(v, r) : v == null ? '' : String(v); }
    function shown() {
      var list = rows.filter(function (r) {
        return !query || opts.columns.some(function (c) { return String(text(c, r)).toLowerCase().indexOf(query) >= 0; });
      });
      if (sortKey) {
        var col = opts.columns.filter(function (c) { return c.key === sortKey; })[0];
        var value = col && col.sortValue ? col.sortValue : function (r) { return r[sortKey]; };
        list = list.slice().sort(function (a, b) {
          var x = value(a), y = value(b);
          var cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x == null ? '' : x).localeCompare(String(y == null ? '' : y));
          return dir === 'asc' ? cmp : -cmp;
        });
      }
      return opts.limit ? list.slice(0, opts.limit) : list;
    }
    function draw() {
      var all = shown(), pages = size ? Math.max(1, Math.ceil(all.length / size)) : 1;
      page = Math.min(page, pages - 1);
      var list = size ? all.slice(page * size, page * size + size) : all;
      tbody.replaceChildren();
      list.forEach(function (r) {
        var tr = el('tr', r.__new ? 'ui-new' : null);
        if (r.__new) tr.addEventListener('animationend', function () { r.__new = false; tr.classList.remove('ui-new'); });
        opts.columns.forEach(function (c) {
          var v = c.render ? c.render(r[c.key], r) : text(c, r);
          var td = fill(el('td', alignOf(c)), v);
          if (c.cellClass) td.className = (td.className ? td.className + ' ' : '') + c.cellClass;
          if (c.cellTitle) { var tip = c.cellTitle(r[c.key], r); if (tip) td.title = tip; }
          tr.appendChild(td);
        });
        if (opts.actions) {   // small icons at the end of the row ([[icon, title, onClick(row)]]): not a click on the row
          var cell = el('td', 'text-end text-nowrap');
          opts.actions.forEach(function (a) {
            var b = iconButton(a[0], a[1], function (e) { if (e) e.stopPropagation(); a[2](r); });
            b.classList.add('ui-row-action');
            cell.appendChild(b);
          });
          tr.appendChild(cell);
        }
        if (opts.onRow) {   // the whole row opens it (its page, or a details pop-up)
          tr.classList.add('ui-row-link');
          tr.tabIndex = 0;
          tr.addEventListener('click', function () { opts.onRow(r); });
          tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') opts.onRow(r); });
        }
        tbody.appendChild(tr);
      });
      thead.querySelectorAll('th').forEach(function (th, i) {
        var c = opts.columns[i];
        if (!c) return;
        th.classList.toggle('sorted-asc', c.key === sortKey && dir === 'asc');
        th.classList.toggle('sorted-desc', c.key === sortKey && dir === 'desc');
      });
      tfoot.replaceChildren();
      if (opts.totals && list.length) {   // (every page's rows: the total of all of them)
        var tr = el('tr', 'fw-semibold');
        opts.columns.forEach(function (c, i) {
          var sum = c.total ? all.reduce(function (a, r) { return a + (Number(r[c.key]) || 0); }, 0) : null;
          tr.appendChild(el('td', alignOf(c),
            i === 0 && !c.total ? 'Total' : sum == null ? '' : c.format ? c.format(sum, {}) : String(sum)));
        });
        if (opts.actions) tr.appendChild(el('td'));
        tfoot.appendChild(tr);
      }
      none.replaceChildren();
      t.classList.toggle('d-none', !list.length);
      if (!list.length) none.appendChild(query ? empty('No matches', 'Nothing matches "' + query + '".')
        : empty((opts.empty || ['Nothing here yet'])[0], (opts.empty || [])[1]));
      drawn.forEach(function (fn) { fn(); });
    }
    /** Shows only the rows matching some text (e.g. from a search box in the card's header): from the first page. */
    wrap.find = function (q) { query = (q || '').toLowerCase(); page = 0; draw(); };
    /** Pages (pageSize): which one's shown, how many there are and how many rows in all; goTo(n) shows another. */
    wrap.paging = function () { var n = shown().length; return { page: page, pages: size ? Math.max(1, Math.ceil(n / size)) : 1, size: size, count: n }; };
    wrap.goTo = function (n) { page = Math.max(0, n); draw(); };
    wrap.onDraw = function (fn) { drawn.push(fn); fn(); };
    /** Takes a row away (e.g. once deleted); .redraw() after changing one (e.g. edited). */
    wrap.remove = function (r) { rows = rows.filter(function (x) { return x !== r; }); draw(); };
    wrap.redraw = function () { draw(); };
    /** A new row on top, highlighted for a moment. */
    wrap.add = function (r) {
      r.__new = true;
      rows = [r].concat(rows);
      draw();
    };
    wrap.refresh = function (r) { rows = r || []; draw(); };
    draw();
    return wrap;
  }

  /**
   * A side-by-side comparison (A v B: two teams, two plans, this month and last): A's name on the left, B's on the
   * right, a row each with A's value, what it is in the middle (muted; tip: more about it on hover) and B's value.
   * opts: {left, right, middle (the middle heading), rows: [{label, left, right, tip, higher (bold the higher of the
   * two numbers), lower (bold the lower), bold (the whole row)}]}. Values: text, numbers or elements. Returns the
   * table; .add(row) adds a row (also on its tbody, so a row can be added later).
   */
  function compare(opts) {
    var t = el('table', 'table table-sm align-middle mb-0 ui-compare'), thead = el('thead'), tb = el('tbody'), hr = el('tr');
    hr.appendChild(fill(el('th', 'text-start text-nowrap'), opts.left));
    hr.appendChild(fill(el('th', 'text-center text-muted fw-normal'), opts.middle || ''));
    hr.appendChild(fill(el('th', 'text-end text-nowrap'), opts.right));
    thead.appendChild(hr);
    t.append(thead, tb);
    function add(r) {
      var tr = el('tr', r.bold ? 'fw-bold' : null);
      if (r.id) tr.id = r.id;
      var a = parseFloat(r.left), b = parseFloat(r.right), both = !isNaN(a) && !isNaN(b);
      var wins = function (x, y) { return both && ((r.higher && x > y) || (r.lower && x < y)); };
      var cell = function (v, cls, win) {
        return fill(el('td', cls + ' text-nowrap' + (win ? ' fw-bold' : '')), v == null || v === '' ? '–' : v);
      };
      var middle = el('td', 'text-center' + (r.bold ? '' : ' text-muted'), r.label);
      if (r.tip) { tooltip(middle, r.tip); middle.style.cursor = 'help'; }
      tr.append(cell(r.left, 'text-start', wins(a, b)), middle, cell(r.right, 'text-end', wins(b, a)));
      tb.appendChild(tr);
      return tr;
    }
    (opts.rows || []).forEach(add);
    t.add = tb.add = add;
    t.body = tb;
    return t;
  }

  /** Settings-style rows: [[label, control (an element or a list), note], ...]: a bold label, its control, a note under. */
  function rows(list) {
    var t = el('table', 'table table-sm align-top mb-0 ui-rows'), tb = el('tbody');
    list.forEach(function (r) {
      var tr = el('tr');
      tr.appendChild(fill(el('td', 'text-nowrap fw-semibold pt-2'), r[0]));   // (text, or an element: a form's label)
      var td = fill(el('td', 'w-100 pt-2'), r[1]);
      if (r[2]) td.appendChild(el('div', 'text-muted small mt-1', r[2]));
      tr.appendChild(td);
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    return t;
  }


  UI.define({ compare: compare, rows: rows, table: table });
  // the kit's own pieces, as it uses them inside each other, name themselves too (Template Overlay)
  rows = UI.rows; table = UI.table;
})(window.UI);
