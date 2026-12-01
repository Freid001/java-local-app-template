// The app's own folder browser (Storage's Browse…, in Settings and Setup): the Folder Picker pop-up template, made of
// the kit's pieces (UI.modal, its buttons, links, a table and text boxes) each time it opens.
// FolderPicker.pick(start) resolves to the .db file's full path picked, or null if cancelled.
// Needs app.js (App.getJson / sendJson) and ui.js loaded first.
window.FolderPicker = (function () {
  var F = window.App, el = UI.el;

  /**
   * A pop-up like the others listing this computer's folders and .db files (the app runs here, so it can): quick places
   * (Home, Documents, Desktop, each drive), where it is (each part a link), the folders and .db files in it (click one:
   * in, or use that file), a new folder, the file's name, and Cancel / Use This Folder. Resolves to the .db file's full
   * path picked, or null if cancelled.
   */
  function pick(start) {
    var cur = null, sep = '\\', done = false, resolve;
    var startDir = start || '';
    var cut = Math.max(startDir.lastIndexOf('\\'), startDir.lastIndexOf('/'));
    var fileName = (window.APP || {}).dbFile || 'data.db';
    if (/\.db$/i.test(startDir) && cut > 0) { fileName = startDir.slice(cut + 1); startDir = startDir.slice(0, cut); }

    var quick = el('div', 'mb-2'), path = el('div', 'mb-2 text-break'), list = el('div', 'mb-2');
    quick.id = 'folderPickerQuick'; path.id = 'folderPickerPath'; list.id = 'folderPickerList';
    var newFolder = UI.text({ placeholder: 'New folder name', buttons: [UI.button('New Folder', { kind: 'outline', size: 'sm', onClick: makeFolder })] });
    newFolder.classList.add('mb-2');
    newFolder.input.id = 'folderPickerNewName';
    var name = UI.text({ value: fileName, mono: true });
    name.input.id = 'folderPickerName';

    var m = UI.modal({ ui: 'Pop-up: Folder Picker', title: 'Choose a Folder', size: 'lg',
      body: [quick, path, list, newFolder, UI.rows([['File name', name]])],
      buttons: [{ label: 'Cancel', kind: 'secondary' },
        { label: 'Use This Folder', id: 'folderPickerOk', onClick: function () {
          if (cur === null) return false;   // (still opening)
          var n = name.input.value.trim() || ((window.APP || {}).dbFile || 'data.db');
          if (!/\.(db|sqlite3?)$/i.test(n)) n += '.db';
          finish(cur + (cur.slice(-1) === sep ? '' : sep) + n);
        } }],
      onClose: function () { if (!done) { done = true; resolve(null); } } });
    m.el.id = 'folderPicker';

    function finish(picked) {
      if (done) return;
      done = true;
      resolve(picked);
      m.close();
    }
    function open(dir, fallback) {
      m.loading();   // (the bar under the title, as a card's, while it opens)
      F.getJson('/api/settings/storage/folders?dir=' + encodeURIComponent(dir || '')).then(function (f) { m.loading(false); draw(f); }).catch(function () {
        // not there (any more): the fallback, then home; only home failing says so
        if (fallback !== undefined) open(fallback, fallback ? '' : undefined);
        else if (dir) open('');
        else { m.loading(false); notify('Couldn\'t open that folder.', 'warning'); }
      });
    }
    function draw(f) {
      cur = f.dir; sep = f.dir.indexOf('/') >= 0 && f.dir.indexOf('\\') < 0 ? '/' : '\\';
      // quick places and drives
      quick.replaceChildren(UI.inline([['Home', f.home], ['Documents', f.home + sep + 'Documents'], ['Desktop', f.home + sep + 'Desktop']]
        .concat((f.roots || []).map(function (r) { return [r, r]; })).map(function (q) {
          return UI.button(q[0], { kind: 'outline', size: 'sm', onClick: function () { open(q[1]); } });
        })));
      // where it is: each part a link
      var parts = f.dir.split(/[\\/]/).filter(Boolean), acc = '', crumbs = [];
      parts.forEach(function (p, i) {
        acc = i === 0 ? (f.dir.charAt(0) === '/' ? '/' + p : p + sep) : acc + (acc.slice(-1) === sep ? '' : sep) + p;
        var go = acc;
        if (i) crumbs.push(el('span', 'text-muted', '›'));
        crumbs.push(UI.link(p, '#', { onClick: function () { open(go); } }));
      });
      path.replaceChildren(UI.inline(crumbs));
      // its folders (in) and .db files (pick one: carries on with that data, as it is: nothing new is made)
      var rows = [];
      if (f.parent) rows.push({ name: '📁 ..', go: function () { open(f.parent); } });
      f.folders.forEach(function (n) { rows.push({ name: '📁 ' + n, go: function () { open(f.dir + sep + n); } }); });
      f.files.forEach(function (n) {
        rows.push({ name: '🗄 ' + n + ' (use this file)', file: true, go: function () { finish(cur + (cur.slice(-1) === sep ? '' : sep) + n); } });
      });
      list.replaceChildren(rows.length ? UI.table({ headers: false, rows: rows, onRow: function (r) { r.go(); },
        columns: [{ key: 'name', label: 'Name', sort: false, render: function (v, r) { return el('span', r.file ? 'text-success' : null, v); } }] })
        : UI.empty('No folders here'));
    }
    function makeFolder() {
      var n = newFolder.input.value.trim();
      if (!n) { notify('Type a name for the new folder.', 'warning'); return; }
      F.sendJson('/api/settings/storage/folders?dir=' + encodeURIComponent(cur) + '&name=' + encodeURIComponent(n))
        .then(function (r) { newFolder.input.value = ''; open(r.dir); })
        .catch(function (e) { notify(e.message, 'danger'); });
    }
    // where to start: the folder given (or the nearest one there is), else home
    var parentOfStart = startDir.replace(/[\\/][^\\/]*$/, '');
    open(startDir, parentOfStart && parentOfStart !== startDir ? parentOfStart : '');
    return new Promise(function (r) { resolve = r; });
  }
  return { pick: pick };
})();
