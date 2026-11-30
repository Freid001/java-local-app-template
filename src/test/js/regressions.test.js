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

test('Settings: General has Reset Default Settings in its footer (asks first, POST /api/settings/reset)', () => {
  const js = read('static/core/js/settings.js');
  const html = read('templates/core/settings.html') + read('templates/core/parts.html');
  assert.match(html, /<div class="card-header py-2 fw-semibold">General<\/div>/);
  // at the bottom of the card, like Storage's Clear Data: what it does (bullets, in a blue block), then the button
  assert.match(html, /<ul th:replace="~\{core\/parts :: points\(\$\{texts\.reset\}, null\)\}"><\/ul>\s*<button type="button" class="btn btn-sm btn-info-emphasis mt-2" id="resetSettings"/);
  assert.match(html, />Reset Default Settings<\/button>/);
  assert.match(html, /id="resetSettingsModal"/);
  assert.match(js, /F\.sendJson\('\/api\/settings\/reset'\)/);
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

test('Settings: the API ⓘ pop-up\'s Used for and Plans are boxes side by side, like the refresh pop-ups', () => {
  const js = read('static/core/js/settings.js');
  assert.match(js, /col\.appendChild\(UI\.box\(title, items, link\)\)/);   // the UI kit's box
  assert.match(js, /box\('Used for', k\.uses \|\| \[\]\);\s*box\('Plans', k\.plans \|\| \[\], more\);/);
});

test('Settings: Clear Data, Delete Local Storage and Reset Default Settings: short bullets in blue / red blocks, titled', () => {
  const js = read('static/core/js/settings.js');
  assert.match(js, /el\('button', 'btn btn-sm btn-danger-emphasis', 'Delete Local Storage'\)/);
  assert.match(js, /el\('button', 'btn btn-sm btn-info-emphasis', 'Clear Data'\)/);
  assert.match(js, /block\('info', 'Clear your data', text\(\)\.clear \|\| \[\], clear\)/);
  assert.match(js, /block\('danger', 'Delete your local storage', \(text\(\)\['delete'\] \|\| \[\]\)\.concat\(\[\['This can\\'t be undone!', true\]\]\), del\)/);
  assert.doesNotMatch(js, /a backup copy first/i);   // Clear Data makes no backup copy
  const html = read('templates/core/settings.html');
  assert.match(html, /<div class="fw-semibold mb-1">Reset your settings<\/div>/);
  const java = read('../java/io/github/freid001/localapp/web/PageModel.java');
  assert.match(java, /"Puts every setting back to the defaults"/);   // the words an app can change (local-app.text)
});

test('Settings: Storage\'s second tab is Cloud Backup', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'settings.html'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'parts.html'), 'utf8');
  assert.match(html, /aria-controls="storageCloud" aria-selected="false">Cloud Backup<\/button>/);
});

test('Settings: the Clear Data, Delete and Reset pop-ups: the page\'s block on top (no title), then the app\'s boxes', () => {
  const html = read('templates/core/parts.html');
  const modal = function (id) { const i = html.indexOf('id="' + id + '"'); return html.slice(i, html.indexOf('modal-footer', i)); };
  const order = function (m, a, b) { assert.ok(m.indexOf(a) >= 0 && m.indexOf(a) < m.indexOf(b), a + ' before ' + b); };
  order(modal('clearData'), 'points(${texts.clear}', "@slots.in('clearBoxes')");
  order(modal('resetSettingsModal'), 'points(${texts.reset}', "@slots.in('resetBoxes')");
  order(modal('deleteData'), 'points(${texts.delete}', "@slots.in('deleteBoxes')");
  order(modal('deleteData'), "@slots.in('deleteBoxes')", 'id="deleteDataConfirm"');
  ['Clear your data', 'Reset your settings', 'Delete your local storage'].forEach(function (t) {
    ['clearData', 'resetSettingsModal', 'deleteData'].forEach(function (id) { assert.ok(modal(id).indexOf('>' + t + '</div>') < 0, id + ': ' + t); });
  });
  assert.match(modal('deleteData'), /This can\\'t be undone!/);
  // Cloud Backup: just "Coming later"
  const s = read('templates/core/settings.html');
  const i = s.indexOf('id="storageCloud"');
  assert.match(s.slice(i, i + 120), /<span class="text-muted">Coming later<\/span>/);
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

test('Settings: the Delete, Clear and Reset pop-ups are titled like their buttons', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'settings.html'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'parts.html'), 'utf8');
  ['Delete Local Storage', 'Clear Data', 'Reset Default Settings'].forEach(function (t) {
    assert.ok(html.indexOf('<h2 class="modal-title h5">' + t + '</h2>') >= 0, t);
  });
});

test('Settings: the pop-ups\' buttons say the same as the page\'s (Delete Local Storage, Clear Data, Reset Default Settings)', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'settings.html'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'parts.html'), 'utf8');
  assert.match(html, /id="deleteDataOk" disabled>Delete Local Storage<\/button>/);
  assert.match(html, /id="clearDataOk">Clear Data<\/button>/);
  assert.match(html, /id="resetSettingsOk">Reset Default Settings<\/button>/);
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

test('Settings: Storage\'s first row is System Registry: its key in a fixed box (none: "Not registered", red)', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'settings.js'), 'utf8');
  assert.match(js, /el\('td', 'text-nowrap fw-semibold pt-2', st\.registry \|\| 'Registry'\)/);
  assert.match(js, /keyBox\.type = 'text'; keyBox\.disabled = true;/);
  assert.match(js, /keyBox\.placeholder = 'Not registered';/);
  assert.match(js, /\(st\.chosen \? '' : ' is-invalid'\)/);
  assert.doesNotMatch(js, /function storageState/);   // no tick any more
  assert.ok(js.indexOf("st.registry || 'Registry'") < js.indexOf("'Database'"));
});

test('Settings: the Clear Data, Delete Local Storage and Reset Default Settings buttons sit inside their blocks', () => {
  const js = read('static/core/js/settings.js');
  assert.match(js, /var b = UI\.block\(kind, title, points, button\);/);   // the button goes inside (ui.test.js)
  const html = read('templates/core/settings.html');
  assert.match(html, />Reset Default Settings<\/button><\/div>\s*<\/div>/);
});

test('Settings: each block\'s button takes its colour (info: Clear Data, Reset Default Settings; danger: Delete Local Storage)', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'settings.js'), 'utf8');
  assert.match(js, /el\('button', 'btn btn-sm btn-info-emphasis', 'Clear Data'\)/);
  assert.match(js, /el\('button', 'btn btn-sm btn-danger-emphasis', 'Delete Local Storage'\)/);
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'settings.html'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'parts.html'), 'utf8');
  assert.match(html, /class="btn btn-sm btn-info-emphasis mt-2" id="resetSettings"/);
});

test('Settings: the block buttons are filled with their block\'s text colour (Bootstrap\'s info / danger text emphasis)', () => {
  const frag = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'fragments.html'), 'utf8') +
    fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'css', 'app.css'), 'utf8');   // (the styles)
  assert.match(frag, /\.btn-info-emphasis \{[^}]*--bs-btn-bg:var\(--bs-info-text-emphasis\)/);
  assert.match(frag, /\.btn-danger-emphasis \{[^}]*--bs-btn-bg:var\(--bs-danger-text-emphasis\)/);
});

test('Settings: the Clear / Delete / Reset blocks use the whole width of their card\'s footer', () => {
  const js = read('static/core/js/settings.js');
  assert.match(js, /var col = el\('div', 'col-md-6'\);/);   // Storage's two, side by side
  const html = read('templates/core/settings.html');
  assert.match(html, /<div class="card-footer bg-transparent small">\s*<div class="alert alert-info px-3 py-2 mb-0">/);   // General's footer
});

test('Settings: the block buttons turn a little lighter on hover (not near-black)', () => {
  const frag = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'templates', 'core', 'fragments.html'), 'utf8') +
    fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'css', 'app.css'), 'utf8');   // (the styles)
  assert.match(frag, /--bs-btn-hover-bg:color-mix\(in srgb, var\(--bs-info-text-emphasis\) 80%, #fff\)/);
  assert.match(frag, /--bs-btn-hover-bg:color-mix\(in srgb, var\(--bs-danger-text-emphasis\) 80%, #fff\)/);
  assert.doesNotMatch(frag, /#03343e|#3a0e12/);
});

test('Settings: the System Registry box is as wide as the Database box (the Save column left empty)', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'settings.js'), 'utf8');
  assert.match(js, /var regTd = el\('td', 'w-100 pt-2'\);/);
  assert.match(js, /reg\.appendChild\(regTd\);\s*reg\.appendChild\(el\('td'\)\);/);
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

test('Setup: its steps (General, Storage, then API Keys and the app\'s), with Next / Back / Finish, using Settings\' controls', () => {
  const html = read('templates/core/setup.html') + read('templates/core/parts.html');
  assert.match(html, /<h1 class="h3 mb-3">Setup<\/h1>/);
  assert.match(html, /<div class="container pb-5"/);   // as wide as Settings (no narrower max-width)
  // each card's header: its name, and "Step n of N" on the right (no numbered pills)
  const at = function (t) { return html.indexOf('<span class="fw-semibold me-auto">' + t + '</span>'); };
  assert.ok(at('General') > 0 && at('General') < at('Storage') && at('Storage') < at('API Keys'));
  assert.match(html, /th:text="\|Step 1 of \$\{total\}\|"/);
  assert.doesNotMatch(html, /setup-pill/);
  ['id="themes"', 'id="storage"', 'id="keys"', 'id="setupFinish"', 'id="apiInfo"', "@slots.in('setupSteps')"]
    .forEach(function (id) { assert.ok(html.indexOf(id) >= 0, id); });
  assert.match(html, /window\.SETUP = true/);
  assert.match(html, /\/core\/js\/setup\.js/);
  const js = read('static/core/js/settings.js');
  // Settings-only parts are skipped on Setup (no Clear / Delete, no reload: Finish instead)
  assert.match(js, /if \(!footer \|\| SETUP\) return;/);
  assert.match(js, /r\.ready && !wasReady && !SETUP/);
  const nav = read('templates/core/fragments.html');
  assert.match(nav, /\$\{ready != false\} \? 'Settings' : 'Setup'/);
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

test('Storage: Setup offers Documents (recommended), OneDrive and Somewhere else…; Browse… is the app\'s own folder browser', () => {
  const js = read('static/core/js/settings.js');
  assert.match(js, /F\.getJson\('\/api\/settings\/storage\/places'\)/);
  assert.match(js, /placeChoice\('other', 'Somewhere else…'/);
  assert.match(js, /\(i === 0 \? ' \(recommended\)'/);
  assert.match(js, /var v = picked && picked\.value !== 'other' \? picked\.value : input\.value\.trim\(\);/);
  assert.match(js, /window\.FolderPicker\.pick\(input\.value\.trim\(\) \|\| st\.suggested\)/);   // no Windows pop-up
  assert.match(read('static/core/js/folder-picker.js'), /\/api\/settings\/storage\/folders\?dir=/);
  ['settings.html', 'setup.html'].forEach(function (t) {
    const html = read('templates/core/' + t);
    assert.ok(html.indexOf('~{core/parts :: folderPickerModal}') >= 0, t);
  });
  // nothing typed in the box until saved; Setup: no Save (its Next saves)
  assert.match(js, /input\.value = st\.chosen \? \(st\.next \|\| st\.file\) : '';/);
  assert.match(js, /if \(!SETUP\) tdB\.appendChild\(save\);/);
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
  assert.match(js, /item\('🗄 ' \+ n \+ ' \(use this file\)', function \(\) \{ useFile\(n\); \}/);
  assert.match(js, /useFile = function \(n\) \{\s*done = true; modal\.hide\(\);/);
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

test('Settings: the Reset / Clear / Delete blocks sit in their cards\' footers (Storage\'s side by side, hidden on Cloud Backup)', () => {
  const js = read('static/core/js/settings.js');
  const html = read('templates/core/settings.html');
  assert.match(html, /<div class="card-footer bg-transparent small" id="storageActions"><\/div>/);
  assert.match(js, /var footer = \$\('storageActions'\);/);
  assert.match(js, /classList\.toggle\('d-none', t\.getAttribute\('data-bs-target'\) === '#storageCloud'\)/);
});

test('Templates: Setup and Settings share their General rows and pop-ups from core/parts.html (one copy)', () => {
  ['settings.html', 'setup.html'].forEach(function (t) {
    const html = read('templates/core/' + t);
    ['generalRows', 'removeKeyModal', 'apiInfoModal', 'folderPickerModal', 'pageScripts'].forEach(function (f) {
      assert.ok(html.indexOf('~{core/parts :: ' + f + '}') >= 0, t + ' uses ' + f);
    });
    assert.ok(html.indexOf('id="themes"') < 0, t + ': no copy of its own');
  });
  const parts = read('templates/core/parts.html');
  ['generalRows', 'removeKeyModal', 'apiInfoModal', 'folderPickerModal', 'resetModal', 'clearModal', 'deleteModal', 'pageScripts']
    .forEach(function (f) { assert.ok(parts.indexOf('th:fragment="' + f) >= 0, f); });
});
