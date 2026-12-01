// The app's own folder browser (core/js/folder-picker.js, Settings › Storage's Browse… and the Gallery's Folder Picker)
const test = require('node:test');
const assert = require('node:assert');
const { load, settle } = require('./load-scripts');

// (the pop-up's made when it opens: the kit's UI.modal and pieces)
const HTML = '';
const HOME = { dir: '/home/me', parent: '/home', home: '/home/me', roots: [], folders: ['Documents'], files: [] };

test('FolderPicker: a folder that isn\'t there falls back to its parent, then home; Use This Folder gives the file in it', async () => {
  const w = load(['app.js', 'ui.js', 'folder-picker.js'], { html: HTML, routes: {
    ['/api/settings/storage/folders?dir=' + encodeURIComponent('/home/me/Documents/App')]: { status: 404, body: { error: 'Not there' } },
    ['/api/settings/storage/folders?dir=' + encodeURIComponent('/home/me/Documents')]: { status: 404, body: { error: 'Not there' } },
    '/api/settings/storage/folders?dir=': HOME } });
  const picked = w.FolderPicker.pick('/home/me/Documents/App');
  assert.strictEqual(w.document.getElementById('folderPickerList').textContent, '', 'not the last one\'s folders');
  const bar = w.document.getElementById('folderPicker').querySelector('.modal-header .ui-card-bar');
  assert.ok(!bar.classList.contains('d-none'), 'opening: the bar under the title, as a card\'s (no spinner)');
  w.document.getElementById('folderPickerOk').click();   // still opening: nothing happens
  await settle(); await settle();
  assert.match(w.document.getElementById('folderPickerList').textContent, /Documents/, 'home, in the end');
  w.document.getElementById('folderPickerName').value = 'notes';
  w.document.getElementById('folderPickerOk').click();
  assert.strictEqual(await picked, '/home/me/notes.db');
  assert.deepStrictEqual(w.notes.filter(n => n.type === 'warning'), [], 'no "Couldn\'t open that folder."');
});

test('FolderPicker is the kit\'s Pop-up: Folder Picker, made of its pieces (buttons, links, a table, text boxes): nothing of the app\'s own', async () => {
  const w = load(['app.js', 'ui.js', 'folder-picker.js', 'inspect.js'], { routes: { '/api/settings/storage/folders?dir=': HOME } });
  w.FolderPicker.pick('');
  await settle(); await settle();
  const pop = w.document.getElementById('folderPicker');
  assert.strictEqual(pop.getAttribute('data-ui'), 'Pop-up: Folder Picker');
  assert.deepStrictEqual(pop.querySelectorAll('.modal-footer button').map(b => b.textContent), ['Cancel', 'Use This Folder'], 'its buttons where every pop-up\'s are');
  assert.ok(pop.querySelector('#folderPickerList [data-ui="Table"]'), 'its folders: the kit\'s Table');
  assert.ok(pop.querySelector('#folderPickerPath [data-ui="Link"]'), 'where it is: Links');
  pop.querySelectorAll('[data-ui]').forEach(n => n.closest('.d-none') || 0);
  assert.strictEqual(w.Inspect.scan(pop).own.length, 0, 'nothing In App');
});
