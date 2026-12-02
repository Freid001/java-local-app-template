// The Setup and Settings pages' script (static/core/js/settings.js), tested by what it draws and sends.
const test = require('node:test');
const assert = require('node:assert');
const { load, settle } = require('./load-scripts');

// the Settings page as the server sends it: General's rows (Theme), the spots for the template cards (Storage, API Keys),
// General's footer, the folder picker; Setup's: its Storage and API Keys steps' boxes
const PICKER = ['folderPicker', 'folderPickerQuick', 'folderPickerPath', 'folderPickerList', 'folderPickerNew', 'folderPickerOk']
  .map(id => '<div id="' + id + '"></div>').join('') + '<input id="folderPickerName"><input id="folderPickerNewName">';
const HTML = '<div id="themes"></div><div id="modes"></div><div id="generalFooter"></div><div id="storageCard"></div><div id="keysCard"></div>' + PICKER;
const SETUP_HTML = '<div id="themes"></div><div id="storage"></div><div id="keys"></div>' + PICKER;
/** The pop-up open now (the kit's: the last one added to the page). */
const popUp = w => w.document.body.children.filter(c => /\bmodal\b/.test(c.className)).pop();
/** A pop-up's button by its label. */
const press = (m, label) => m.querySelectorAll('button').find(b => b.textContent.trim() === label).click();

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
  const w = load(['app.js', 'ui.js', 'cards.js', 'folder-picker.js', 'settings.js'], { html: opts.html || HTML, routes: Object.assign({
    '/api/settings': { keys: [KEY], ready: true, keysSet: true, theme: 'black', mode: 'auto', themes: THEMES, sounds: true },
    '/api/settings/storage': STORAGE,
    'POST /api/settings/theme?key=green': { theme: 'green' },
    'POST /api/settings/mode?key=dark': { mode: 'dark' },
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

test('Settings: Mode under Theme (Light | Dark | Auto), Auto to start with; picking Dark switches the page and saves it', async () => {
  const w = page();
  const applied = [];
  w.applyMode = m => applied.push(m);   // (fragments.html's: sets the page light or dark)
  await settle();
  const modes = w.document.getElementById('modes');
  assert.deepStrictEqual(modes.querySelectorAll('label').map(l => l.textContent), ['Light', 'Dark', 'Auto']);
  assert.strictEqual(w.document.getElementById('mode-auto').checked, true);
  const dark = w.document.getElementById('mode-dark');
  dark.checked = true;
  dark.dispatchEvent(new w.Event('change'));
  await settle();
  assert.deepStrictEqual(applied, ['dark'], 'straight away');
  assert.ok(w.calls.some(c => c.url === '/api/settings/mode?key=dark'), 'saved');
});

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
  assert.strictEqual(w.document.documentElement.getAttribute('data-theme'), 'green', 'its key on the page (dark mode: Black is white)');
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
  assert.ok(keys.querySelector('.icon-button'), 'its ⓘ by the name');
  assert.match(keys.closest('.card').querySelector('.card-header .ui-title').textContent, /API Keys/, 'in the API Keys card (Cards.inputs)');
  assert.ok(keys.querySelector('table.ui-rows'), 'a row each, as Settings');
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

test('Settings: the ⓘ pop-up (the kit\'s) shows the key state, Used for and Plans boxes, and Manage API Key once one is saved', async () => {
  const w = page();
  await settle();
  w.document.getElementById('keys').querySelector('.icon-button').click();
  const m = popUp(w);
  assert.strictEqual(m.querySelector('.modal-title').textContent, 'Notes API');
  const body = m.querySelector('.modal-body');
  assert.match(body.textContent, /Your API Key Is Valid/);
  assert.match(body.textContent, /Used for/);
  assert.match(body.textContent, /Your notes/);
  assert.match(body.textContent, /See the plans/);
  assert.deepStrictEqual(m.querySelectorAll('.modal-footer button').map(b => b.textContent.trim()), ['Close', 'Manage API Key']);
  assert.deepStrictEqual([...w.Settings._keyState(false)], ['alert-info', 'No API Key Saved']);
  assert.deepStrictEqual([...w.Settings._keyState(true, false)], ['alert-danger', '✗ Your API Key Is Invalid']);
});

test('Settings: an app can put the ⓘ elsewhere (data-info="app") and gets the settings when they load', async () => {
  const w = load(['app.js', 'ui.js', 'cards.js', 'folder-picker.js'], { html: HTML.replace('<div id="keysCard"></div>', '<div id="keys" data-info="app"></div>'),
    routes: { '/api/settings': { keys: [KEY], ready: true, theme: 'black', themes: THEMES, sounds: false }, '/api/settings/storage': STORAGE } });
  const fs = require('fs'), path = require('path'), vm = require('vm');
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'settings.js'), 'utf8'), w);
  const got = [];
  w.Settings.onLoad(s => got.push(s.sounds));
  await settle();
  assert.strictEqual(w.document.getElementById('keys').querySelector('.icon-button'), null);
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
  const card = st.closest('.card');
  assert.match(card.querySelector('.card-header .ui-title').textContent, /Storage/, 'in the Storage card (Cards.tabs)');
  assert.deepStrictEqual(card.querySelectorAll('.nav-link').map(b => b.textContent), ['Local', 'Cloud Backup']);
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
  // Clear Data: asks first (the kit's Confirmation: the page's points, then OK)
  blocks[0].querySelector('button').onclick();
  let m = popUp(w);
  assert.strictEqual(m.querySelector('.modal-title').textContent, 'Clear Data');
  assert.match(m.querySelector('.modal-body').textContent, /Clears your notes/);
  press(m, 'Clear Data');
  await settle();
  assert.ok(w.calls.some(c => c.url === '/api/settings/storage/clear'));
  assert.ok(w.notes.some(n => n.message === 'Notes cleared.'));
  // Delete: the kit's Danger Confirmation: only once DELETE is typed
  blocks[1].querySelector('button').onclick();
  m = popUp(w);
  assert.strictEqual(m.querySelector('.modal-title').textContent, 'Delete Local Storage');
  const ok = m.querySelectorAll('.modal-footer button').find(b => b.textContent.trim() === 'Delete Local Storage');
  assert.strictEqual(ok.disabled, true);
  const typed = m.querySelector('.modal-body input');
  typed.value = 'DELETE';
  typed.dispatchEvent(new w.Event('input'));
  assert.strictEqual(ok.disabled, false);
  ok.click();
  await settle();
  assert.ok(w.calls.some(c => c.url === '/api/settings/storage/delete'));
  assert.strictEqual(w.location.reloaded, 1);
});

test('Settings: Reset Default Settings asks first, then resets and reloads', async () => {
  const w = page();
  await settle();
  const reset = w.document.getElementById('resetSettings');
  assert.match(reset.closest('.alert').className, /alert-info/, 'in General\'s footer: an Info Zone');
  reset.onclick();
  const m = popUp(w);
  assert.strictEqual(m.querySelector('.modal-title').textContent, 'Reset Default Settings');
  press(m, 'Reset Default Settings');
  await settle();
  assert.ok(w.calls.some(c => c.url === '/api/settings/reset' && c.method === 'POST'));
  assert.strictEqual(w.location.reloaded, 1);
});

test('Setup: nothing saved yet, the quick places (Documents recommended, existing data badged) and Somewhere else…', async () => {
  const w = load(['app.js', 'ui.js', 'cards.js', 'folder-picker.js'], { html: SETUP_HTML, routes: {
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
  assert.strictEqual(w.document.getElementById('storageActions'), null, 'Setup: no Clear / Delete');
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

test('Settings: Remove asks first (the kit\'s Confirmation), then removes the key', async () => {
  const w = page();
  await settle();
  w.document.getElementById('keys').querySelectorAll('button').find(b => b.textContent === 'Remove').onclick();
  const m = popUp(w);
  assert.strictEqual(m.querySelector('.modal-title').textContent, 'Remove Notes API Key');
  assert.match(m.querySelector('.modal-body').textContent, /won't be able to use Notes API.*Your saved data is kept/);
  press(m, 'Remove');
  await settle();
  const sent = w.calls.find(c => c.url === '/api/settings/keys/notes-api' && c.method === 'POST');
  assert.deepStrictEqual(JSON.parse(sent.body), { key: '' });
  assert.ok(w.notes.some(n => n.message === 'Notes API key removed.'));
});

test('Settings: an app\'s own boxes (UiSlot clearBoxes…) go in the pop-up under its block', async () => {
  const w = page({ html: HTML + '<template id="clearBoxes"><div class="app-box">Keeps: your favourites</div></template>', text: { clear: ['Clears your notes'] } });
  await settle();
  w.document.getElementById('storageActions').querySelector('button').onclick();
  const body = popUp(w).querySelector('.modal-body');
  assert.match(body.textContent, /Clears your notes.*Keeps: your favourites/);
  assert.ok(body.querySelector('.app-box'));
});

test('Settings: the Reset / Clear / Delete zones: titled blue and red blocks, their buttons inside in the block\'s colour; pop-ups titled and confirmed like their buttons', async () => {
  const w = page({ text: { reset: ['Puts settings back'], clear: ['Clears your notes'], delete: ['Deletes everything'] } });
  await settle();
  // General's footer: an Info Zone, titled, Reset Default Settings inside it (info)
  const reset = w.document.getElementById('generalFooter').querySelector('.alert');
  assert.match(reset.className, /alert-info/);
  assert.strictEqual(reset.querySelector('.ui-title').textContent, 'Reset your settings');
  assert.match(reset.querySelector('button').className, /btn-info-emphasis/);
  // Storage's footer: the two side by side, the whole width (Footers.side)
  const foot = w.document.getElementById('storageActions');
  assert.match(foot.firstElementChild.className, /row/);
  const [clear, del] = foot.querySelectorAll('.alert');
  assert.strictEqual(clear.querySelector('.ui-title').textContent, 'Clear your data');
  assert.strictEqual(del.querySelector('.ui-title').textContent, 'Delete your local storage');
  assert.match(clear.querySelector('button').className, /btn-info-emphasis/);
  assert.match(del.querySelector('button').className, /btn-danger-emphasis/);
  // each pop-up: titled like its button, the page's block on top (no title), its OK saying the same as the button
  for (const [button, kind] of [[reset.querySelector('button'), 'info'], [clear.querySelector('button'), 'info'], [del.querySelector('button'), 'danger']]) {
    button.onclick();
    const m = popUp(w), label = button.textContent.trim();
    assert.strictEqual(m.querySelector('.modal-title').textContent, label);
    const block = m.querySelector('.modal-body .alert');
    assert.match(block.className, new RegExp('alert-' + kind));
    assert.ok(!block.querySelector('.ui-title'), label + ': the block without its title (the pop-up\'s says it)');
    assert.ok(m.querySelectorAll('.modal-footer button').some(b => b.textContent.trim() === label), label + ': OK says the same');
  }
});

test('Settings: the ⓘ pop-up\'s Used for and Plans are boxes side by side; Storage\'s footer hides on Cloud Backup', async () => {
  const w = page();
  await settle();
  w.document.getElementById('keys').querySelector('.icon-button').click();
  const boxes = popUp(w).querySelector('.modal-body .row');
  assert.deepStrictEqual(boxes.children.map(c => c.className), ['col-md-6', 'col-md-6']);
  const card = w.document.getElementById('storage').closest('.card');
  const [local, cloud] = card.querySelectorAll('.nav-link');
  cloud.click();
  assert.match(w.document.getElementById('storageActions').className, /d-none/, 'Clear / Delete are Local\'s');
  local.click();
  assert.doesNotMatch(w.document.getElementById('storageActions').className, /d-none/);
});

test('Storage rows (both pages): System Registry, its key in a fixed box (none yet: red, "Not registered"), then Database: the kit\'s path box with Browse… and Save', async () => {
  const w = page({ routes: { '/api/settings/storage': Object.assign({}, STORAGE, { chosen: false, registryKey: null }) } });
  await settle();
  const st = w.document.getElementById('storage');
  const names = st.querySelectorAll('table.ui-rows td.fw-semibold').map(td => td.textContent);
  assert.deepStrictEqual(names, ['System Registry', 'Database']);
  const reg = st.querySelector('.storage-state');
  assert.strictEqual(reg.disabled, true);
  assert.strictEqual(reg.placeholder, 'Not registered');
  assert.match(reg.className, /is-invalid/);
  const db = st.querySelectorAll('.input-group')[1];
  assert.deepStrictEqual(db.querySelectorAll('button').map(b => b.textContent), ['Browse…', 'Save'], 'Browse… and Save in the box (UI.pathPicker)');
  assert.strictEqual(db.querySelector('input').value, '', 'nothing saved yet: empty');
  // Browse… opens the app's own folder browser where it's suggested, and puts what's picked in the box
  let from = null;
  w.FolderPicker = { pick: start => { from = start; return Promise.resolve('/home/me/Notes/notes.db'); } };
  db.querySelectorAll('button')[0].click();
  await settle();
  assert.strictEqual(db.querySelector('input').value, '/home/me/Notes/notes.db');
});

test('Settings: declared settings drawn where their setting-{key} is (On | Off, one of a few, any of a few); a change is saved and announced; lockSetting', async () => {
  const APP = [
    { key: 'sounds', label: 'Sounds', kind: 'ON_OFF', options: [], value: true, note: 'Plays a sound.', general: true },
    { key: 'refresh', label: 'Refresh', kind: 'CHOICE', options: [['1', "1'"], ['5', "5'"], ['0', 'Off']], value: '5', general: true },
    { key: 'days', label: 'Days', kind: 'MANY', options: [['mon', 'Mon'], ['tue', 'Tue']], value: ['mon'], general: false },
    { key: 'elsewhere', label: 'Elsewhere', kind: 'ON_OFF', options: [], value: false, general: false }   // (no spot on this page)
  ];
  const w = page({ html: HTML + '<div id="setting-sounds"></div><div id="setting-refresh"></div><div id="setting-days"></div>', routes: {
    '/api/settings': { keys: [KEY], ready: true, theme: 'black', mode: 'auto', themes: THEMES, appSettings: APP },
    'POST /api/settings/app/refresh?value=0': { key: 'refresh', value: '0' },
    'POST /api/settings/app/sounds?value=off': { key: 'sounds', value: false },
    'POST /api/settings/app/days?value=mon%2Ctue': { key: 'days', value: ['mon', 'tue'] }
  } });
  const changed = [];
  w.document.addEventListener('settings:changed', e => changed.push(e.detail));
  await settle();
  const $ = id => w.document.getElementById(id);
  assert.deepStrictEqual($('setting-sounds').querySelectorAll('label').map(l => l.textContent), ['On', 'Off']);
  assert.strictEqual($('setting-sounds-true').checked, true);
  assert.deepStrictEqual($('setting-refresh').querySelectorAll('label').map(l => l.textContent), ["1'", "5'", 'Off']);
  assert.strictEqual($('setting-refresh-5').checked, true);
  assert.strictEqual($('setting-days-mon').checked, true);
  assert.strictEqual($('setting-days-tue').checked, false);

  const pick = id => { $(id).checked = true; $(id).dispatchEvent(new w.Event('change')); };
  pick('setting-refresh-0');
  pick('setting-sounds-false');
  pick('setting-days-tue');
  await settle();
  ['/api/settings/app/refresh?value=0', '/api/settings/app/sounds?value=off', '/api/settings/app/days?value=mon%2Ctue']
    .forEach(u => assert.ok(w.calls.some(c => c.url === u), 'saved: ' + u));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(changed)), [{ key: 'refresh', value: '0' }, { key: 'sounds', value: false },
    { key: 'days', value: ['mon', 'tue'] }]);
  assert.strictEqual(w.Settings.appValue('refresh'), '0');

  // locked: shown as given and can't be changed; unlocked: back to what's saved
  w.Settings.lockSetting('sounds', true, false);
  assert.strictEqual($('setting-sounds-true').disabled, true);
  assert.strictEqual($('setting-sounds-false').checked, true);
  w.Settings.lockSetting('days', true, []);
  assert.strictEqual($('setting-days-mon').checked, false);
  w.Settings.lockSetting('days', false);
  assert.strictEqual($('setting-days-mon').checked, true);
  assert.strictEqual($('setting-days-tue').checked, true);
  assert.strictEqual($('setting-days-mon').disabled, false);
});

test('Settings: Storage is a Card Inputs (the template\'s), its tabs Local and Cloud Backup', async () => {
  const w = page();
  await settle();
  const card = w.document.getElementById('storage').closest('.card');
  assert.strictEqual(card.getAttribute('data-ui'), 'Card Inputs');
  assert.deepStrictEqual(card.querySelectorAll('.card-header .nav-link').map(b => b.textContent), ['Local', 'Cloud Backup']);
  assert.ok(card.querySelectorAll('.tab-pane')[1].querySelector('.ui-empty'), 'Cloud Backup: the template\'s Empty (Coming later)');
});

test('Settings › Debugging: the Request Overlay row goes when the app leaves its debug tools out (config local-app.debug.tools: false)', async () => {
  const row = '<table><tbody><tr id="reqRow"><td><div id="requestOverlay"></div></td></tr></tbody></table>';
  const off = page({ html: HTML + row });   // (no /api/debug/requests: not there)
  await settle(); await settle();
  assert.equal(off.document.getElementById('reqRow'), null);
  const w = load(['app.js', 'ui.js', 'cards.js', 'folder-picker.js', 'request-overlay.js', 'settings.js'], { html: HTML + row, routes: {
    '/api/settings': { keys: [], ready: true, keysSet: true, theme: 'black', mode: 'auto', themes: THEMES, sounds: true },
    '/api/debug/requests*': { on: false, requests: [] } } });
  await settle(); await settle();
  assert.ok(w.document.getElementById('reqRow'), 'there: the row stays');
});
