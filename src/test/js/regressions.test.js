// Regressions found while building the Sports Betting Assistant's Setup and Settings (now the template's): each
// checks a choice made about how these pages look or behave, so it isn't undone by accident.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

/** A file of the template's, by its path under src/main (e.g. 'templates/core/settings.html'). */
function read(p) { return fs.readFileSync(path.join(__dirname, '..', '..', 'main', p.startsWith('../') ? p.slice(3) : 'resources/' + p), 'utf8'); }

test('Settings: the usage bar is green, yellow at 75%+, red at 90%+ (all used: a full red bar)', () => {
  const js = read('static/core/js/settings.js');
  const src = js.slice(js.indexOf('function barColour'), js.indexOf('/** A usage bar in box'));
  const barColour = new Function(src + '; return barColour;')();
  assert.strictEqual(barColour(30), 'bg-success');
  assert.strictEqual(barColour(64), 'bg-success');
  assert.strictEqual(barColour(75), 'bg-warning');
  assert.strictEqual(barColour(95), 'bg-danger');
  assert.strictEqual(barColour(100), 'bg-danger');
});

test('Settings: the API ⓘ pop-up shows the key\'s state in one line: green valid, red invalid, blue none saved', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'settings.js'), 'utf8');
  const src = js.slice(js.indexOf('function keyState'), js.indexOf('function showInfo'));
  const keyState = new Function(src + '; return keyState;')();
  assert.deepStrictEqual(keyState(true, undefined), ['alert-success', '✓ Your API Key Is Valid']);
  assert.deepStrictEqual(keyState(true, false), ['alert-danger', '✗ Your API Key Is Invalid']);
  assert.deepStrictEqual(keyState(false, undefined), ['alert-info', 'No API Key Saved']);
  assert.doesNotMatch(js, /Your key is saved/);
  assert.doesNotMatch(js, /How to get your key/);
});

test('Settings: under Theme, the theme\'s three colours as tiles (Main, Dark, Light), following the theme picked', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'settings.html'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'parts.html'), 'utf8');
  const p = html.slice(html.indexOf('id="themePalette"'), html.indexOf('id="themePalette"') + 1500);
  assert.match(p, /style="background:var\(--theme\)"><\/div><div class="px-2 py-1"><div class="fw-semibold text-body">Main/);
  assert.match(p, /style="background:var\(--theme-hover\)"><\/div><div class="px-2 py-1"><div class="fw-semibold text-body">Hover/);
  assert.match(p, /color-mix\(in srgb, var\(--theme\) 55%, #fff\)"><\/div><div class="px-2 py-1"><div class="fw-semibold text-body">Light/);
  assert.doesNotMatch(html, /The colour of the top bar, card headers and buttons\./);
  const frag = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'fragments.html'), 'utf8') +
    fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'css', 'app.css'), 'utf8');   // (the styles)
  assert.match(frag, /\.theme-swatch-bar \{/);
});

test('Settings: the Hover theme tile says Buttons on hover (lighter on most themes, darker on Sunflower / Tangerine: not "Dark")', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'settings.html'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'parts.html'), 'utf8');
  assert.match(html, /<div class="fw-semibold text-body">Hover<\/div><div class="text-muted">Buttons on hover<\/div>/);
});

test('Settings: the theme tiles are kept narrow (not the full width)', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'settings.html'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'parts.html'), 'utf8');
  assert.match(html, /id="themePalette" style="max-width:30rem"/);
});

test('Settings: Delete Local Storage also clears this browser\'s remembered bits (a blank restart)', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'settings.js'), 'utf8');
  const i = js.indexOf("F.sendJson('/api/settings/storage/delete')");
  assert.match(js.slice(i, i + 400), /localStorage\.clear\(\)/);
});

test('Settings: the block buttons are filled with their block\'s text colour (Bootstrap\'s info / danger text emphasis)', () => {
  const frag = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'fragments.html'), 'utf8') +
    fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'css', 'app.css'), 'utf8');   // (the styles)
  assert.match(frag, /\.btn-info-emphasis \{[^}]*--bs-btn-bg:var\(--bs-info-text-emphasis\)/);
  assert.match(frag, /\.btn-danger-emphasis \{[^}]*--bs-btn-bg:var\(--bs-danger-text-emphasis\)/);
});

test('Settings: the block buttons turn a little lighter on hover (not near-black)', () => {
  const frag = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'fragments.html'), 'utf8') +
    fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'css', 'app.css'), 'utf8');   // (the styles)
  assert.match(frag, /--bs-btn-hover-bg:color-mix\(in srgb, var\(--bs-info-text-emphasis\) 80%, #fff\)/);
  assert.match(frag, /--bs-btn-hover-bg:color-mix\(in srgb, var\(--bs-danger-text-emphasis\) 80%, #fff\)/);
  assert.doesNotMatch(frag, /#03343e|#3a0e12/);
});

test('Settings: an API key row shows Save or Remove, not both (saved and unchanged: Remove; else Save)', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'settings.js'), 'utf8');
  const src = js.slice(js.indexOf('function keyButton'), js.indexOf('function keyRow'));
  const keyButton = new Function(src + '; return keyButton;')();
  assert.strictEqual(keyButton(false, '', ''), true);             // nothing saved: Save
  assert.strictEqual(keyButton(true, 'abc', 'abc'), false);       // saved, unchanged: Remove
  assert.strictEqual(keyButton(true, 'abc', 'abcd'), true);       // changed: Save
  assert.match(js, /remove\.classList\.toggle\('d-none', showSave\)/);
});

test('Setup page script: Next on Storage saves it first; Finish once set up, then the app\'s home', () => {
  const js = read('static/core/js/setup.js');
  assert.match(js, /if \(b\.hasAttribute\('data-save-storage'\) && window\.setupSaveStorage\)/);
  assert.match(js, /finish\.disabled = !state\.ready;/);
  assert.match(js, /location\.href = \(window\.APP \|\| \{\}\)\.home \|\| '\/'/);
});

test('Setup: the guidance on each step is in a blue info block (the welcome is the app\'s)', () => {
  const html = read('templates/core/setup.html');
  assert.match(html, /<div class="fw-semibold mb-1">Welcome!<\/div>/);
  // one paragraph (the app's description), then Read more on its own line
  assert.match(html, /<div th:classappend="\$\{app\.about != null\} \? 'mb-3'" th:text="\$\{app\.description\}"><\/div>/);
  assert.match(html, /class="alert-link">Read more<\/a><\/div>/);
  assert.match(html, /<div class="fw-semibold mb-1">Which API keys does the app need\?<\/div>/);
  assert.doesNotMatch(html, /<p class="text-muted mb-2">/);
});

test('Storage: the guidance says it saves into a .db file; choose a location below, or an existing .db file', () => {
  const js = read('static/core/js/settings.js');
  assert.match(js, /'This app saves everything into a \.db file on ' \+\s*'your computer\. Choose a location below for a new \.db file, or select an existing \.db file\.'/);
});

test('Storage: an existing .db picked on a new install is used straight away (its keys load; no restart)', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'settings.js'), 'utf8');
  assert.match(js, /r\.opened \? 'Carrying on with the data in '/);
  assert.match(js, /if \(r\.opened\) load\(\);/);
});

test('Choose a Folder: clicking an existing .db file uses it straight away (nothing new is made)', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'folder-picker.js'), 'utf8');
  // (its row in the kit's Table: clicking it finishes with that file, straight away)
  assert.match(js, /name: '🗄 ' \+ n \+ ' \(use this file\)', file: true, go: function \(\) \{ finish\(/);
  assert.match(js, /function finish\(picked\) \{[\s\S]*?resolve\(picked\);\s*m\.close\(\);/);
});

test('Storage choices: a place with a database already there gets a green Existing data found badge', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'settings.js'), 'utf8');
  assert.match(js, /hasData \? 'Existing data found: it will be used' : null/);   // UI.choice's green badge (ui.test.js)
  assert.doesNotMatch(js, /has data: carries on with it/);
});

test('Storage: once saved, a blue block on Setup still says where the data is kept and how to move it', () => {
  const js = read('static/core/js/settings.js');
  assert.match(js, /UI\.block\('info', 'Where your data is kept',\s*'Everything the app saves goes into the \.db file below\. You can move it later in Settings\.'\)/);
  assert.match(js, /\} else if \(SETUP\) \{/);   // only on Setup: Settings doesn't need it once set up
});

test('Templates: Setup and Settings share their General rows, folder picker and scripts from core/parts.html (one copy); the pop-ups are the kit\'s', () => {
  ['settings.html', 'setup.html'].forEach(function (t) {
    const html = read('templates/core/' + t);
    ['generalRows', 'folderPickerModal', 'pageScripts'].forEach(function (f) {
      assert.ok(html.indexOf('~{core/parts :: ' + f + '}') >= 0, t + ' uses ' + f);
    });
    assert.ok(html.indexOf('id="themes"') < 0, t + ': no copy of its own');
    assert.ok(html.indexOf('class="modal') < 0, t + ': no hand-written pop-ups (UI.confirm / UI.modal)');
  });
  const parts = read('templates/core/parts.html');
  ['generalRows', 'folderPickerModal', 'pageScripts'].forEach(function (f) { assert.ok(parts.indexOf('th:fragment="' + f) >= 0, f); });
  ['removeKeyModal', 'apiInfoModal', 'resetModal', 'clearModal', 'deleteModal'].forEach(function (f) { assert.ok(parts.indexOf(f) < 0, f + ' is gone'); });
  // an app's own boxes for those pop-ups are still taken in, kept for settings.js to put under the pop-up's block
  ["@slots.in('resetBoxes')", "@slots.in('clearBoxes')", "@slots.in('deleteBoxes')"].forEach(function (x) { assert.ok(parts.indexOf(x) >= 0, x); });
});

test('Setup page: each step\'s content from the server, made a card by setup.js (the templates); the scripts and the menu\'s Setup link', () => {
  const html = read('templates/core/setup.html');
  assert.match(html, /<h1 class="h3 mb-3" data-ui="Page Title">Setup<\/h1>/);   // (the Page Title component, in the overlay)
  assert.match(html, /<div class="container pb-5"/);   // as wide as Settings (no narrower max-width)
  const at = t => html.indexOf('data-title="' + t + '"');
  assert.ok(at('General') > 0 && at('General') < at('Storage') && at('Storage') < at('API Keys'), 'General, Storage, then API Keys');
  ['id="themes"', 'id="storage"', 'id="keys"', "@slots.in('setupSteps')", 'data-saves'].forEach(id => assert.ok((html + read('templates/core/parts.html')).indexOf(id) >= 0, id));
  assert.ok(html.indexOf('class="card') < 0, 'no hand-made cards: setup.js makes them');
  assert.match(html, /window\.SETUP = true/);
  assert.match(html, /\/core\/js\/setup\.js/);
  assert.match(read('templates/core/fragments.html'), /\$\{ready != false\} \? 'Settings' : 'Setup'/);
});

test('Card Table: its table sits in the card\'s body, as any card\'s content (no edge-to-edge style left)', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'css', 'app.css'), 'utf8');
  assert.doesNotMatch(css, /\.ui-table:only-child|ui-flush/);
});

test('dark mode: a notification\'s × stays dark (it keeps light mode\'s colours); columns never spill past their box; Profile pop-ups are wide', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'css', 'app.css'), 'utf8');
  assert.match(css, /\[data-bs-theme=light\] \.btn-close:not\(\.btn-close-white\) \{ filter:none; \}/);
  assert.match(css, /\.ui-columns \{ display:grid; grid-template-columns:repeat\(auto-fill, minmax\(min\(100%, 17rem\), 1fr\)\)/);
  const ui = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'ui-popups.js'), 'utf8');
  assert.match(ui, /ui: 'Pop-up: Profile', title: opts.title, size: 'xl'/);
});

test('the kit\'s scripts stay small enough to change safely: none over 600 lines (split a part that grows past it)', () => {
  const dir = path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js');
  const big = fs.readdirSync(dir).filter(f => f.endsWith('.js'))
    .map(f => [f, fs.readFileSync(path.join(dir, f), 'utf8').split('\n').length]).filter(x => x[1] > 600);
  assert.deepStrictEqual(big, []);
});

test('every part of the UI kit is loaded on the pages (core/fragments.html) and by the tests, core first', () => {
  const dir = path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js');
  const parts = fs.readdirSync(dir).filter(f => /^ui(-[\w-]+)?\.js$/.test(f)).sort();
  const page = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'fragments.html'), 'utf8');
  const loaded = [...page.matchAll(/src="\/core\/js\/(ui(?:-[\w-]+)?\.js)"/g)].map(m => m[1]);
  assert.deepStrictEqual([...loaded].sort(), parts, 'each ui*.js file, on every page');
  assert.strictEqual(loaded[0], 'ui.js', 'the core first');
  const w = require('./load-scripts').load(['ui.js']);
  ['card', 'table', 'modal', 'toggle', 'chart', 'badge', 'button', 'profile'].forEach(n => assert.strictEqual(typeof w.UI[n], 'function', 'UI.' + n));
});
