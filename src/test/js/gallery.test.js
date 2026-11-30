// The demo app's Gallery page (static/demo/gallery.js): it builds every piece of the kit without an error, in order.
// (If a change to ui.js breaks a piece, the page stops part-way: this catches it.)
const test = require('node:test');
const assert = require('node:assert');
const { load, settle } = require('./load-scripts');

const THEMES = { theme: 'burgundy', themes: [
  { key: 'black', name: 'Black', color: '#1f2326' }, { key: 'burgundy', name: 'Burgundy', color: '#6d1f2f' }] };

function gallery() {
  return load(['app.js', 'ui.js', 'cards.js', '../../demo/gallery.js'], { html: '<div id="gallery"></div>', routes: { '/api/settings': THEMES } });
}
const titles = (w, sel) => w.document.querySelectorAll(sel).map(e => e.textContent);
/** A section of the page (a card with that title, straight under #gallery). */
const sectionOf = (w, name) => w.document.getElementById('gallery').children.find(c => c.querySelector && c.querySelector('.card-header .ui-title') &&
  c.querySelector('.card-header .ui-title').textContent === name);
/** The cards in a section (Card Templates, Footer Templates): their titles, or one of them. */
const cardsIn = (w, name) => sectionOf(w, name).querySelector('.tab-pane').querySelectorAll('.card');   // (the Visual tab's)
const cardOf = (w, title) => w.document.querySelectorAll('#gallery .card .card').find(c => c.querySelector('.ui-title').textContent === title);

test('Gallery: every section, in order, with no error', async () => {
  const w = gallery();
  await settle();
  const root = w.document.getElementById('gallery');
  assert.strictEqual(root.querySelector('h1').textContent, 'Gallery');
  const sections = root.children.filter(c => /\bcard\b/.test(c.className)).map(c => c.querySelector('.card-header .ui-title').textContent);
  assert.deepStrictEqual(sections, ['Inputs', 'Buttons', 'Badges, Chips, Bars and More', 'Notification Templates', 'Pop-up Templates', 'Card Body Templates', 'Card Footer Templates']);
  assert.deepStrictEqual(w.notes.filter(n => n.type === 'danger'), [], 'no errors shown');
});

test('Gallery: the cards (titles without "A"), the theme picker and the pop-up kinds', async () => {
  const w = gallery();
  await settle();
  const cards = cardsIn(w, 'Card Body Templates').map(c => c.querySelector('.card-header .ui-title').textContent);
  assert.deepStrictEqual(cards, ['Card', 'Card With Tabs', 'Card With Table', 'Card With Chart', 'Card With Inputs', 'Card Loading', 'Card With Grid']);
  const footers = cardsIn(w, 'Card Footer Templates').map(c => c.querySelector('.card-header .ui-title').textContent);
  assert.deepStrictEqual(footers, ['Updated & Source', 'Usage', 'Pagination', 'Info & Danger Zones']);
  assert.ok(!cardOf(w, 'Card With Grid').querySelector('button'), 'the grid\'s tiles have no buttons');
  assert.deepStrictEqual(cardOf(w, 'Card With Grid').querySelectorAll('.ui-tile-box').map(b => (b.className.match(/alert-(\w+)/) || [0, 'clear'])[1]),
    ['clear', 'info', 'success', 'warning', 'danger'], 'every kind of tile');
  assert.deepStrictEqual(w.document.querySelectorAll('#gallery input[name="galleryTheme"]').map(i => i.checked), [false, true], 'the theme in use is picked');
  assert.strictEqual(cardOf(w, 'Usage').querySelectorAll('.card-footer .ui-usage').length, 2, 'the APIs\' usage in a footer, as in the betting app');
  assert.deepStrictEqual(cardOf(w, 'Info & Danger Zones').querySelectorAll('.card-footer .alert').map(a => a.className.match(/alert-(info|danger)/)[1]),
    ['info', 'danger'], 'side by side');
  assert.deepStrictEqual(cardOf(w, 'Info & Danger Zones').querySelectorAll('.card-footer .alert button').map(b => b.textContent), ['Learn More', 'Delete All Records'],
    'each zone has its button');
  assert.match(cardOf(w, 'Updated & Source').querySelector('.card-footer').textContent, /Updated 2 minutes agoSource: Example API/);
  const loading = cardOf(w, 'Card Loading');
  assert.deepStrictEqual(loading.querySelectorAll('.nav-link').map(b => b.textContent), ['Once', 'Steps', 'Stream']);
  assert.strictEqual(loading.querySelector('.card-header .ui-head-btn').title, 'Play', 'Play / Pause next to the title, on every tab');
  const section = name => sectionOf(w, name);
  const popups = section('Pop-up Templates').querySelectorAll('.ui-tile-box .ui-title').map(d => d.textContent);
  assert.deepStrictEqual(popups, ['Basic', 'Form', 'Detailed', 'Confirmation', 'Danger Confirmation'], 'no Small or Large any more');
  assert.deepStrictEqual(section('Pop-up Templates').querySelector('.tab-pane').querySelectorAll('button').map(b => b.textContent.trim()), ['Try It', 'Try It', 'Try It', 'Try It', 'Try It']);
  assert.ok(!titles(w, '#gallery .ui-title').some(t => /^A /.test(t) || t === 'Tables'), 'no "A ..." titles, no Tables section');
  section('Pop-up Templates').querySelectorAll('.ui-tile-box').forEach(tile => assert.ok(tile.children[1].textContent, 'each pop-up tile has its note'));
  for (const name of ['Inputs', 'Buttons', 'Badges, Chips, Bars and More']) {
    section(name).querySelector('table.ui-rows').children[0].children.forEach(tr => {   // (its own rows, not tables inside)
      const cell = tr.children[1];
      assert.match(cell.lastElementChild.className, /text-muted small/, name + ' › ' + tr.children[0].textContent + ': a short note under it (as in Settings)');
    });
  }
});

test('Gallery: Card With Table: search narrows it, totals add up', async () => {
  const w = gallery();
  await settle();
  const card = cardOf(w, 'Card With Table');
  const tfoot = card.querySelector('tfoot');
  assert.match(tfoot.textContent, /Total.*58/);
  const input = card.querySelector('.card-header input');
  input.value = 'draft';
  input.dispatchEvent(new w.Event('input'));
  assert.strictEqual(card.querySelectorAll('tbody tr').length, 2);
});

test('Gallery: Live: Play adds a line on top (NEW, +1), Pause stops the refresh', async () => {
  const w = gallery();
  await settle();
  const card = cardOf(w, 'Card Loading');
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

test('Gallery: the Form pop-up: Save checks it first, then the pop-up closes', async () => {
  const w = gallery();
  await settle();
  const tile = w.document.querySelectorAll('#gallery .ui-tile-box').find(t => t.querySelector('.ui-title').textContent === 'Form');
  tile.querySelector('button').click();
  const pop = w.document.body.children.filter(c => /\bmodal\b/.test(c.className)).pop();
  assert.strictEqual(pop.querySelector('.modal-title').textContent, 'Add Record');
  assert.ok(!pop.querySelector('.modal-footer'), 'the form has its own Save and Cancel');
  const save = pop.querySelectorAll('button').find(b => b.textContent === 'Add Record');
  save.click();
  assert.match(pop.textContent, /Needed\./);
  const [name, amount] = pop.querySelectorAll('input');
  name.value = 'Record F'; amount.value = '25';
  save.click();
  await new Promise(r => setTimeout(r, 700));
  assert.strictEqual(w.modals[w.modals.length - 1].shown, false, 'the pop-up closed');
});

test('Gallery: the Pagination footer: 3 rows a page, ‹ 1 2 3 ›, "Showing 4–6 of 8" on the second page', async () => {
  const w = gallery();
  await settle();
  const card = cardOf(w, 'Pagination');
  assert.strictEqual(card.querySelectorAll('tbody tr').length, 3);
  const foot = card.querySelector('.card-footer');
  assert.match(foot.textContent, /Showing 1–3 of 8/);
  const pages = () => foot.querySelectorAll('.page-link').map(b => b.textContent);
  assert.deepStrictEqual(pages(), ['‹', '1', '2', '3', '›']);
  foot.querySelectorAll('.page-link').find(b => b.textContent === '2').click();
  assert.match(foot.textContent, /Showing 4–6 of 8/);
  assert.strictEqual(card.querySelector('tbody td').textContent, 'Record 4');
  foot.querySelectorAll('.page-link').find(b => b.textContent === '›').click();
  assert.match(foot.textContent, /Showing 7–8 of 8/);
});

test('Gallery: each templates section has Visual and Code tabs; Code shows each example\'s own code, under its title', async () => {
  const w = gallery();
  await settle();
  for (const [name, count, first] of [['Card Body Templates', 7, /^Cards\.basic\(\{\s+title: 'Card',/], ['Card Footer Templates', 4, /^Cards\.basic\(\{\s+title: 'Updated & Source'/]]) {
    const sec = sectionOf(w, name);
    assert.deepStrictEqual(sec.children[0].querySelectorAll('.nav-link').map(b => b.textContent), ['Visual', 'Code'], name);
    const code = sec.querySelectorAll('pre.ui-code');
    assert.strictEqual(code.length, count, name + ': a block of code for each example');
    assert.match(code[0].textContent, first);
    const codeCards = code.map(pre => pre.closest('.card'));
    assert.ok(codeCards.every(c => c.querySelector('.card-header .ui-title').textContent), 'each in a card with its title');
    assert.ok(codeCards.every(c => !c.querySelector('.nav-link')), 'just the title and the code: no tabs');
  }
  const table = sectionOf(w, 'Card Body Templates').querySelectorAll('pre.ui-code').find(p => /Card With Table/.test(p.textContent));
  assert.match(table.textContent, /Cards\.table\(\{\n  title: 'Card With Table',.*\n  columns: \[\n/s, 'the real code, laid out neatly');
  assert.match(sectionOf(w, 'Card Footer Templates').textContent, /footer: Footers\.usage\(\[/);
});

test('Gallery: Pop-up and Notification Templates have Visual and Code tabs: each pop-up\'s and notification\'s own code', async () => {
  const w = gallery();
  await settle();
  const pop = sectionOf(w, 'Pop-up Templates');
  assert.deepStrictEqual(pop.children[0].querySelectorAll('.nav-link').map(b => b.textContent), ['Visual', 'Code']);
  const popCode = pop.querySelectorAll('pre.ui-code').map(p => p.closest('.card').querySelector('.ui-title').textContent);
  assert.deepStrictEqual(popCode, ['Basic', 'Form', 'Detailed', 'Confirmation', 'Danger Confirmation']);
  assert.match(pop.querySelectorAll('pre.ui-code')[3].textContent, /^UI\.confirm\(\{\n  title: 'Archive Records',[^]*\}\)\.then\(function \(yes\)/);
  const note = sectionOf(w, 'Notification Templates');
  const noteCode = note.querySelectorAll('pre.ui-code');
  assert.strictEqual(noteCode.length, 6, 'Info\'s three ways, then Success, Warning, Danger');
  const info = note.querySelectorAll('.card').find(c => c.querySelector('.ui-title') && c.querySelector('.ui-title').textContent === 'Info' && c.querySelector('pre.ui-code'));
  assert.deepStrictEqual(info.querySelectorAll('.nav-link').map(b => b.textContent), ['Notify', 'Progress', 'Steps'], 'Info\'s ways as tabs');
  assert.match(info.querySelectorAll('pre.ui-code')[1].textContent, /^progress\('gallerySpin', 'Connecting…'\);/);
  assert.strictEqual(noteCode[3].textContent, "notify('Saved.', 'success');");
});
