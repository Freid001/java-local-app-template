// The Setup and Settings pages' script (static/core/js/settings.js), tested by what it draws and sends.
const test = require('node:test');
const assert = require('node:assert');
const { load, settle } = require('./load-scripts');

const IDS = ['themes', 'storage', 'storageActions', 'keys', 'removeKey', 'removeKeyTitle', 'removeKeyBody', 'removeKeyOk',
  'apiInfo', 'apiInfoTitle', 'apiInfoBody', 'resetSettings', 'resetSettingsModal', 'resetSettingsOk', 'clearData',
  'clearDataOk', 'deleteData', 'deleteDataOk', 'folderPicker', 'folderPickerQuick', 'folderPickerPath', 'folderPickerList',
  'folderPickerNew', 'folderPickerOk'];
const HTML = IDS.map(id => '<div id="' + id + '"></div>').join('') +
  '<a id="apiInfoGet"></a><input id="deleteDataConfirm"><input id="folderPickerName"><input id="folderPickerNewName">';

const THEMES = [{ key: 'black', name: 'Black', color: '#1f2326', hover: '#3a3f45', rgb: '31,35,38', text: '#fff', textRgb: '255,255,255', ink: '#1f2326', accent: '#f2c12e' },
                { key: 'green', name: 'Racing Green', color: '#1e5631', hover: '#2a7343', rgb: '30,86,49', text: '#fff', textRgb: '255,255,255', ink: '#1e5631', accent: '#e0b84c' }];
const KEY = { name: 'notes-api', label: 'Notes API', getKey: 'https://example.com/key', set: true, key: 'abcdefgh1234',
              uses: ['Your notes'], plans: ['Free'], plansUrl: 'https://example.com/plans', checkCost: '1 call' };
const STORAGE = { file: '/home/me/Documents/Notes/notes.db', size: 1048576, modified: '2026-11-30T01:00:00Z', chosen: true,
                  registry: 'System Registry', registryKey: 'HKEY_CURRENT_USER\\Software\\JavaSoft\\Prefs\\me\\notes', next: null };

/** notify(): noted for the test (app.js's own would draw a pop-up). */
function quiet(w) { w.notify = (message, type) => w.notes.push({ message, type }); }

function page(opts) {
  opts = opts || {};
  const w = load(['app.js', 'ui.js', 'folder-picker.js', 'settings.js'], { html: HTML, routes: Object.assign({
    '/api/settings': { keys: [KEY], ready: true, keysSet: true, theme: 'black', themes: THEMES, sounds: true },
    '/api/settings/storage': STORAGE,
    'POST /api/settings/theme?key=green': { theme: 'green' },
    'POST /api/settings/storage/clear': STORAGE,
    'POST /api/settings/storage/delete': {},
    'POST /api/settings/reset': { reset: true },
    'POST /api/settings/keys/notes-api': (url, o) => JSON.parse(o.body).key === 'bad'
      ? { status: 422, body: { message: 'That key didn\'t work' } } : Object.assign({}, KEY, { ready: true })
  }, opts.routes || {}), storage: opts.storage });
  w.APP_TEXT = opts.text;
  quiet(w);
  return w;
}

test('Settings: the themes as buttons, the one picked checked; picking one saves it and recolours the page', async () => {
  const w = page();
  await settle();
  const inputs = w.document.getElementById('themes').querySelectorAll('input');
  assert.deepStrictEqual(inputs.map(i => i.id), ['theme-black', 'theme-green']);
  assert.strictEqual(inputs[0].checked, true);
  inputs[1].dispatchEvent(new w.Event('change'));
  await settle();
  assert.ok(w.calls.some(c => c.url === '/api/settings/theme?key=green' && c.method === 'POST'));
  assert.strictEqual(w.document.documentElement.style['--theme'], '#1e5631');
  assert.strictEqual(w.document.documentElement.style['--theme-accent'], '#e0b84c');
});

test('Settings: each API key in a masked box with its ⓘ; Remove while unchanged, Save once it changes', async () => {
  const w = page();
  await settle();
  const keys = w.document.getElementById('keys');
  const input = keys.querySelector('input');
  assert.strictEqual(input.type, 'password');
  assert.strictEqual(input.value, 'abcdefgh1234');
  const [save, remove] = keys.querySelectorAll('button').filter(b => b.textContent === 'Save' || b.textContent === 'Remove');
  assert.ok(save.classList.contains('d-none'));
  assert.ok(!remove.classList.contains('d-none'));
  assert.match(save.title, /1 call/);
  input.value = 'newkey123456';
  input.dispatchEvent(new w.Event('input'));
  assert.ok(!save.classList.contains('d-none'));
  assert.ok(keys.querySelector('.btn-link'), 'its ⓘ by the name');
  assert.strictEqual(w.Settings._keyButton(true, 'a', 'a'), false);
  assert.strictEqual(w.Settings._keyButton(false, '', ''), true);
});

test('Settings: a key that does not work says so and is not saved; a good one says it is valid', async () => {
  const w = page();
  await settle();
  const keys = w.document.getElementById('keys');
  const input = keys.querySelector('input');
  const save = keys.querySelectorAll('button').find(b => b.textContent === 'Save');
  input.value = 'bad';
  save.onclick();
  await settle();
  assert.ok(w.notes.some(n => n.type === 'danger' && /didn't work/.test(n.message)));
  input.value = 'goodkey12345';
  save.onclick();
  await settle();
  assert.ok(w.notes.some(n => n.type === 'success' && /Notes API key is valid/.test(n.message)));
});

test('Settings: the ⓘ pop-up shows the key state, Used for and Plans boxes, and Manage API Key once one is saved', async () => {
  const w = page();
  await settle();
  w.document.getElementById('keys').querySelector('.btn-link').onclick();
  const body = w.document.getElementById('apiInfoBody');
  assert.match(body.textContent, /Your API Key Is Valid/);
  assert.match(body.textContent, /Used for/);
  assert.match(body.textContent, /Your notes/);
  assert.match(body.textContent, /See the plans/);
  assert.strictEqual(w.document.getElementById('apiInfoGet').textContent, 'Manage API Key');
  assert.deepStrictEqual([...w.Settings._keyState(false)], ['alert-info', 'No API Key Saved']);
  assert.deepStrictEqual([...w.Settings._keyState(true, false)], ['alert-danger', '✗ Your API Key Is Invalid']);
});

test('Settings: an app can put the ⓘ elsewhere (data-info="app") and gets the settings when they load', async () => {
  const w = load(['app.js', 'ui.js', 'folder-picker.js'], { html: HTML.replace('<div id="keys">', '<div id="keys" data-info="app">'),
    routes: { '/api/settings': { keys: [KEY], ready: true, theme: 'black', themes: THEMES, sounds: false }, '/api/settings/storage': STORAGE } });
  const fs = require('fs'), path = require('path'), vm = require('vm');
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'settings.js'), 'utf8'), w);
  const got = [];
  w.Settings.onLoad(s => got.push(s.sounds));
  await settle();
  assert.strictEqual(w.document.getElementById('keys').querySelector('.btn-link'), null);
  assert.deepStrictEqual(got, [false]);
  assert.ok(w.Settings.infoButton(KEY).tagName === 'BUTTON');
  assert.strictEqual(w.Settings.keys['notes-api'].label, 'Notes API');
});

test('Settings: Storage shows where the location is remembered and the database, with Browse… and Save', async () => {
  const w = page();
  await settle();
  const st = w.document.getElementById('storage');
  const boxes = st.querySelectorAll('input');
  assert.strictEqual(boxes[0].value, STORAGE.registryKey);
  assert.strictEqual(boxes[0].disabled, true);
  assert.strictEqual(boxes[1].value, STORAGE.file);
  assert.deepStrictEqual(st.querySelectorAll('button').map(b => b.textContent), ['Browse…', 'Save']);
  assert.match(st.textContent, /1\.0 MB/);
  assert.strictEqual(st.querySelector('.alert'), null, 'set up: no block');
});

test('Settings: Clear Data and Delete Local Storage blocks in the footer, with the app\'s words; each asks first', async () => {
  const w = page({ text: { clear: ['Clears your notes'], delete: ['Deletes everything'], cleared: 'Notes cleared.' } });
  await settle();
  const foot = w.document.getElementById('storageActions');
  const blocks = foot.querySelectorAll('.alert');
  assert.match(blocks[0].className, /alert-info/);
  assert.match(blocks[0].textContent, /Clear your data.*Clears your notes.*Clear Data/);
  assert.match(blocks[1].className, /alert-danger/);
  assert.match(blocks[1].textContent, /Deletes everything.*This can't be undone!/);
  blocks[0].querySelector('button').onclick();
  assert.ok(w.modals.some(m => m.el.id === 'clearData' && m.shown));
  w.document.getElementById('clearDataOk').onclick();
  await settle();
  assert.ok(w.calls.some(c => c.url === '/api/settings/storage/clear'));
  assert.ok(w.notes.some(n => n.message === 'Notes cleared.'));
  // Delete: only once DELETE is typed
  blocks[1].querySelector('button').onclick();
  const confirm = w.document.getElementById('deleteDataConfirm'), ok = w.document.getElementById('deleteDataOk');
  assert.strictEqual(ok.disabled, true);
  confirm.value = 'DELETE';
  confirm.oninput();
  assert.strictEqual(ok.disabled, false);
  ok.onclick();
  await settle();
  assert.ok(w.calls.some(c => c.url === '/api/settings/storage/delete'));
  assert.strictEqual(w.location.reloaded, 1);
});

test('Settings: Reset Default Settings asks first, then resets and reloads', async () => {
  const w = page();
  await settle();
  w.document.getElementById('resetSettings').onclick();
  w.document.getElementById('resetSettingsOk').onclick();
  await settle();
  assert.ok(w.calls.some(c => c.url === '/api/settings/reset' && c.method === 'POST'));
  assert.strictEqual(w.location.reloaded, 1);
});

test('Setup: nothing saved yet, the quick places (Documents recommended, existing data badged) and Somewhere else…', async () => {
  const w = load(['app.js', 'ui.js', 'folder-picker.js'], { html: HTML, routes: {
    '/api/settings': { keys: [], ready: false, theme: 'black', themes: THEMES },
    '/api/settings/storage': { file: null, size: -1, chosen: false, registry: 'System Registry', registryKey: 'x', suggested: '/home/me/Documents/Notes/notes.db' },
    '/api/settings/storage/places': { places: [{ name: 'Documents', file: '/home/me/Documents/Notes/notes.db', exists: false },
                                               { name: 'OneDrive', file: '/home/me/OneDrive/Documents/Notes/notes.db', exists: true }] },
    'POST /api/settings/storage': { file: '/home/me/Documents/Notes/notes.db', copied: true, chosen: true, ready: true }
  } });
  w.SETUP = true;
  quiet(w);
  const fs = require('fs'), path = require('path'), vm = require('vm');
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'settings.js'), 'utf8'), w);
  await settle();
  const st = w.document.getElementById('storage');
  assert.match(st.textContent, /Where should the app keep your data\?/);
  const radios = st.querySelectorAll('input').filter(i => i.name === 'storagePlace');
  assert.deepStrictEqual(radios.map(r => r.value), ['/home/me/Documents/Notes/notes.db', '/home/me/OneDrive/Documents/Notes/notes.db', 'other']);
  assert.strictEqual(radios[0].checked, true);
  assert.match(st.textContent, /Documents \(recommended\)/);
  assert.match(st.textContent, /Existing data found: it will be used/);
  assert.strictEqual(st.querySelectorAll('button').filter(b => b.textContent === 'Save').length, 0, 'Setup: its Next saves');
  assert.strictEqual(w.document.getElementById('storageActions').children.length, 0, 'nothing to clear yet');
  await w.setupSaveStorage();
  const sent = w.calls.find(c => c.url === '/api/settings/storage' && c.method === 'POST');
  assert.deepStrictEqual(JSON.parse(sent.body), { path: '/home/me/Documents/Notes/notes.db' });
});

test('Settings: the usage bar is green, yellow from 75% and red from 90%', () => {
  const w = page();
  assert.strictEqual(w.Settings._barColour(10), 'bg-success');
  assert.strictEqual(w.Settings._barColour(75), 'bg-warning');
  assert.strictEqual(w.Settings._barColour(95), 'bg-danger');
  const box = w.document.createElement('div');
  w.Settings.usageBar(box, 50, 100, '50 of 100 calls used', ['About 3 a day', 'tip']);
  assert.match(box.textContent, /50 of 100 calls used.*About 3 a day/);
  w.Settings.usageBar(box, null, 0, null);
  assert.match(box.textContent, /Usage shows after the first call/);
});
