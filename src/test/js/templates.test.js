// The template's Templates and Components pages (static/core/js/gallery.js): it builds every piece of the kit without an error, in order.
// (If a change to ui.js breaks a piece, the page stops part-way: this catches it.)
const test = require('node:test');
const assert = require('node:assert');
const { load, settle } = require('./load-scripts');

const THEMES = { theme: 'burgundy', themes: [
  { key: 'black', name: 'Black', color: '#1f2326' }, { key: 'burgundy', name: 'Burgundy', color: '#6d1f2f' }] };

/** The Templates page (or, with 'components', the Components page): the same script draws either. */
function page(which) {
  return load(['app.js', 'ui.js', 'cards.js', 'gallery.js'], { html: '<div id="' + (which || 'templates') + '"></div>', routes: { '/api/settings': THEMES } });
}
const titles = (w, sel) => w.document.querySelectorAll(sel).map(e => e.textContent);
/** A section of the page (a card with that title, straight under #templates). */
const rootOf = w => w.document.getElementById('templates') || w.document.getElementById('components');
const sectionOf = (w, name) => rootOf(w).children.find(c => c.querySelector && c.querySelector('.card-header .ui-title') &&
  c.querySelector('.card-header .ui-title').textContent === name);
/** The cards in a section (Card Templates, Footer Templates): their titles, or one of them. */
const cardsIn = (w, name) => sectionOf(w, name).querySelector('.tab-pane').querySelectorAll('.card');   // (the Visual tab's)
const cardOf = (w, title) => w.document.querySelectorAll('#templates .card .card').find(c => (c.querySelector('.ui-title') || {}).textContent === title);

test('Templates page: every section, in order, with no error', async () => {
  const w = page();
  await settle();
  const root = w.document.getElementById('templates');
  assert.strictEqual(root.querySelector('h1').textContent, 'Templates');
  const sections = root.children.filter(c => /\bcard\b/.test(c.className)).map(c => c.querySelector('.card-header .ui-title').textContent);
  assert.deepStrictEqual(sections, ['Notifications', 'Pop-ups', 'Cards', 'Card Footers'], 'what\'s built from the components');
  assert.deepStrictEqual(w.notes.filter(n => n.type === 'danger'), [], 'no errors shown');
});

test('Components page: the small pieces, in order, each row with its short note under it (as in Settings), each with its code', async () => {
  const w = page('components');
  await settle();
  const root = w.document.getElementById('components');
  assert.strictEqual(root.querySelector('h1').textContent, 'Components');
  const sections = root.children.filter(c => /\bcard\b/.test(c.className)).map(c => c.querySelector('.card-header .ui-title').textContent);
  assert.deepStrictEqual(sections, ['Toggles', 'Pickers', 'Inputs', 'Forms', 'Buttons', 'Text', 'Blocks', 'Tiles', 'Data', 'Badges and Chips', 'Progress and Empty', 'Icons'], 'a section each kind');
  // Theme, on the title's right: a pop-up with the theme and the mode (as Settings' rows)
  const themeBtn = root.querySelector('.page-head').querySelectorAll('button').find(b => b.textContent === 'Theme');
  assert.ok(themeBtn, 'the Theme button');
  themeBtn.click();
  const pop = w.popUp();
  assert.strictEqual(pop.querySelector('.modal-title').textContent, 'Theme');
  assert.strictEqual(pop.querySelector('.ui-modal-note'), null, 'no message by the buttons');
  assert.deepStrictEqual(pop.querySelectorAll('.ui-rows tr').map(tr => tr.children[0].textContent), ['Theme', 'Mode']);
  assert.deepStrictEqual(pop.querySelectorAll('input[name="galleryTheme"]').map(i => i.checked), [false, true], 'the theme picked');
  assert.deepStrictEqual(pop.querySelectorAll('input[name="galleryMode"]').map(i => i.id), ['galleryMode-light', 'galleryMode-dark', 'galleryMode-auto']);
  // what the page is, at the top: Bootstrap, and a link to it
  assert.match(root.querySelector('.alert-info').textContent, /About Components[^]*Bootstrap 5/);
  assert.ok(root.querySelector('.alert-info').classList.contains('ui-block'), 'small text, as every block');
  assert.ok(root.querySelector('.alert-info').querySelectorAll('a').some(a => /getbootstrap\.com/.test(a.href)), 'a link to Bootstrap\'s own pages');
  for (const name of ['Toggles', 'Pickers', 'Inputs', 'Forms', 'Buttons', 'Text', 'Blocks', 'Tiles', 'Data', 'Badges and Chips', 'Progress and Empty', 'Icons']) {
    const sec = sectionOf(w, name);
    assert.deepStrictEqual(sec.children[0].querySelectorAll('.nav-link').map(b => b.textContent), ['Visual', 'Code'], name);
    const rows = sec.querySelector('table.ui-rows').children[0].children;
    rows.forEach(tr => {   // (its own rows, not tables inside)
      assert.match(tr.children[1].lastElementChild.className, /text-muted small/, name + ' › ' + tr.children[0].textContent + ': a short note under it');
    });
    assert.strictEqual(sec.querySelectorAll('pre.ui-code').length, rows.length, name + ': a block of code for each row');
  }
  assert.match(sectionOf(w, 'Toggles').querySelectorAll('pre.ui-code')[0].textContent, /^UI\.toggle\(\s*'galleryToggle'/);
});

test('Templates page: the cards (titles without "A"), the theme picker and the pop-up kinds', async () => {
  const w = page();
  await settle();
  const cards = cardsIn(w, 'Cards').map(c => c.querySelector('.card-header .ui-title').textContent);
  assert.deepStrictEqual(cards, ['Card', 'Card Table', 'Card Chart', 'Card Inputs', 'Card Grid']);
  const footers = sectionOf(w, 'Card Footers').querySelectorAll('pre.ui-code').map(p => p.closest('.card').querySelector('.ui-title').textContent);
  assert.deepStrictEqual(footers, ['Updated & Source', 'Usage', 'Pagination', 'Info & Danger Zones']);
  assert.ok(!cardOf(w, 'Card Grid').querySelector('.ui-tile-box button'), 'the grid\'s tiles have no buttons');
  assert.deepStrictEqual(cardOf(w, 'Card Grid').querySelectorAll('.nav-link').map(b => b.textContent), ['Grid', 'Carousel'], 'its two views, a tab each');
  assert.ok(cardOf(w, 'Card Grid').querySelectorAll('.tab-pane')[1].querySelector('.ui-carousel'), 'the carousel');
  assert.deepStrictEqual(cardOf(w, 'Card Grid').querySelector('.tab-pane').querySelectorAll('.ui-tile-box').map(b => (b.className.match(/alert-(\w+)/) || [0, 'clear'])[1]),
    ['info', 'success', 'warning', 'danger'], 'every coloured tile');
  const grid = cardOf(w, 'Card Grid').querySelector('.tab-pane');
  assert.ok(grid.querySelector('.ui-stat'), 'a Stat Tile (one big number)');
  assert.ok(grid.querySelector('.ui-figures'), 'Figures (several numbers)');
  assert.strictEqual(w.document.getElementById('ex-usage').querySelectorAll('.card-footer .ui-usage').length, 2, 'the APIs\' usage in a footer, as in the betting app');
  assert.deepStrictEqual(w.document.getElementById('ex-info-danger-zones').querySelectorAll('.card-footer .alert').map(a => a.className.match(/alert-(info|danger)/)[1]),
    ['info', 'danger'], 'side by side');
  assert.deepStrictEqual(w.document.getElementById('ex-info-danger-zones').querySelectorAll('.card-footer .alert button').map(b => b.textContent), ['Button', 'Delete'],
    'each zone has its button');
  assert.match(w.document.getElementById('ex-updated-source').querySelector('.card-footer').textContent, /Updated 2 minutes agoSource: Source/);
  const loading = cardOf(w, 'Card');
  assert.deepStrictEqual(loading.querySelectorAll('.nav-link').map(b => b.textContent), ['Content', 'Fetch', 'Refresh', 'Stream']);
  assert.strictEqual(loading.querySelector('.card-header .ui-head-btn').title, 'Play', 'Play / Pause next to the title, on every tab');
  const section = name => sectionOf(w, name);
  const popups = section('Pop-ups').querySelectorAll('.ui-tile-box .ui-title').map(d => d.textContent);
  assert.deepStrictEqual(popups, ['Basic', 'Details', 'Loading', 'Profile', 'Form', 'Folder Picker', 'Confirmation', 'Danger Confirmation'], 'no Small or Large any more');
  assert.deepStrictEqual(section('Pop-ups').querySelector('.tab-pane').querySelectorAll('button').map(b => b.textContent.trim()), ['Try It', 'List', 'Grid', 'Try It', 'Try It', 'Try It', 'Try It', 'Try It', 'Try It'], 'Details: List and Grid');
  assert.ok(!titles(w, '#templates .ui-title').some(t => /^A /.test(t) || t === 'Tables'), 'no "A ..." titles, no Tables section');
  section('Pop-ups').querySelectorAll('.ui-tile-box').forEach(tile => assert.ok(tile.children[1].textContent, 'each pop-up tile has its note'));
});

test('Templates page: Card Table: search narrows it, totals add up', async () => {
  const w = page();
  await settle();
  const card = cardOf(w, 'Card Table');
  const tfoot = card.querySelector('tfoot');
  assert.match(tfoot.textContent, /Total.*150/);
  const input = card.querySelector('.card-header input');
  input.value = 'item 2';
  input.dispatchEvent(new w.Event('input'));
  assert.strictEqual(card.querySelectorAll('tbody tr').length, 1);
});

test('Templates page: Live: Play adds a line on top (NEW, +1), Pause stops the refresh', async () => {
  const w = page();
  await settle();
  const card = cardOf(w, 'Card');
  const play = card.querySelector('.ui-head-btn');
  const lines = () => card.querySelectorAll('.ui-feed-line').length;
  const before = lines();
  play.click();
  assert.strictEqual(play.title, 'Pause');
  w.tick();   // one round of the page's intervals: the next update
  assert.ok(lines() > before, 'a new line');
  const top = card.querySelector('.ui-feed-line');
  assert.match(top.className, /ui-new/);
  assert.ok(top.querySelector('.ui-new-pill'));
  const liveTab = card.querySelectorAll('.nav-link').find(b => b.textContent.startsWith('Stream'));
  assert.strictEqual(liveTab.querySelector('.ui-tab-count').textContent, '+1', 'on the Stream tab (not open)');
  play.click();
  assert.strictEqual(play.title, 'Play');
  assert.strictEqual(card.querySelectorAll('.ui-feed-latest').length, 0, 'paused: no blinking dot');
});

test('Templates page: the Form pop-up: Save checks it first, then the pop-up closes', async () => {
  const w = page();
  await settle();
  const tile = w.document.querySelectorAll('#templates .ui-tile-box').find(t => t.querySelector('.ui-title').textContent === 'Form');
  tile.querySelector('button').click();
  const pop = w.document.body.children.filter(c => /\bmodal\b/.test(c.className)).pop();
  assert.strictEqual(pop.querySelector('.modal-title').textContent, 'Title');
  // its buttons where every pop-up's are: the footer, on the right, Cancel first, the main action last
  assert.deepStrictEqual(pop.querySelector('.modal-footer').querySelectorAll('button').map(b => b.textContent), ['Cancel', 'Save']);
  assert.ok(!pop.querySelector('.modal-body button.btn-theme'), 'none left in the form');
  const save = pop.querySelectorAll('button').find(b => b.textContent === 'Save');
  save.click();
  assert.match(pop.textContent, /Needed\./);
  const [name, amount] = pop.querySelectorAll('input');
  name.value = 'Text'; amount.value = '25';
  save.click();
  await new Promise(r => setTimeout(r, 700));
  assert.strictEqual(w.modals[w.modals.length - 1].shown, false, 'the pop-up closed');
});

test('Templates page: the footers in a card with its title, no content; Pagination: ‹ 1 2 3 ›, "Showing 4–6 of 8" on the second page', async () => {
  const w = page();
  await settle();
  const sec = sectionOf(w, 'Card Footers');
  ['ex-updated-source', 'ex-usage', 'ex-pagination', 'ex-info-danger-zones'].forEach(id => {
    const shell = w.document.getElementById(id);
    assert.ok(shell && sec.contains(shell), id);
    assert.ok(shell.querySelector('.card-header .ui-title'), id + ': its title');
    assert.strictEqual(shell.querySelector('.card-body'), null, id + ': no content');
    assert.ok(shell.querySelector('.card-footer'), id);
  });
  const foot = w.document.getElementById('ex-pagination').querySelector('.card-footer');
  assert.match(foot.textContent, /Showing 1–3 of 8/);
  const pages = () => foot.querySelectorAll('.page-link').map(b => b.textContent);
  assert.deepStrictEqual(pages(), ['‹', '1', '2', '3', '›']);
  foot.querySelectorAll('.page-link').find(b => b.textContent === '2').click();
  assert.match(foot.textContent, /Showing 4–6 of 8/);
  foot.querySelectorAll('.page-link').find(b => b.textContent === '›').click();
  assert.match(foot.textContent, /Showing 7–8 of 8/);
});

test('Templates page: each templates section has Visual and Code tabs; Code shows each example\'s own code, under its title', async () => {
  const w = page();
  await settle();
  for (const [name, count, first] of [['Cards', 5, /^Cards\.basic\(\{\s+title: 'Card',\s+image: \[picture, 'Image'\],\s+tabs: \[/], ['Card Footers', 4, /^Footers\.updated\(\s+'Updated 2 minutes ago'/]]) {
    const sec = sectionOf(w, name);
    assert.deepStrictEqual(sec.children[0].querySelectorAll('.nav-link').map(b => b.textContent), ['Visual', 'Code'], name);
    const code = sec.querySelectorAll('pre.ui-code');
    assert.strictEqual(code.length, count, name + ': a block of code for each example');
    assert.match(code[0].textContent, first);
    const codeCards = code.map(pre => pre.closest('.card'));
    assert.ok(codeCards.every(c => c.querySelector('.card-header .ui-title').textContent), 'each in a card with its title');
    assert.ok(codeCards.every(c => !c.querySelector('.nav-link')), 'just the title and the code: no tabs');
  }
  const table = sectionOf(w, 'Cards').querySelectorAll('pre.ui-code').find(p => /Card Table/.test(p.textContent));
  assert.match(table.textContent, /Cards\.table\(\{\n  title: 'Card Table',.*\n  columns: \[\n/s, 'the real code, laid out neatly');
  assert.match(sectionOf(w, 'Card Footers').textContent, /Footers\.usage\(\[/);
});

test('Templates page: Pop-up and Notification Templates have Visual and Code tabs: each pop-up\'s and notification\'s own code', async () => {
  const w = page();
  await settle();
  const pop = sectionOf(w, 'Pop-ups');
  assert.deepStrictEqual(pop.children[0].querySelectorAll('.nav-link').map(b => b.textContent), ['Visual', 'Code']);
  const popCode = pop.querySelectorAll('pre.ui-code').map(p => p.closest('.card').querySelector('.ui-title').textContent);
  assert.deepStrictEqual(popCode, ['Basic', 'Details', 'Details', 'Loading', 'Profile', 'Form', 'Folder Picker', 'Confirmation', 'Danger Confirmation'], '(Details: a tab each way)');
  assert.match(pop.querySelectorAll('pre.ui-code')[7].textContent, /^UI\.confirm\(\{\n  title: 'Title',[^]*\}\)\.then\(function \(yes\)/);
  const note = sectionOf(w, 'Notifications');
  const noteCode = note.querySelectorAll('pre.ui-code');
  assert.strictEqual(noteCode.length, 6, 'Info\'s three ways, then Success, Warning, Danger');
  const info = note.querySelectorAll('.card').find(c => c.querySelector('.ui-title') && c.querySelector('.ui-title').textContent === 'Info' && c.querySelector('pre.ui-code'));
  assert.deepStrictEqual(info.querySelectorAll('.nav-link').map(b => b.textContent), ['Notify', 'Progress', 'Steps'], 'Info\'s ways as tabs');
  assert.match(info.querySelectorAll('pre.ui-code')[1].textContent, /^progress\('galleryProgress', 'Loading…'\);/);
  assert.strictEqual(noteCode[3].textContent, "notify('Success notification.', 'success');");
});

test('every template and component the overlay names has its example on these pages (its label opens it)', async () => {
  const check = async (which, names, component) => {
    const w = load(['app.js', 'ui.js', 'cards.js', 'inspect.js', 'gallery.js'], { html: '<div id="' + which + '"></div>', routes: { '/api/settings': THEMES } });
    await settle();
    names.forEach(name => {
      const link = w.Inspect.linkOf(name, component);
      assert.ok(link.startsWith('/ui/' + which + '#'), name + ': ' + link);
      assert.ok(w.document.getElementById(link.split('#')[1]), name + ' → #' + link.split('#')[1] + ' is on the ' + which + ' page');
    });
  };
  await check('templates', ['Card', 'Card Table', 'Card Chart', 'Card Inputs',
    'Card Grid', 'Footer: Updated & Source', 'Footer: Usage', 'Footer: Pagination', 'Footer: Zone', 'Footer: Side by Side',
    'Footer: Steps', 'Pop-up', 'Pop-up: Basic', 'Pop-up: Profile', 'Pop-up: Details', 'Pop-up: Confirmation', 'Pop-up: Danger Confirmation', 'Pop-up: Folder Picker',
    'Notification', 'Notification: Steps']);
  await check('components', ['Toggle', 'Sticky Toggle', 'On / Off', 'Text Input', 'Number Input', 'Select', 'Search', 'Date Input',
    'Path Picker', 'Choice', 'Tiles', 'Progress Bar', 'Stat', 'Figures', 'Empty', 'Loading', 'Heading', 'Text', 'Rows', 'Tile', 'Grid',
    'Carousel', 'Form', 'Button', 'Icon Button', 'Link', 'Badge', 'Chip', 'Block', 'Box', 'Boxes', 'Table', 'Chart', 'Timeline', 'Usage'], true);
});

test('Templates page: what templates are, and Usage (a pop-up: it looks at each of the app\'s pages)', async () => {
  const w = page();
  await settle();
  const root = w.document.getElementById('templates');
  assert.match(root.querySelector('.alert-info').textContent, /About Templates/);
  const buttons = root.querySelector('.page-head').querySelectorAll('button').map(b => b.textContent);
  assert.deepStrictEqual(buttons, ['Usage', 'Theme'], 'Usage beside Theme');
  root.querySelector('.page-head').querySelectorAll('button')[0].click();
  const pop = w.popUp();
  assert.strictEqual(pop.querySelector('.modal-title').textContent, 'Usage');
  assert.ok(pop.querySelector('.ui-empty, .ui-loading, table, [data-ui]'), 'something in it at once (no pages here: says so)');
});

test('Notifications: a Card Grid, a coloured tile each kind with its Try It; examples are plain placeholders (as Bootstrap\'s)', async () => {
  const w = page();
  await settle();
  const sec = sectionOf(w, 'Notifications');
  assert.strictEqual(sec.getAttribute('data-ui'), 'Card Grid');
  const tiles = sec.querySelector('.tab-pane').querySelectorAll('.ui-tile-box');
  assert.deepStrictEqual(tiles.map(t => t.querySelector('.ui-title').textContent), ['Info', 'Success', 'Warning', 'Danger']);
  assert.deepStrictEqual(tiles.map(t => t.className.match(/alert-(\w+)/)[1]), ['info', 'success', 'warning', 'danger']);
  assert.deepStrictEqual(tiles[0].querySelectorAll('button').map(b => b.textContent.trim()), ['Try It', 'Progress', 'Steps']);
  for (const which of ['templates', 'components']) {
    const p = which === 'templates' ? w : page('components');
    await settle();
    const shown = p.document.getElementById(which).querySelectorAll('.tab-pane').map(t => t.textContent).join(' ');
    assert.doesNotMatch(shown, /Record|Archive|Backup|Example API|Hills/, which + ': no made-up content');
  }
});
