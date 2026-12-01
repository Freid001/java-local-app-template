// The UI kit: the building blocks every page is made of, so each looks the same wherever it's used (and in every app
// built on the template). The demo app's Templates page (/templates) shows each one live, in the theme picked.
//
// Rule        titles (page, card, pop-up, block, box, figures, empty state) show a capital for every word: "A Card With
//               Search". The kit does it (class ui-title), so write them that way too.
//
// Layout      UI.page(title, buttons)              the page's title, its buttons on the right (a toolbar)
//             UI.card({title, tabs, body, footer, updated, source})  a card: theme header (tabs on its right), body,
//               footer: when it was updated on the left, where it's from on the right (source: [name, url]), muted;
//               search: [placeholder, onInput] puts a search box in the header (card.search is its input);
//               card.loading() shows a sliding bar under the header, card.loading(0.4 | [2, 5]) fills it, (false) hides it
//               tabs: [[id, label, body, onOpen]]: onOpen(pane) runs each time a tab is clicked (e.g. to load it);
//               remember: a key: the tab picked last opens again next time
//               image: url or [url, description] shows a square picture, in a border, on the right of the content
//               actions: [UI.headButton(icon, title, onClick)] small icons next to the title (e.g. Pause / Play);
//               live: card.bump(tabId) +N on a tab; card.updatedAt(date) "Updated 12 seconds ago", counting;
//               card.nextRefresh(ms) fills the bar under the header until the next refresh
//             UI.timeline(items, {live})           one thin line per thing that happened, newest on top (the betting app's
//               commentary): {time, text, detail, initials, kind, flash}; .add(item): slides in, glows, NEW; .live(false)
//               when paused (no blinking dot)
//             UI.inline([pieces])                  pieces side by side on a line (e.g. buttons, badges)
//             UI.heading(text)                     a sub-heading inside a card, splitting it into parts (no space above the first)
// Buttons     UI.button(label, {kind, size, icon, title, onClick})   kind: theme | outline | secondary | danger | info |
//               success | warning | danger-block (the last four: filled with their block's colour, for inside a block).
//               An onClick that returns a promise makes the button busy (a spinner, turned off) until it's done.
//             UI.busy(button, promise)             the same for any button
//             UI.iconButton(icon, title, onClick)   a small button that's just an icon (ⓘ, eye...)
//             UI.icon(name)                        an icon: info, eye, eyeOff, x, plus, refresh, check, warning, search
// Links       UI.link(text, href, {external, inBlock, onClick})   grey and underlined; in a block, its colour
// Messages    UI.block(kind, title, points, button) a coloured block (info | success | warning | danger): bold title, short
//               bullets ([text, true]: bold; {text, points}: with bullets, or links, under it) or a sentence, a button inside
//             notify(text, kind), progress(id, text)   pop-up messages, top right (app.js)
// Pop-ups     UI.modal({title, body, buttons})   a pop-up made on the spot (a long body scrolls inside); the wide size is
//               only for UI.profile
//             UI.confirm({title, block, boxes, ok, danger, typeToConfirm})   asks first: resolves true (OK) or false
//             UI.details({title, facts: [[label, value]], note, body})   a details pop-up: one record's facts, as rows
//             UI.profile({title, subtitle, initials, image, facts, badges, stats, sections, tabs})   a profile pop-up:
//               a picture (or initials), name and a line under it, badges, stat tiles, then boxes of figures or tabs
//               (a player, a team, an account, a workout...)
//             UI.box(title, items, link)           a bordered box (pop-ups put them side by side): bold name, muted bullets
//             UI.figures(title, rows)              a box of figures: [[label, value, badge]] (badge: [text, kind])
// Tables      UI.table({columns, rows, search, totals, empty, sort, onRow, actions, pageSize})   (.add(row): a new row on top,
//               highlighted; onRow(row): the whole row opens it; actions: [[icon, title, onClick(row)]] e.g. edit, trash;
//               .remove(row), .redraw())
// Grids       UI.grid([UI.tile({title, note, kind, buttons}) or the same as an object], minRem)   tiles as many to a row
//               as fit, the same height, their buttons at the bottom
// Forms       UI.form({fields, values, onSave, onCancel, saveLabel})   a record's fields as rows, Save (checks first) and
//               Cancel; .values(), .fill(values), .reset()
// Charts      UI.chart({type: 'bar' | 'line', labels, values, format, title})   one series, in the theme's colour;
//               type 'pie': one whole in up to 6 parts (a donut, the total in the middle), a legend with each share   a data table: click a heading to sort, a search box,
//               a totals row, an empty state; table.find(text) narrows it (e.g. from a card's search box), .refresh(rows)
//             UI.rows([[label, control, note]])    Settings-style rows: a bold label, its control, a muted note under it
// Inputs      UI.toggle(name, options, current, onPick)   theme-coloured buttons, one picked ([[value, label], ...])
//             UI.multiToggle(name, options, picked, onChange)   the same, several on, remembered next time (sticky)
//             UI.pathPicker({value, placeholder, start, buttons, onPick})   a path box with Browse… (the folder browser)
//             UI.onOff(name, on, onPick)           the On | Off toggle
//             UI.tiles(name, options, picked, onChange)   tick tiles: several picked ([[value, label, note], ...])
//             UI.choice(name, value, title, note, checked, badge)   a bordered radio choice: title (+ a green badge), note
//             UI.text({placeholder, value, mask, buttons}), UI.number({value, prefix, min, step}), UI.select(options,
//               value), UI.search(placeholder, onInput), UI.date(value)
// Bits        UI.badge(text, kind), UI.chip(text, onRemove), UI.progressBar(used, limit, text, right), UI.stat(label,
//             value, note, kind), UI.empty(title, text, button), UI.loading(text), UI.tooltip(element, text),
//             UI.code(text, {format})   a block of code, coloured, laid out neatly (format), copied with one click
//             UI.plural(3, 'call') "3 calls"
//             UI.usage({api, info, level, costs, used, limit, text, right}) an API's usage box (as Settings › APIs):
//               name ⓘ, Low / Medium / High badge, what things cost, its usage bar; UI.usages([...]) two side by side
// Loaded on every page (core/fragments.html's page head), after app.js and before the page's own scripts.
window.UI = (function () {
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  /** Something to put in an element: an element as it is, text as text, a list of either. */
  function fill(parent, content) {
    if (content == null) return parent;
    (Array.isArray(content) ? content : [content]).forEach(function (c) {
      if (c == null) return;
      parent.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
    return parent;
  }

  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  // ---------------------------------------------------------------- icons

  // Bootstrap Icons, drawn inline (their colour follows the text's)
  var ICONS = {
    'chevron-left': ['M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0'],
    'chevron-right': ['M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708'],
    info: ['M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16',
           'm8.93 6.588-2.29.287-.082.38.45.083c.294.07.352.176.288.469l-.738 3.468c-.194.897.105 1.319.808 1.319.545 0 1.178-.252 1.465-.598l.088-.416c-.2.176-.492.246-.686.246-.275 0-.375-.193-.304-.533zM9 4.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0'],
    eye: ['M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8M1.173 8a13 13 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5s3.879 1.168 5.168 2.457A13 13 0 0 1 14.828 8q-.086.13-.195.288c-.335.48-.83 1.12-1.465 1.755C11.879 11.332 10.119 12.5 8 12.5s-3.879-1.168-5.168-2.457A13 13 0 0 1 1.172 8z',
          'M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M4.5 8a3.5 3.5 0 1 1 7 0 3.5 3.5 0 0 1-7 0'],
    eyeOff: ['M13.359 11.238C15.06 9.72 16 8 16 8s-3-5.5-8-5.5a7 7 0 0 0-2.79.588l.77.771A6 6 0 0 1 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13 13 0 0 1 14.828 8q-.086.13-.195.288c-.335.48-.83 1.12-1.465 1.755q-.247.248-.517.486z',
             'M11.297 9.176a3.5 3.5 0 0 0-4.474-4.474l.823.823a2.5 2.5 0 0 1 2.829 2.829zm-2.943 1.299.822.822a3.5 3.5 0 0 1-4.474-4.474l.823.823a2.5 2.5 0 0 0 2.829 2.829',
             'M3.35 5.47q-.27.24-.518.487A13 13 0 0 0 1.172 8l.195.288c.335.48.83 1.12 1.465 1.755C4.121 11.332 5.881 12.5 8 12.5c.716 0 1.39-.133 2.02-.36l.77.772A7 7 0 0 1 8 13.5C3 13.5 0 8 0 8s.939-1.721 2.641-3.238l.708.709zm10.296 8.884-12-12 .708-.708 12 12z'],
    x: ['M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708'],
    plus: ['M8 4a.5.5 0 0 1 .5.5v3h3a.5.5 0 0 1 0 1h-3v3a.5.5 0 0 1-1 0v-3h-3a.5.5 0 0 1 0-1h3v-3A.5.5 0 0 1 8 4'],
    refresh: ['M11.534 7h3.932a.25.25 0 0 1 .192.41l-1.966 2.36a.25.25 0 0 1-.384 0l-1.966-2.36a.25.25 0 0 1 .192-.41m-11 2h3.932a.25.25 0 0 0 .192-.41L2.692 6.23a.25.25 0 0 0-.384 0L.342 8.59A.25.25 0 0 0 .534 9',
              'M8 3c-1.552 0-2.94.707-3.857 1.818a.5.5 0 1 1-.771-.636A6.002 6.002 0 0 1 13.917 7H12.9A5 5 0 0 0 8 3M3.1 9a5.002 5.002 0 0 0 8.757 2.182.5.5 0 1 1 .771.636A6.002 6.002 0 0 1 2.083 9z'],
    check: ['M10.97 4.97a.75.75 0 0 1 1.07 1.05l-3.99 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425z'],
    warning: ['M7.938 2.016A.13.13 0 0 1 8.002 2a.13.13 0 0 1 .063.016.15.15 0 0 1 .054.057l6.857 11.667c.036.06.035.124.002.183a.2.2 0 0 1-.054.06.1.1 0 0 1-.066.017H1.146a.1.1 0 0 1-.066-.017.2.2 0 0 1-.054-.06.18.18 0 0 1 .002-.183L7.884 2.073a.15.15 0 0 1 .054-.057m1.044-.45a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767z',
              'M7.002 12a1 1 0 1 1 2 0 1 1 0 0 1-2 0M7.1 5.995a.905.905 0 1 1 1.8 0l-.35 3.507a.552.552 0 0 1-1.1 0z'],
    edit: ['M12.146.146a.5.5 0 0 1 .708 0l3 3a.5.5 0 0 1 0 .708l-10 10a.5.5 0 0 1-.168.11l-5 2a.5.5 0 0 1-.65-.65l2-5a.5.5 0 0 1 .11-.168zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207zm1.586 3L10.5 3.207 4 9.707V10h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293zm-9.761 5.175-.106.106-1.528 3.821 3.821-1.528.106-.106A.5.5 0 0 1 5 12.5V12h-.5a.5.5 0 0 1-.5-.5V11h-.5a.5.5 0 0 1-.468-.325'],
    trash: ['M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0z',
      'M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4zM2.5 3h11V2h-11z'],
    copy: ['M4 2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V2a1 1 0 0 0-1-1zM2 5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-1h1v1a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1v1z'],
    pause: ['M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5m5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5'],
    play: ['m11.596 8.697-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393'],
    search: ['M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001q.044.06.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1 1 0 0 0-.115-.1zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0']
  };
  function icon(name) {
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', '16'); svg.setAttribute('height', '16'); svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'currentColor'); svg.setAttribute('aria-hidden', 'true');
    (ICONS[name] || ICONS.info).forEach(function (d) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.appendChild(p); });
    return svg;
  }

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

  // ---------------------------------------------------------------- buttons and links

  var KINDS = { theme: 'btn-theme', outline: 'btn-outline-theme', secondary: 'btn-outline-secondary', danger: 'btn-danger',
                info: 'btn-info-emphasis', success: 'btn-success-emphasis', warning: 'btn-warning-emphasis',
                'danger-block': 'btn-danger-emphasis' };
  /** A button. opts: {kind (theme), size ('sm' or normal), icon, title, onClick, disabled}. */
  function button(label, opts) {
    opts = opts || {};
    var b = el('button', 'btn ' + (KINDS[opts.kind || 'theme'] || KINDS.theme) + (opts.size === 'sm' ? ' btn-sm' : '') +
      (opts.icon ? ' d-inline-flex align-items-center gap-1' : ''));
    b.type = 'button';
    if (opts.icon) b.appendChild(icon(opts.icon));
    if (label) b.appendChild(document.createTextNode(label));
    if (opts.title) b.title = opts.title;
    if (opts.disabled) b.disabled = true;
    if (opts.onClick) b.addEventListener('click', function (e) {
      var r = opts.onClick(e);
      if (r && typeof r.then === 'function') busy(b, r);
    });
    return b;
  }
  /**
   * A button that's working: turned off, with a spinner in place of its icon (or in front of its label), until the
   * promise is done (whatever the outcome). Returns the promise.
   */
  function busy(b, promise) {
    if (b.disabled) return promise;
    b.disabled = true;
    b.setAttribute('aria-busy', 'true');
    var sp = el('span', 'spinner-border spinner-border-sm me-1 ui-busy');
    sp.setAttribute('aria-hidden', 'true');
    var icn = b.querySelector('svg');   // the spinner takes the icon's place while it works
    if (icn) icn.classList.add('d-none');
    b.prepend(sp);
    function done() {
      b.disabled = false;
      b.removeAttribute('aria-busy');
      sp.remove();
      if (icn) icn.classList.remove('d-none');
    }
    promise.then(done, done);
    return promise;
  }
  /** A small button that's just an icon (its title says what it does, also for screen readers). */
  function iconButton(name, title, onClick) {
    var b = el('button', 'btn btn-link p-0 ms-1 align-baseline text-muted icon-button');
    b.type = 'button';
    b.title = title;
    b.setAttribute('aria-label', title);
    b.appendChild(icon(name));
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }
  /** A link: grey and underlined. opts: {inBlock (a block's colour), external (opens a new tab), onClick}. */
  function link(text, href, opts) {
    opts = opts || {};
    var a = el('a', opts.inBlock ? 'alert-link' : 'link-secondary ui-link', text);
    a.href = href || '#';
    if (opts.external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    if (opts.onClick) a.addEventListener('click', function (e) { e.preventDefault(); opts.onClick(e); });
    return a;
  }

  // ---------------------------------------------------------------- messages

  /** A coloured block (info, success, warning or danger): its bold title, its points (or a sentence), a button inside. */
  function block(kind, title, points, button) {
    var box = el('div', 'alert alert-' + kind + ' px-3 py-2 mb-2 ui-block');   // (small text, wherever it is)
    box.setAttribute('data-bs-theme', 'light');   // the same colours in dark mode (Info Zone, Danger Zone...): clearer
    if (title) box.appendChild(el('div', 'fw-semibold mb-1 ui-title', title));
    if (Array.isArray(points)) {
      var ul = el('ul', 'mb-0 ps-3');
      points.forEach(function (t) {
        if (t && typeof t === 'object' && !Array.isArray(t)) {   // {text, points: [...], bold}: a point with points under it
          var li = el('li', t.bold ? 'fw-semibold' : null, t.text);
          var sub = el('ul', 'mb-0 ps-3');
          (t.points || []).forEach(function (x) { sub.appendChild(fill(el('li'), x)); });   // (text, or e.g. a link)
          li.appendChild(sub);
          ul.appendChild(li);
          return;
        }
        ul.appendChild(Array.isArray(t) ? el('li', 'fw-semibold', t[0]) : el('li', null, t));
      });
      box.appendChild(ul);
    } else if (points) {
      box.appendChild(typeof points === 'string' ? el('div', null, points) : points);
    }
    if (button) {
      button.classList.add('mt-2');   // inside the block, under its points
      box.appendChild(button);
    }
    return box;
  }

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

  // ---------------------------------------------------------------- inputs

  /** A row of theme-coloured toggle buttons; onPick(value) when one's picked. */
  function toggle(name, options, current, onPick) {
    var group = el('div', 'btn-group btn-group-sm flex-wrap');
    group.setAttribute('role', 'group');
    options.forEach(function (o) {
      var input = el('input', 'btn-check');
      input.type = 'radio'; input.name = name; input.id = name + '-' + o[0]; input.checked = o[0] === current;
      input.addEventListener('change', function () { onPick(o[0]); });
      var label = el('label', 'btn btn-outline-theme', o[1]);
      label.htmlFor = input.id;
      group.append(input, label);
    });
    return group;
  }
  /**
   * A sticky toggle (as the betting app's Pre-Match / Live / Post-Match): theme-coloured buttons, several can be on,
   * and what's picked is remembered in this browser (under name) for next time. picked: the default before anything's
   * remembered. onChange(values picked) on every change. .picked() gives what's on now. options: [[value, label, note]]
   * (note: small, after the label, e.g. "20 teams"). opts: {remember: false} (the app saves it itself: not in the browser).
   */
  function multiToggle(name, options, picked, onChange, opts) {
    var remember = !(opts && opts.remember === false);
    var key = 'ui.' + name, now = (picked || []).slice();
    try {
      var kept = remember ? JSON.parse(localStorage.getItem(key) || 'null') : null;
      if (Array.isArray(kept)) now = options.map(function (o) { return o[0]; }).filter(function (v) { return kept.indexOf(v) >= 0; });
    } catch (e) { /* the default */ }
    var group = el('div', 'btn-group btn-group-sm flex-wrap');
    group.setAttribute('role', 'group');
    options.forEach(function (o) {
      var input = el('input', 'btn-check');
      input.type = 'checkbox'; input.name = name; input.id = name + '-' + o[0]; input.value = o[0]; input.checked = now.indexOf(o[0]) >= 0;
      input.addEventListener('change', function () {
        now = options.map(function (x) { return x[0]; }).filter(function (v) { return group.querySelector('#' + name + '-' + v).checked; });
        if (remember) try { localStorage.setItem(key, JSON.stringify(now)); } catch (e) { /* this visit only */ }
        if (onChange) onChange(now.slice());
      });
      var label = el('label', 'btn btn-outline-theme', o[1]);
      if (o[2]) label.appendChild(el('span', 'small opacity-75 ms-1', o[2]));
      label.htmlFor = input.id;
      group.append(input, label);
    });
    group.picked = function () { return now.slice(); };
    return group;
  }
  /** The On | Off toggle. */
  function onOff(name, on, onPick) {
    return toggle(name, [[true, 'On'], [false, 'Off']], !!on, onPick);
  }

  /**
   * Tick tiles: several can be picked ([[value, label, note, about], ...]: note after the label, about a line under it);
   * onChange(values picked). opts: {columns: 2 (two to a row on wider screens), disabled: [values]}.
   * .item(value) gives a tile's {box, label, note} (e.g. to change its note, or dim it: item.label.classList).
   */
  function tiles(name, options, picked, onChange, opts) {
    opts = opts || {};
    var cols = opts.columns > 1;
    var row = el('div', (cols ? 'row row-cols-1 row-cols-md-' + opts.columns + ' g-2' : 'd-flex flex-wrap gap-2') + ' ui-tiles');
    var now = (picked || []).slice(), items = {};
    options.forEach(function (o) {
      var lab = el('label', 'ui-tile border rounded px-2 py-1' + (cols ? ' d-flex gap-2 h-100' : ''));
      var box = el('input', 'form-check-input ' + (cols ? 'mt-1 flex-shrink-0' : 'me-1'));
      box.type = 'checkbox'; box.name = name; box.value = o[0]; box.checked = now.indexOf(o[0]) >= 0;
      box.id = name + '-' + o[0];
      box.disabled = (opts.disabled || []).indexOf(o[0]) >= 0;
      box.addEventListener('change', function () {
        now = options.map(function (x) { return x[0]; }).filter(function (v) {
          return v === o[0] ? box.checked : now.indexOf(v) >= 0;
        });
        lab.classList.toggle('ui-tile-on', box.checked);
        if (onChange) onChange(now.slice());
      });
      lab.classList.toggle('ui-tile-on', box.checked);
      var note = el('span', 'text-muted small fw-normal ms-1', o[2] ? '· ' + o[2] : '');
      var head = el('span', 'fw-semibold', o[1]);
      head.appendChild(note);
      if (cols) {
        var words = el('div');
        words.appendChild(head);
        if (o[3]) words.appendChild(el('div', 'text-muted small', o[3]));
        lab.append(box, words);
        var cell = el('div', 'col');
        cell.appendChild(lab);
        row.appendChild(cell);
      } else {
        lab.append(box, head);
        if (o[3]) lab.appendChild(el('div', 'text-muted small', o[3]));
        row.appendChild(lab);
      }
      items[o[0]] = { box: box, label: lab, note: note };
    });
    row.item = function (v) { return items[v]; };
    return row;
  }

  /** A bordered radio choice (Setup's Storage places): title (and a green badge), a muted note under it. */
  function choice(name, value, title, note, checked, badge, onChange) {
    var lab = el('label', 'd-flex gap-2 border rounded px-2 py-1 mb-1');
    lab.style.cursor = 'pointer';
    var r = el('input', 'form-check-input mt-1 flex-shrink-0');
    r.type = 'radio'; r.name = name; r.value = value; r.checked = !!checked;
    if (onChange) r.addEventListener('change', onChange);
    var head = el('div', 'fw-semibold', title);
    if (badge) head.appendChild(el('span', 'badge text-bg-success ms-2 fw-normal', badge));
    var words = el('div');
    words.append(head, el('div', 'text-muted small font-monospace text-break', note));
    lab.append(r, words);
    return lab;
  }

  /**
   * A text box, with buttons in it on the right. opts: {value, placeholder, mask (hidden like a password, with an eye
   * button to show it), buttons: [elements], mono}. Returns the group; its .input is the box.
   */
  function text(opts) {
    opts = opts || {};
    var group = el('div', 'input-group input-group-sm');
    var input = el('input', 'form-control form-control-sm' + (opts.mono || opts.mask ? ' font-monospace' : ''));
    input.type = opts.mask ? 'password' : 'text';
    input.autocomplete = 'off';
    if (opts.value != null) input.value = opts.value;
    if (opts.placeholder) input.placeholder = opts.placeholder;
    group.appendChild(input);
    if (opts.mask) {
      var eye = button(null, { kind: 'outline', size: 'sm', icon: 'eye', title: 'Show' });
      eye.addEventListener('click', function () {
        var hidden = input.type === 'password';
        input.type = hidden ? 'text' : 'password';
        eye.replaceChildren(icon(hidden ? 'eyeOff' : 'eye'));
        eye.title = hidden ? 'Hide' : 'Show';
      });
      group.appendChild(eye);
    }
    fill(group, opts.buttons || []);
    group.input = input;
    return group;
  }
  /**
   * A path box with Browse… in it (the app's own folder browser, core/js/folder-picker.js): pick a folder, or an existing
   * .db file. opts: {value, placeholder, start (where Browse… opens if the box is empty), buttons (more in the box, e.g.
   * Save), onPick(path)}. Returns the group; its .input is the box.
   */
  function pathPicker(opts) {
    opts = opts || {};
    var browse = button('Browse…', { kind: 'outline', size: 'sm', title: 'Pick a folder (or an existing .db file)' });
    var group = text({ value: opts.value, placeholder: opts.placeholder, mono: true, buttons: [browse].concat(opts.buttons || []) });
    var input = group.input;
    input.spellcheck = false;
    browse.addEventListener('click', function () {
      if (!window.FolderPicker) return;
      window.FolderPicker.pick(input.value.trim() || opts.start || '').then(function (p) {
        if (!p) return;
        input.value = p;
        input.dispatchEvent(new Event('input'));
        if (opts.onPick) opts.onPick(p);
      });
    });
    group.browse = browse;
    return group;
  }
  /** A number box. opts: {value, prefix (e.g. '£'), suffix, min, max, step}. Returns the group; .input is the box. */
  function number(opts) {
    opts = opts || {};
    var group = el('div', 'input-group input-group-sm ui-number');
    if (opts.prefix) group.appendChild(el('span', 'input-group-text', opts.prefix));
    var input = el('input', 'form-control form-control-sm text-end');
    input.type = 'number';
    ['min', 'max', 'step'].forEach(function (k) { if (opts[k] != null) input.setAttribute(k, String(opts[k])); });
    if (opts.value != null) input.value = String(opts.value);
    group.appendChild(input);
    if (opts.suffix) group.appendChild(el('span', 'input-group-text', opts.suffix));
    group.input = input;
    return group;
  }
  /** A drop-down: options [[value, label], ...] (or plain values), the one picked; onChange(value). */
  function select(options, value, onChange) {
    var s = el('select', 'form-select form-select-sm w-auto');
    options.forEach(function (o) {
      var v = Array.isArray(o) ? o[0] : o, opt = el('option', null, Array.isArray(o) ? o[1] : o);
      opt.value = v;
      if (v === value) opt.selected = true;
      s.appendChild(opt);
    });
    if (value != null) s.value = value;
    if (onChange) s.addEventListener('change', function () { onChange(s.value); });
    return s;
  }
  /** A search box (a magnifier on its left); onInput(text) as it's typed. Returns the group; .input is the box. */
  function search(placeholder, onInput) {
    var group = el('div', 'input-group input-group-sm ui-search');
    var icn = el('span', 'input-group-text');
    icn.appendChild(icon('search'));
    var input = el('input', 'form-control form-control-sm');
    input.type = 'search';
    input.placeholder = placeholder || 'Search';
    input.addEventListener('input', function () { if (onInput) onInput(input.value.trim()); });
    group.append(icn, input);
    group.input = input;
    return group;
  }
  /** A date box (yyyy-mm-dd). */
  function date(value, onChange) {
    var input = el('input', 'form-control form-control-sm w-auto');
    input.type = 'date';
    if (value) input.value = value;
    if (onChange) input.addEventListener('change', function () { onChange(input.value); });
    return input;
  }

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
   * Template Overlay (inspect.js): each piece made from the kit says which template it is (data-ui) and the options it
   * was made with (data-ui-opts), so the overlay can name it. mark(node, name, opts): an app can name its own pieces.
   */
  function mark(made, name, opts) {
    var node = made && (made.nodeType === 1 ? made : made.el);
    if (!node || !node.setAttribute) return made;
    node.setAttribute('data-ui', name);
    if (opts && typeof opts === 'object' && !Array.isArray(opts) && !opts.nodeType) {
      var keys = Object.keys(opts).filter(function (k) { return opts[k] !== undefined && opts[k] !== null && opts[k] !== false; });
      if (keys.length) node.setAttribute('data-ui-opts', keys.join(', '));
    }
    return made;
  }
  /** The kit's pieces as the overlay names them (buttons, badges, links and the like are left out: too many to label). */
  var NAMES = { page: 'Page Title', card: 'Card', table: 'Table', rows: 'Rows', compare: 'Compare', usage: 'Usage',
    usages: 'Usages', timeline: 'Timeline', chart: 'Chart', grid: 'Grid', tiles: 'Tiles', tile: 'Tile', carousel: 'Carousel', form: 'Form',
    pathPicker: 'Path Picker', toggle: 'Toggle', multiToggle: 'Sticky Toggle', onOff: 'On / Off', choice: 'Choice',
    select: 'Select', search: 'Search', text: 'Text Input', number: 'Number Input', date: 'Date Input', block: 'Block',
    box: 'Box', boxes: 'Boxes', figures: 'Figures', code: 'Code', progressBar: 'Progress Bar', stat: 'Stat', empty: 'Empty',
    inline: 'Inline', heading: 'Heading', para: 'Text', loading: 'Loading', button: 'Button', iconButton: 'Icon Button', link: 'Link',
    badge: 'Badge', chip: 'Chip', avatar: 'Avatar', columns: 'Columns', headButton: 'Head Button' };
  var api = {
    el: el, plural: plural, icon: icon, page: page, card: card, button: button, iconButton: iconButton, link: link,
    busy: busy, block: block, box: box, boxes: boxes, figures: figures, columns: columns, avatar: avatar, details: details,
    modal: modal, profile: profile, confirm: confirm, table: table, rows: rows, compare: compare,
    toggle: toggle, multiToggle: multiToggle, pathPicker: pathPicker, onOff: onOff, tiles: tiles, choice: choice, text: text, number: number, select: select, search: search,
    date: date, heading: heading, para: para, inline: inline, headButton: headButton, code: code, tile: tile, grid: grid, carousel: carousel, form: form, chart: chart, timeline: timeline, ago: ago, badge: badge, chip: chip, progressBar: progressBar, usage: usage, usages: usages, stat: stat, empty: empty, loading: loading, tooltip: tooltip,
    mark: mark
  };
  Object.keys(NAMES).forEach(function (k) {
    var make = api[k];
    api[k] = function (first) { return mark(make.apply(this, arguments), NAMES[k], first); };
  });
  // the kit's own pieces, as it uses them inside each other (a Grid's Tiles, a Form's Rows, a pop-up's Buttons), name
  // themselves too: so the Templates page's overlay shows everything a template's built from
  tile = api.tile; grid = api.grid; rows = api.rows; button = api.button; iconButton = api.iconButton; link = api.link;
  heading = api.heading; para = api.para; badge = api.badge; chip = api.chip; empty = api.empty; loading = api.loading;
  toggle = api.toggle; onOff = api.onOff; multiToggle = api.multiToggle; progressBar = api.progressBar; stat = api.stat;
  table = api.table; inline = api.inline; figures = api.figures; box = api.box; block = api.block; carousel = api.carousel;
  text = api.text; number = api.number; select = api.select; search = api.search; date = api.date; tiles = api.tiles;
  avatar = api.avatar; columns = api.columns; boxes = api.boxes;
  return api;
})();
