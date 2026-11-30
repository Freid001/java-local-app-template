// The app's own folder browser (core/js/folder-picker.js, Settings › Storage's Browse… and the Gallery's Folder Picker)
const test = require('node:test');
const assert = require('node:assert');
const { load, settle } = require('./load-scripts');

const HTML = '<div id="folderPicker" class="modal"><div id="folderPickerQuick"></div><div id="folderPickerPath"></div>' +
  '<div id="folderPickerList"></div><input id="folderPickerNewName"><button id="folderPickerNew"></button>' +
  '<input id="folderPickerName"><button id="folderPickerOk"></button></div>';
const HOME = { dir: '/home/me', parent: '/home', home: '/home/me', roots: [], folders: ['Documents'], files: [] };

test('FolderPicker: a folder that isn\'t there falls back to its parent, then home; Use This Folder gives the file in it', async () => {
  const w = load(['app.js', 'ui.js', 'folder-picker.js'], { html: HTML, routes: {
    ['/api/settings/storage/folders?dir=' + encodeURIComponent('/home/me/Documents/App')]: { status: 404, body: { error: 'Not there' } },
    ['/api/settings/storage/folders?dir=' + encodeURIComponent('/home/me/Documents')]: { status: 404, body: { error: 'Not there' } },
    '/api/settings/storage/folders?dir=': HOME } });
  const picked = w.FolderPicker.pick('/home/me/Documents/App');
  assert.match(w.document.getElementById('folderPickerList').textContent, /Opening…/, 'not the last one\'s folders');
  w.document.getElementById('folderPickerOk').onclick();   // still opening: nothing happens
  await settle(); await settle();
  assert.match(w.document.getElementById('folderPickerList').textContent, /Documents/, 'home, in the end');
  w.document.getElementById('folderPickerName').value = 'notes';
  w.document.getElementById('folderPickerOk').onclick();
  assert.strictEqual(await picked, '/home/me/notes.db');
  assert.deepStrictEqual(w.notes.filter(n => n.type === 'warning'), [], 'no "Couldn\'t open that folder."');
});
