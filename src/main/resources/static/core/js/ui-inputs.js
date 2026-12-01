// The UI kit, part: Inputs: toggles, On | Off, tick tiles, choices, text, numbers, drop-downs, search, dates, the path picker.
// Loaded after ui.js (the kit's core: UI.el, UI.define), as every part; ui.js lists the whole kit.
(function (UI) {
  var el = UI._core.el, fill = UI._core.fill, icon = UI._core.icon;
  // (the kit's pieces from its other parts, called as they're defined)
  function badge() { return UI.badge.apply(this, arguments); }
  function box() { return UI.box.apply(this, arguments); }
  function button() { return UI.button.apply(this, arguments); }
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


  UI.define({ choice: choice, date: date, multiToggle: multiToggle, number: number, onOff: onOff, pathPicker: pathPicker, search: search, select: select, text: text, tiles: tiles, toggle: toggle });
  // the kit's own pieces, as it uses them inside each other, name themselves too (Template Overlay)
  date = UI.date; multiToggle = UI.multiToggle; number = UI.number; onOff = UI.onOff; search = UI.search; select = UI.select; text = UI.text; tiles = UI.tiles; toggle = UI.toggle;
})(window.UI);
