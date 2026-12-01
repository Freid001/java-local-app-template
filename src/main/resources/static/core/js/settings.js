// The Setup and Settings pages (templates/core/setup.html, settings.html): the theme, Storage, API keys, Clear Data,
// Delete Local Storage and Reset Default Settings, built from the templates (cards.js: Cards.tabs, Cards.inputs,
// Footers.zone, Footers.side) and the kit's pop-ups (UI.modal, UI.confirm). Needs app.js, ui.js, cards.js and
// folder-picker.js loaded first.
//
// An app's own parts of these pages (its script, in the pageEnd slot) use window.Settings:
//   Settings.onLoad(fn)          fn(s) with GET /api/settings's answer, now (if loaded) and after every load
//   Settings.load()              reads the settings again (e.g. after saving one of the app's)
//   Settings.onOff(id, on, save) On | Off buttons in the group with this id; save(on) returns a promise
//   Settings.infoButton(key)     an API's ⓘ (what it's for, its plans, Request API Key), e.g. for a usage box's title
//   Settings.keys                each API's key details by name (from the last load)
//   Settings.usageBar(box, used, limit, text, right)   a usage bar: green, yellow from 75%, red from 90%
//   Settings.showInfo(key)                           a key's ⓘ pop-up: what it's for, its plans, getting a key
// and events on document: 'settings:loaded' (detail: s), 'settings:cleared' (Clear Data done), 'settings:key' (a key
// saved or removed; detail: its name).
window.Settings = (function () {
  var F = window.App, el = F.el;
  function $(id) { return document.getElementById(id); }
  function text() { return window.APP_TEXT || {}; }   // the app's words for the blocks (core/parts.html: pageScripts)
  var SETUP = !!window.SETUP;

  /** An app's own boxes for a pop-up (UiSlot resetBoxes, clearBoxes, deleteBoxes: kept in a <template> by the page). */
  function slotBoxes(id) {
    var t = $(id), src = t && (t.content || t);   // (a <template>'s parts are in its content)
    if (!src || !(src.children && src.children.length) && !src.textContent.trim()) return null;
    var d = el('div', 'mt-2');
    if (t.content) d.appendChild(t.content.cloneNode(true)); else Array.prototype.slice.call(src.childNodes).forEach(function (n) { d.appendChild(n); });
    return d;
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
  /** The ⓘ pop-up (the kit's): the key's state, then Used for and Plans as boxes side by side, and Request (or Manage) API Key. */
  function showInfo(k) {
    var have = k.set && keyValid[k.name] !== false;   // a working key saved: manage it rather than request one
    var state = keyState(k.set, keyValid[k.name]);
    var more = null;
    if (k.plansUrl) more = UI.link('See the plans', k.plansUrl, { external: true });
    UI.modal({ title: k.label, body: [el('div', 'alert ' + state[0] + ' px-3 py-2 mb-3 fw-semibold api-key-state', state[1]),
      UI.boxes([UI.box('Used for', k.uses || []), UI.box('Plans', k.plans || [], more)])],
      buttons: [{ label: 'Close', kind: 'secondary' },
        { label: have ? 'Manage API Key' : 'Request API Key', onClick: function () { window.open(k.getKey, '_blank', 'noopener'); } }] });
  }
  /** ⓘ: what the API's for, its plans, Request API Key (the kit's icon button). */
  function infoButton(k) {
    return UI.iconButton('info', 'What it\'s used for, plans and how to get a key', function () { showInfo(keys[k.name] || k); });
  }
  /** Which button a key row shows: true Save (no key saved, or the box isn't the saved key), false Remove. */
  function keyButton(set, saved, typed) {
    return !set || typed.trim() !== saved;
  }
  /**
   * A key's row (as Cards.inputs / UI.rows: the name, then the control): its name with ⓘ, then the kit's masked box
   * (Show reveals it) with Save or Remove in it: one at a time (the saved key unchanged → Remove; else Save).
   */
  function keyRow(k) {
    var name = el('span', null, k.label);
    // its ⓘ by the name (an app can put it elsewhere instead, e.g. on its usage box: <div id="keys" data-info="app">)
    if (SETUP || !$('keys') || $('keys').getAttribute('data-info') !== 'app') name.appendChild(infoButton(k));
    var save = UI.button('Save', { size: 'sm', title: 'Checks the key works, then saves it (' + (k.checkCost || 'free') +
      '); a key that doesn\'t work isn\'t saved' });
    var remove = UI.button('Remove', { size: 'sm', kind: 'outline', title: 'Removes this key' });
    var box = UI.text({ value: k.key || '', mask: true, placeholder: 'Paste your key', buttons: [save, remove] });
    var input = box.input;
    input.spellcheck = false;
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
      // ask first (the kit's Confirmation): without the key, the app can't use that API (and its pages are hidden)
      UI.confirm({ title: 'Remove ' + k.label + ' Key', ok: 'Remove', block: ['The app won\'t be able to use ' + k.label +
        ' until you add a key again', 'The app\'s pages are hidden until every key is saved', 'Your saved data is kept'] })
        .then(function (yes) {
          if (!yes) return;
          send('').then(function () { notify(k.label + ' key removed.', 'success'); }).catch(function (e) { notify(e.message, 'danger'); });
        });
    };
    return [name, box];
  }

  // ---------------------------------------------------------------- theme, On | Off, usage bars

  /** Mode: Light | Dark | Auto (as the computer is set), under Theme; picked: the page changes straight away. */
  function modes(current) {
    if (!$('modes')) return;
    $('modes').replaceChildren(UI.toggle('mode', [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Auto']], current, function (m) {
      if (window.applyMode) window.applyMode(m);
      F.sendJson('/api/settings/mode?key=' + encodeURIComponent(m)).catch(function (e) { notify(e.message, 'danger'); });
    }));
  }

  /**
   * The app's declared settings (AppSetting): each control drawn into the element with the id setting-{key} (the
   * General card has one for each of its own; the app's page puts the rest). A change is saved, then
   * 'settings:changed' is emitted with {key, value} (On | Off: true / false; Many: the values picked).
   */
  var appValues = {};
  function appSettings(list) {
    list.forEach(function (a) {
      appValues[a.key] = a.value;
      var box = $('setting-' + a.key);
      if (!box) return;
      var name = 'setting-' + a.key;
      function saved(value) {
        var wire = Array.isArray(value) ? value.join(',') : value === true ? 'on' : value === false ? 'off' : value;
        return F.sendJson('/api/settings/app/' + a.key + '?value=' + encodeURIComponent(wire)).then(function () {
          appValues[a.key] = value;
          emit('settings:changed', { key: a.key, value: value });
        }).catch(function (e) { notify(e.message, 'danger'); });
      }
      var control = a.kind === 'ON_OFF' ? UI.toggle(name, [[true, 'On'], [false, 'Off']], a.value === true, saved)
        : a.kind === 'CHOICE' ? UI.toggle(name, a.options, a.value, saved)
        : manyToggle(name, a.options, a.value || [], saved);
      box.replaceChildren(control);
    });
  }
  /** Any of a few (checkboxes as a button group): onChange(values picked) on every change. Not remembered in the browser. */
  function manyToggle(name, options, picked, onChange) {
    var group = el('div', 'btn-group btn-group-sm flex-wrap');
    group.setAttribute('role', 'group');
    options.forEach(function (o) {
      var input = el('input', 'btn-check');
      input.type = 'checkbox'; input.name = name; input.id = name + '-' + o[0]; input.checked = picked.indexOf(o[0]) >= 0;
      input.addEventListener('change', function () {
        onChange(options.map(function (x) { return x[0]; }).filter(function (v) { return group.querySelector('#' + name + '-' + v).checked; }));
      });
      var label = el('label', 'btn btn-outline-theme', o[1]);
      label.htmlFor = input.id;
      group.append(input, label);
    });
    return group;
  }
  /**
   * Shows a declared setting as shown (value) and locked, or unlocks it again with what's saved (shown undefined):
   * e.g. a setting that does nothing while another is off. What's saved is kept.
   */
  function lockSetting(key, locked, shown) {
    var box = $('setting-' + key);
    if (!box) return;
    var saved = appValues[key];
    box.querySelectorAll('input').forEach(function (input) {
      var v = input.id.slice(('setting-' + key + '-').length);
      var now = locked ? shown : saved;
      input.disabled = !!locked;
      input.checked = Array.isArray(now) ? now.indexOf(v) >= 0 : String(now) === v;
    });
  }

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
          root.setProperty('--theme-text', t.text); root.setProperty('--theme-text-rgb', t.textRgb); root.setProperty('--theme-ink', t.ink); document.documentElement.setAttribute('data-theme', t.key);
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

  /** A usage bar's colour (as the kit's UI.progressBar): green, yellow from 75%, red from 90%. */
  function barColour(pct) {
    return pct >= 90 ? 'bg-danger' : pct >= 75 ? 'bg-warning' : 'bg-success';
  }
  /** A usage bar in box (the kit's UI.progressBar): used of limit, the text under it, and on its right (if given) [text, tooltip]. */
  function usageBar(box, used, limit, text, right) {
    box.replaceChildren(UI.progressBar(used, limit, text || 'Usage shows after the first call.', right));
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
      if ($('keys')) $('keys').replaceChildren(UI.rows((s.keys || []).map(keyRow)));
      themes(s.themes || [], s.theme);
      modes(s.mode || 'auto');
      appSettings(s.appSettings || []);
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
    // Registry: where the location is remembered, its key in a box that can't be edited; nothing yet: red "Not registered"
    var keyBox = UI.text({ value: st.chosen && st.registryKey ? st.registryKey : '', placeholder: 'Not registered', mono: true });
    keyBox.input.classList.add('storage-state');
    if (!st.chosen) keyBox.input.classList.add('is-invalid');
    keyBox.input.disabled = true;
    keyBox.input.title = st.registryKey || '';
    // Database: the .db file's path, Browse… (the app's own folder browser) and Save in the box (UI.pathPicker)
    var save = UI.button('Save', { size: 'sm', title: 'Keep everything in this file: a new file gets a copy of your data (the old one is kept), ' +
      'an existing one is used as it is' });
    var path = UI.pathPicker({ value: st.chosen ? (st.next || st.file) : '', start: st.suggested, buttons: SETUP ? [] : [save],   // (Setup: its Next saves)
      placeholder: st.chosen ? 'Full path of the .db file' : 'Press Browse… to pick where to keep your data' });
    var input = path.input;
    var cell = [path];
    var mb = st.size >= 0 ? (st.size / 1048576).toFixed(1) + ' MB' : '';
    var when = st.modified ? new Date(st.modified).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    if (!(SETUP && !st.file)) cell.push(el('div', 'text-muted small mt-1', !st.file ? 'Not saved to a file yet: the app keeps everything ' +
      'in memory until you press Save.' : (st.chosen ? '' : 'Now at ' + st.file + ' · ') +
      [mb, when ? 'last saved ' + when : ''].filter(Boolean).join(' · ')));
    if (st.next) {
      var warn = el('div', 'alert alert-warning px-3 py-2 mt-2 mb-0');
      warn.appendChild(document.createTextNode('Restart the app to load this database. Until then it keeps saving to '));
      warn.appendChild(el('code', 'text-break', st.file));
      warn.appendChild(document.createTextNode('.'));
      cell.push(warn);
    }
    var rows = [];
    if (st.chosen || !SETUP) rows.push([st.registry || 'Registry', keyBox]);   // (Setup: only once saved, not an empty red box at first)
    rows.push(['Database', cell]);
    var table = UI.rows(rows);
    box.appendChild(table);
    if (choices) { var trs = table.querySelectorAll('tr'); dbRow = trs[trs.length - 1]; dbRow.classList.add('d-none'); }   // (Setup: shown with Somewhere else…)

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
   * Clear Data and Delete Local Storage (Settings: the Storage card's footer, Footers.side): an Info Zone and a Danger
   * Zone (Footers.zone), each saying what it does, its button inside; each asks first (the kit's Confirmation, and
   * Danger Confirmation with DELETE to type), with the app's own boxes under its block.
   */
  function actions(st) {
    var footer = $('storageActions');
    if (!footer || SETUP) return;
    var clear = UI.button('Clear Data', { kind: 'info', size: 'sm', title: 'Empties the app\'s data but keeps your settings and keys (asks first)', disabled: !st.chosen });
    var del = UI.button('Delete Local Storage', { kind: 'danger-block', size: 'sm', title: 'Deletes all your data (asks first)', disabled: !st.chosen });
    var dangerPoints = (text()['delete'] || []).concat([['This can\'t be undone!', true]]);
    footer.replaceChildren(Footers.side([Footers.zone('info', 'Clear your data', text().clear || [], clear),
      Footers.zone('danger', 'Delete your local storage', dangerPoints, del)]));
    clear.onclick = function () {
      UI.confirm({ title: 'Clear Data', ok: 'Clear Data', block: text().clear || [], extra: slotBoxes('clearBoxes') }).then(function (yes) {
        if (!yes) return;
        F.sendJson('/api/settings/storage/clear').then(function (r) {
          notify(text().cleared || 'Data cleared. Your settings and keys are kept.', 'success');
          drawStorage(r);
          emit('settings:cleared', r);
        }).catch(function (e) { notify(e.message, 'danger'); });
      });
    };
    del.onclick = function () {
      UI.confirm({ title: 'Delete Local Storage', ok: 'Delete Local Storage', danger: true, typeToConfirm: 'DELETE', block: dangerPoints,
        extra: slotBoxes('deleteBoxes') }).then(function (yes) {
        if (!yes) return;
        F.sendJson('/api/settings/storage/delete').then(function () {
          try { localStorage.clear(); } catch (e) {}   // this browser's remembered bits too: a blank restart
          location.reload();   // keys, settings and the location are gone: back to Setup
        }).catch(function (e) { notify(e.message, 'danger'); });
      });
    };
  }

  // ---------------------------------------------------------------- the Settings page's cards (from the templates)

  /** General's footer: an Info Zone with Reset Default Settings (asks first: the kit's Confirmation, then reloads). */
  // Template Overlay (Settings only): the overlay's On | Off, kept in this browser (inspect.js)
  if (window.Inspect) onOff('showTemplates', Inspect.isOn(), function (on) { Inspect.set(on); return Promise.resolve(); });

  (function () {
    var foot = $('generalFooter');
    if (!foot) return;
    var reset = UI.button('Reset Default Settings', { kind: 'info', size: 'sm', title: 'Puts every setting back to the defaults (asks first)' });
    reset.id = 'resetSettings';
    foot.replaceChildren(Footers.zone('info', 'Reset your settings', text().reset || [], reset));
    reset.onclick = function () {
      UI.confirm({ title: 'Reset Default Settings', ok: 'Reset Default Settings', block: text().reset || [], extra: slotBoxes('resetBoxes') })
        .then(function (yes) {
          if (!yes) return;
          F.sendJson('/api/settings/reset').then(function () { location.reload(); })
            .catch(function (e) { notify('Couldn\'t reset: ' + e.message, 'danger'); });
        });
    };
  })();

  /**
   * Storage (Cards.inputs, a Card Inputs): Local (where the data's kept: #storage) and Cloud Backup (coming later); its footer (Clear
   * Data, Delete Local Storage: #storageActions) is Local's, hidden on Cloud Backup.
   */
  (function () {
    var spot = $('storageCard');
    if (!spot) return;
    var local = el('div', null), actionsFoot = el('div', null);
    local.id = 'storage';
    local.appendChild(el('span', 'text-muted', 'Loading…'));
    actionsFoot.id = 'storageActions';
    var card = Cards.inputs({ title: 'Storage', footer: actionsFoot, tabs: [
      ['Local', { body: local }, function () { actionsFoot.classList.remove('d-none'); }],
      ['Cloud Backup', { body: el('span', 'text-muted', 'Coming later') }, function () { actionsFoot.classList.add('d-none'); }]] });
    spot.replaceWith(card);
  })();

  /** API Keys (Cards.inputs: a row each, #keys), unless the app has its own card (with an id="keys" in it). */
  (function () {
    var spot = $('keysCard');
    if (!spot) return;
    var card = Cards.inputs({ title: 'API Keys', rows: [] });
    card.querySelector('.card-body').id = 'keys';
    spot.replaceWith(card);
  })();

  storage();
  load();

  return {
    load: load,
    onLoad: function (fn) { listeners.push(fn); if (last) fn(last); },
    onOff: onOff,
    infoButton: infoButton,
    usageBar: usageBar,
    showInfo: function (k) { showInfo(keys[k.name] || k); },
    /** A declared setting's value now (On | Off: true / false; Many: an array). */
    appValue: function (key) { return appValues[key]; },
    lockSetting: lockSetting,
    keyValid: keyValid,
    get keys() { return keys; },
    // for tests
    _keyButton: keyButton, _keyState: keyState, _barColour: barColour
  };
})();
