// The Setup and Settings pages (templates/core/setup.html, settings.html): the theme, Storage, API keys, Clear Data,
// Delete Local Storage and Reset Default Settings. Needs app.js, ui.js and folder-picker.js loaded first.
//
// An app's own parts of these pages (its script, in the pageEnd slot) use window.Settings:
//   Settings.onLoad(fn)          fn(s) with GET /api/settings's answer, now (if loaded) and after every load
//   Settings.load()              reads the settings again (e.g. after saving one of the app's)
//   Settings.onOff(id, on, save) On | Off buttons in the group with this id; save(on) returns a promise
//   Settings.infoButton(key)     an API's ⓘ (what it's for, its plans, Request API Key), e.g. for a usage box's title
//   Settings.keys                each API's key details by name (from the last load)
//   Settings.usageBar(box, used, limit, text, right)   a usage bar: green, yellow from 75%, red from 90%
// and events on document: 'settings:loaded' (detail: s), 'settings:cleared' (Clear Data done), 'settings:key' (a key
// saved or removed; detail: its name).
window.Settings = (function () {
  var F = window.App, el = F.el;
  function $(id) { return document.getElementById(id); }
  function text() { return window.APP_TEXT || {}; }   // the app's words for the blocks (core/parts.html: pageScripts)
  var SETUP = !!window.SETUP;

  // Bootstrap Icons "eye", "eye-slash" and "info-circle", drawn inline (colour follows the button's text)
  var EYE = ['M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8M1.173 8a13 13 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5s3.879 1.168 5.168 2.457A13 13 0 0 1 14.828 8q-.086.13-.195.288c-.335.48-.83 1.12-1.465 1.755C11.879 11.332 10.119 12.5 8 12.5s-3.879-1.168-5.168-2.457A13 13 0 0 1 1.172 8z',
             'M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M4.5 8a3.5 3.5 0 1 1 7 0 3.5 3.5 0 0 1-7 0'];
  var EYE_SLASH = ['M13.359 11.238C15.06 9.72 16 8 16 8s-3-5.5-8-5.5a7 7 0 0 0-2.79.588l.77.771A6 6 0 0 1 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13 13 0 0 1 14.828 8q-.086.13-.195.288c-.335.48-.83 1.12-1.465 1.755q-.247.248-.517.486z',
                   'M11.297 9.176a3.5 3.5 0 0 0-4.474-4.474l.823.823a2.5 2.5 0 0 1 2.829 2.829zm-2.943 1.299.822.822a3.5 3.5 0 0 1-4.474-4.474l.823.823a2.5 2.5 0 0 0 2.829 2.829',
                   'M3.35 5.47q-.27.24-.518.487A13 13 0 0 0 1.172 8l.195.288c.335.48.83 1.12 1.465 1.755C4.121 11.332 5.881 12.5 8 12.5c.716 0 1.39-.133 2.02-.36l.77.772A7 7 0 0 1 8 13.5C3 13.5 0 8 0 8s.939-1.721 2.641-3.238l.708.709zm10.296 8.884-12-12 .708-.708 12 12z'];
  var INFO_ICON = ['M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16',
                   'm8.93 6.588-2.29.287-.082.38.45.083c.294.07.352.176.288.469l-.738 3.468c-.194.897.105 1.319.808 1.319.545 0 1.178-.252 1.465-.598l.088-.416c-.2.176-.492.246-.686.246-.275 0-.375-.193-.304-.533zM9 4.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0'];
  function icon(paths) {
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', '16'); svg.setAttribute('height', '16'); svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'currentColor'); svg.setAttribute('aria-hidden', 'true');
    paths.forEach(function (d) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.appendChild(p); });
    return svg;
  }

  var listeners = [], last = null;
  function emit(name, detail) {
    var e;
    try { e = new CustomEvent(name, { detail: detail }); } catch (x) { e = new Event(name); e.detail = detail; }
    document.dispatchEvent(e);
  }

  // ---------------------------------------------------------------- API keys

  // false once a key is known not to work (Save tries it; or the app's usage check failing); a saved key counts as valid until then
  var keyValid = {};
  var keys = {};   // each API's key details by name, for its ⓘ
  /** The ⓘ pop-up's key state: [alert class, text]. */
  function keyState(set, valid) {
    return !set ? ['alert-info', 'No API Key Saved']
      : valid === false ? ['alert-danger', '✗ Your API Key Is Invalid'] : ['alert-success', '✓ Your API Key Is Valid'];
  }
  /** The ⓘ pop-up: the key's state, then Used for and Plans as boxes side by side, and Request (or Manage) API Key. */
  function showInfo(k) {
    var have = k.set && keyValid[k.name] !== false;   // a working key saved: manage it rather than request one
    var state = keyState(k.set, keyValid[k.name]);
    $('apiInfoTitle').textContent = k.label;
    var body = $('apiInfoBody');
    body.replaceChildren();
    body.appendChild(el('div', 'alert ' + state[0] + ' px-3 py-2 mb-3 fw-semibold api-key-state', state[1]));
    var grid = el('div', 'row g-2');
    function box(title, items, link) {   // a box each (the UI kit's), side by side
      var col = el('div', 'col-md-6');
      col.appendChild(UI.box(title, items, link));
      grid.appendChild(col);
    }
    var more = null;
    if (k.plansUrl) {
      more = el('a', 'text-muted', 'See the plans');
      more.href = k.plansUrl; more.target = '_blank'; more.rel = 'noopener noreferrer';
    }
    box('Used for', k.uses || []);
    box('Plans', k.plans || [], more);
    body.appendChild(grid);
    $('apiInfoGet').href = k.getKey;
    $('apiInfoGet').textContent = have ? 'Manage API Key' : 'Request API Key';
    bootstrap.Modal.getOrCreateInstance($('apiInfo')).show();
  }
  /** ⓘ: what the API's for, its plans, Request API Key. */
  function infoButton(k) {
    var b = el('button', 'btn btn-link p-0 ms-1 align-baseline text-muted');
    b.type = 'button'; b.title = 'What it\'s used for, plans and how to get a key';
    b.setAttribute('aria-label', b.title);
    b.appendChild(icon(INFO_ICON));
    b.onclick = function () { showInfo(keys[k.name] || k); };
    return b;
  }
  /** Which button a key row shows: true Save (no key saved, or the box isn't the saved key), false Remove. */
  function keyButton(set, saved, typed) {
    return !set || typed.trim() !== saved;
  }
  function keyRow(k) {
    var tr = el('tr');
    var name = el('td', 'text-nowrap fw-semibold pt-2', k.label);
    // its ⓘ by the name (an app can put it elsewhere instead, e.g. on its usage box: <div id="keys" data-info="app">)
    if (SETUP || !$('keys') || $('keys').getAttribute('data-info') !== 'app') name.appendChild(infoButton(k));
    tr.appendChild(name);

    // the key, masked like a password; Show reveals it
    var input = el('input', 'form-control form-control-sm font-monospace');
    input.type = 'password'; input.autocomplete = 'off'; input.spellcheck = false;
    input.value = k.key || '';
    input.placeholder = 'Paste your key';
    var show = el('button', 'btn btn-sm btn-outline-theme d-inline-flex align-items-center');
    show.type = 'button';
    function eye(open) {   // eye: show the key; crossed-out eye: hide it again
      show.replaceChildren(icon(open ? EYE : EYE_SLASH));
      show.title = open ? 'Show the key' : 'Hide the key';
      show.setAttribute('aria-label', show.title);
    }
    eye(true);
    show.onclick = function () {
      var hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      eye(!hidden);
    };
    var group = el('div', 'input-group input-group-sm');
    group.append(input, show);
    var tdIn = el('td', 'w-100'); tdIn.appendChild(group);
    tr.appendChild(tdIn);

    var save = el('button', 'btn btn-sm btn-theme', 'Save');
    save.title = 'Checks the key works, then saves it (' + (k.checkCost || 'free') + '); a key that doesn\'t work isn\'t saved';
    var remove = el('button', 'btn btn-sm btn-outline-theme', 'Remove');
    remove.title = 'Removes this key';
    var tdB = el('td', 'text-nowrap'); [save, remove].forEach(function (b) { tdB.appendChild(b); b.classList.add('ms-1'); });
    tr.appendChild(tdB);
    // one button at a time: the saved key unchanged → Remove; none saved, or the box changed → Save
    function buttons() {
      var showSave = keyButton(k.set, k.key || '', input.value);
      save.classList.toggle('d-none', !showSave);
      remove.classList.toggle('d-none', showSave);
    }
    input.addEventListener('input', buttons);
    buttons();

    function send(value) {
      return F.sendJson('/api/settings/keys/' + k.name, { key: value }).then(function (r) {
        emit('settings:key', k.name);
        // the last thing a new user needed: reload so the menu appears (Setup: its Finish button)
        if (r.ready && !wasReady && !SETUP) { location.reload(); return r; }
        return load().then(function () { return r; });
      });
    }
    save.onclick = function () {
      var v = input.value.trim();
      if (!v) { notify('Paste a key first.', 'warning'); return; }
      save.disabled = true;   // the server tries the key first and only keeps one that works
      send(v).then(function () {
        keyValid[k.name] = true;
        notify(k.label + ' key is valid.', 'success');
      }).catch(function (e) { notify(k.label + ': ' + e.message, 'danger'); })
        .then(function () { save.disabled = false; });
    };
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') save.onclick(); });
    remove.onclick = function () {
      // ask first: without the key, the app can't use that API (and its pages are hidden)
      $('removeKeyTitle').textContent = 'Remove ' + k.label + ' key?';
      $('removeKeyBody').replaceChildren(
        el('p', 'mb-2', 'The app won\'t be able to use ' + k.label + ' until you add a key again.'),
        el('p', 'mb-0 text-muted', 'The app\'s pages are hidden until every key is saved. Your saved data is kept.'));
      var modal = bootstrap.Modal.getOrCreateInstance($('removeKey'));
      $('removeKeyOk').onclick = function () {
        modal.hide();
        send('').then(function () { notify(k.label + ' key removed.', 'success'); })
          .catch(function (e) { notify(e.message, 'danger'); });
      };
      modal.show();
    };
    return tr;
  }

  // ---------------------------------------------------------------- theme, On | Off, usage bars

  /** Theme: one button group, each with a little square of its colour; picked: every page's colours change. */
  function themes(list, current) {
    var group = $('themes');
    if (!group) return;
    group.replaceChildren();
    list.forEach(function (t) {
      var input = el('input', 'btn-check');
      input.type = 'radio'; input.name = 'theme'; input.id = 'theme-' + t.key; input.checked = t.key === current;
      input.addEventListener('change', function () {
        F.sendJson('/api/settings/theme?key=' + encodeURIComponent(t.key)).then(function () {
          var root = document.documentElement.style;   // the new colours straight away
          root.setProperty('--theme', t.color); root.setProperty('--theme-hover', t.hover); root.setProperty('--theme-rgb', t.rgb);
          root.setProperty('--theme-text', t.text); root.setProperty('--theme-text-rgb', t.textRgb); root.setProperty('--theme-ink', t.ink);
          root.setProperty('--theme-accent', t.accent || '#ffffff');
        }).catch(function (e) { notify(e.message, 'danger'); });
      });
      var label = el('label', 'btn btn-outline-theme text-nowrap d-inline-flex align-items-center gap-1');
      label.htmlFor = input.id;
      var sw = el('span');
      sw.style.cssText = 'display:inline-block;width:.75rem;height:.75rem;border-radius:.2rem;border:1px solid rgba(255,255,255,.6);' +
        'box-shadow:0 0 0 1px rgba(0,0,0,.2);background:' + t.color;
      label.append(sw, document.createTextNode(t.name));
      group.append(input, label);
    });
  }

  /** On | Off buttons in the group with this id; save(on) saves the choice (a promise). */
  function onOff(id, current, save) {
    var group = $(id);
    if (!group) return;
    group.replaceChildren(UI.toggle(id, [[true, 'On'], [false, 'Off']], current, function (on) {
      save(on).catch(function (e) { notify(e.message, 'danger'); });
    }));
  }

  /** The usage bar's colour by how much is used, at GitHub's budget alert points: green, yellow from 75%, red from 90%. */
  function barColour(pct) {
    return pct >= 90 ? 'bg-danger' : pct >= 75 ? 'bg-warning' : 'bg-success';
  }
  /** A usage bar in box: used of limit, the text under it, and on its right (if given) [text, tooltip]. */
  function usageBar(box, used, limit, text, right) {
    box.replaceChildren();
    if (!(limit > 0) || used === null || isNaN(used)) {
      box.appendChild(el('div', 'small text-muted', text || 'Usage shows after the first call.'));
      return;
    }
    var pct = Math.max(0, Math.min(100, 100 * used / limit));
    var outer = el('div', 'progress');
    outer.style.height = '.4rem';
    outer.setAttribute('role', 'progressbar');
    outer.setAttribute('aria-valuenow', String(Math.round(pct)));
    var inner = el('div', 'progress-bar ' + barColour(pct));
    inner.style.width = pct + '%';
    outer.appendChild(inner);
    var under = el('div', 'small text-muted mt-1 d-flex justify-content-between gap-3');
    under.appendChild(el('span', '', text));
    if (right) {
      var r = el('span', 'fw-semibold text-body text-nowrap', right[0]);
      r.title = right[1];
      under.appendChild(r);
    }
    box.append(outer, under);
  }

  // ---------------------------------------------------------------- load

  var wasReady = true;   // set up when the page loaded
  function load() {
    return F.getJson('/api/settings').then(function (s) {
      last = s;
      wasReady = s.ready !== false;
      if (window.setupState) window.setupState({ ready: s.ready === true });
      keys = {};
      (s.keys || []).forEach(function (k) { keys[k.name] = k; });
      if ($('keys')) {
        var t = el('table', 'table table-sm align-top mb-0'), tb = el('tbody');
        (s.keys || []).forEach(function (k) { tb.appendChild(keyRow(k)); });
        t.appendChild(tb);
        $('keys').replaceChildren(t);
      }
      themes(s.themes || [], s.theme);
      listeners.forEach(function (fn) { fn(s); });
      emit('settings:loaded', s);
      return s;
    }).catch(function (e) {
      if ($('keys')) $('keys').replaceChildren(el('span', 'text-danger', 'Couldn\'t load settings: ' + e.message));
    });
  }

  // ---------------------------------------------------------------- Storage

  function storage() {
    if (!$('storage')) return;
    F.getJson('/api/settings/storage').then(drawStorage)
      .catch(function (e) { $('storage').replaceChildren(el('span', 'text-danger', 'Couldn\'t read the storage: ' + e.message)); });
  }
  /**
   * The Registry row (where the database's location is remembered) and the Database row: the .db file's path, Browse…
   * (the app's own folder browser) and Save. Under it the file's size and when it last saved. Setup, nothing saved
   * yet: the quick places (Documents, OneDrive) and Somewhere else…, saved by its Next.
   */
  function drawStorage(st) {
    var box = $('storage');
    box.replaceChildren();
    if (window.setupState) window.setupState({ chosen: !!st.chosen });
    if (!st.chosen) {
      box.appendChild(UI.block('info', 'Where should the app keep your data?', 'This app saves everything into a .db file on ' +
        'your computer. Choose a location below for a new .db file, or select an existing .db file.'));
    } else if (SETUP) {   // Setup, saved: still a word on where it is (Settings doesn't need it once set up)
      box.appendChild(UI.block('info', 'Where your data is kept',
        'Everything the app saves goes into the .db file below. You can move it later in Settings.'));
    }
    var choices = null;   // Setup, nothing saved yet: the quick places, then Somewhere else… (the Database box)
    if (SETUP && !st.chosen) {
      choices = el('div', 'mb-2 storage-choices');
      box.appendChild(choices);
      F.getJson('/api/settings/storage/places').then(function (r) {
        (r.places || []).forEach(function (p, i) {
          choices.appendChild(placeChoice(p.file, p.name + (i === 0 ? ' (recommended)' : p.name === 'OneDrive' ? ' (synced)' : ''),
            p.file, i === 0, p.exists));
        });
        choices.appendChild(placeChoice('other', 'Somewhere else…', 'Pick a folder, or an existing .db file', false));
        otherShown();
      });
    }
    function placeChoice(value, title, note, checked, hasData) {   // the UI kit's choice; existing data: a green badge
      return UI.choice('storagePlace', value, title, note, checked, hasData ? 'Existing data found: it will be used' : null, otherShown);
    }
    function otherShown() {   // the Database box (and Browse…) only with Somewhere else… picked
      var p = document.querySelector('input[name="storagePlace"]:checked');
      if (dbRow) dbRow.classList.toggle('d-none', !(p && p.value === 'other'));
    }
    var dbRow = null;
    var t = el('table', 'table table-sm align-top mb-0'), tb = el('tbody'), tr = el('tr');
    // Registry: where the location is remembered, its key in a box that can't be edited; nothing yet: red "Not registered"
    var reg = el('tr');
    reg.appendChild(el('td', 'text-nowrap fw-semibold pt-2', st.registry || 'Registry'));
    var regTd = el('td', 'w-100 pt-2');
    var keyBox = el('input', 'form-control form-control-sm font-monospace storage-state' + (st.chosen ? '' : ' is-invalid'));
    keyBox.type = 'text'; keyBox.disabled = true;
    keyBox.value = st.chosen && st.registryKey ? st.registryKey : '';
    keyBox.placeholder = 'Not registered';
    keyBox.title = st.registryKey || '';
    regTd.appendChild(keyBox);
    reg.appendChild(regTd);
    reg.appendChild(el('td'));
    if (st.chosen || !SETUP) tb.appendChild(reg);   // (Setup: only once saved, not an empty red box at first)
    tr.appendChild(el('td', 'text-nowrap fw-semibold pt-2', 'Database'));
    if (choices) { dbRow = tr; tr.classList.add('d-none'); }   // (Setup: shown with Somewhere else…)
    var input = el('input', 'form-control form-control-sm font-monospace');
    input.type = 'text'; input.spellcheck = false; input.autocomplete = 'off';
    input.placeholder = st.chosen ? 'Full path of the .db file' : 'Press Browse… to pick where to keep your data';
    input.value = st.chosen ? (st.next || st.file) : '';   // nothing saved yet: empty
    var tdIn = el('td', 'w-100');
    var browse = el('button', 'btn btn-sm btn-outline-theme', 'Browse…');
    browse.type = 'button';
    browse.title = 'Pick a folder (or an existing .db file)';
    browse.onclick = function () {
      window.FolderPicker.pick(input.value.trim() || st.suggested).then(function (p) {   // the app's own folder browser
        if (p) { input.value = p; input.dispatchEvent(new Event('input')); }
      });
    };
    var pathGroup = el('div', 'input-group input-group-sm');   // Browse… is part of the box (like a key's Show button)
    pathGroup.append(input, browse);
    tdIn.appendChild(pathGroup);
    var mb = st.size >= 0 ? (st.size / 1048576).toFixed(1) + ' MB' : '';
    var when = st.modified ? new Date(st.modified).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    if (!(SETUP && !st.file)) tdIn.appendChild(el('div', 'text-muted small mt-1', !st.file ? 'Not saved to a file yet: the app keeps everything ' +
      'in memory until you press Save.' : (st.chosen ? '' : 'Now at ' + st.file + ' · ') +
      [mb, when ? 'last saved ' + when : ''].filter(Boolean).join(' · ')));
    if (st.next) {
      var warn = el('div', 'alert alert-warning px-3 py-2 mt-2 mb-0');
      warn.appendChild(document.createTextNode('Restart the app to load this database. Until then it keeps saving to '));
      warn.appendChild(el('code', 'text-break', st.file));
      warn.appendChild(document.createTextNode('.'));
      tdIn.appendChild(warn);
    }
    tr.appendChild(tdIn);
    var save = el('button', 'btn btn-sm btn-theme ms-1', 'Save');
    save.type = 'button';
    save.title = 'Keep everything in this file: a new file gets a copy of your data (the old one is kept), an existing one is used as it is';
    var tdB = el('td', 'text-nowrap');
    if (!SETUP) tdB.appendChild(save);   // (Setup: its Next saves)
    tr.appendChild(tdB);
    tb.appendChild(tr);
    t.appendChild(tb);
    box.appendChild(t);

    // Setup's Next: saves the place picked (or the path typed), then goes on; already saved and unchanged: just goes on
    window.setupSaveStorage = function () {
      var picked = document.querySelector('input[name="storagePlace"]:checked');
      var v = picked && picked.value !== 'other' ? picked.value : input.value.trim();
      if (!v) { notify('Type or browse to where the database file should go first.', 'warning'); return Promise.reject(); }
      if (st.chosen && v === (st.next || st.file)) return Promise.resolve();
      return choose(v);
    };
    function choose(path) {
      save.disabled = true;
      return F.sendJson('/api/settings/storage', { path: path }).then(function (r) {
        notify(r.copied ? 'Your data is now kept in ' + r.file + ' (the old file is still there).'
          : r.opened ? 'Carrying on with the data in ' + r.file + '.'
          : r.existing ? 'Restart the app to load the database at ' + r.file + '.'
          : 'Your data is kept in ' + r.file + '.', 'success');
        if (r.ready && !wasReady && !SETUP) { location.reload(); return; }   // the last setup step: the menu appears
        drawStorage(r);
        if (r.opened) load();   // an existing database: its keys (and settings) are there now
      }).catch(function (e) { notify(e.message, 'danger'); save.disabled = false; throw e; });
    }
    save.onclick = function () {
      var v = input.value.trim();
      if (!v) { notify('Type the full path of the .db file first.', 'warning'); return; }
      if (st.chosen && v === (st.next || st.file)) { notify('That\'s the file in use already.', 'info'); return; }
      choose(v).catch(function () {});
    };
    actions(st);
  }

  /**
   * Clear Data and Delete Local Storage (Settings: in the Storage card's footer, side by side): a block each saying
   * what it does, its button inside. Each asks first in its pop-up.
   */
  function actions(st) {
    var footer = $('storageActions');
    if (!footer || SETUP) return;
    var row = el('div', 'row g-2');
    footer.replaceChildren(row);
    function block(kind, title, points, button) {
      var b = UI.block(kind, title, points, button);
      b.classList.remove('mb-2');
      b.classList.add('mb-0', 'h-100');
      var col = el('div', 'col-md-6');
      col.appendChild(b);
      row.appendChild(col);
    }
    var clear = el('button', 'btn btn-sm btn-info-emphasis', 'Clear Data');   // filled with its block's text colour
    clear.type = 'button';
    clear.title = 'Empties the app\'s data but keeps your settings and keys (asks first)';
    clear.disabled = !st.chosen;
    var del = el('button', 'btn btn-sm btn-danger-emphasis', 'Delete Local Storage');
    del.type = 'button';
    del.title = 'Deletes all your data (asks first)';
    del.disabled = !st.chosen;
    block('info', 'Clear your data', text().clear || [], clear);
    block('danger', 'Delete your local storage', (text()['delete'] || []).concat([['This can\'t be undone!', true]]), del);

    clear.onclick = function () {
      var modal = bootstrap.Modal.getOrCreateInstance($('clearData'));
      $('clearDataOk').onclick = function () {
        $('clearDataOk').disabled = true;
        F.sendJson('/api/settings/storage/clear').then(function (r) {
          modal.hide();
          notify(text().cleared || 'Data cleared. Your settings and keys are kept.', 'success');
          drawStorage(r);
          emit('settings:cleared', r);
        }).catch(function (e) { notify(e.message, 'danger'); })
          .then(function () { $('clearDataOk').disabled = false; });
      };
      modal.show();
    };
    del.onclick = function () {
      var modal = bootstrap.Modal.getOrCreateInstance($('deleteData'));
      var confirm = $('deleteDataConfirm'), ok = $('deleteDataOk');
      confirm.value = '';
      ok.disabled = true;
      confirm.oninput = function () { ok.disabled = confirm.value.trim() !== 'DELETE'; };
      ok.onclick = function () {
        if (confirm.value.trim() !== 'DELETE') return;
        ok.disabled = true;
        F.sendJson('/api/settings/storage/delete').then(function () {
          modal.hide();
          try { localStorage.clear(); } catch (e) {}   // this browser's remembered bits too: a blank restart
          location.reload();   // keys, settings and the location are gone: back to Setup
        }).catch(function (e) { notify(e.message, 'danger'); ok.disabled = false; });
      };
      modal.show();
      setTimeout(function () { confirm.focus(); }, 300);
    };
  }

  // Storage's footer (Clear Data, Delete Local Storage) is for Local: hidden on the Cloud Backup tab
  document.querySelectorAll('[data-bs-target="#storage"], [data-bs-target="#storageCloud"]').forEach(function (t) {
    t.addEventListener('shown.bs.tab', function () {
      if ($('storageActions')) $('storageActions').classList.toggle('d-none', t.getAttribute('data-bs-target') === '#storageCloud');
    });
  });

  // General's Reset Default Settings: asks first, then every setting back to its default (keys and data kept);
  // the page loads again with them
  (function () {
    var btn = $('resetSettings');
    if (!btn) return;
    btn.onclick = function () {
      var modal = bootstrap.Modal.getOrCreateInstance($('resetSettingsModal'));
      $('resetSettingsOk').onclick = function () {
        $('resetSettingsOk').disabled = true;
        F.sendJson('/api/settings/reset').then(function () { location.reload(); })
          .catch(function (e) { $('resetSettingsOk').disabled = false; notify('Couldn\'t reset: ' + e.message, 'danger'); });
      };
      modal.show();
    };
  })();

  storage();
  load();

  return {
    load: load,
    onLoad: function (fn) { listeners.push(fn); if (last) fn(last); },
    onOff: onOff,
    infoButton: infoButton,
    usageBar: usageBar,
    keyValid: keyValid,
    get keys() { return keys; },
    // for tests
    _keyButton: keyButton, _keyState: keyState, _barColour: barColour
  };
})();
