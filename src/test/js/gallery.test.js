// The demo app's Gallery page (static/demo/gallery.js): it builds every piece of the kit without an error, in order.
// (If a change to ui.js breaks a piece, the page stops part-way: this catches it.)
const test = require('node:test');
const assert = require('node:assert');
const { load, settle } = require('./load-scripts');

const THEMES = { theme: 'burgundy', themes: [
  { key: 'black', name: 'Black', color: '#1f2326' }, { key: 'burgundy', name: 'Burgundy', color: '#6d1f2f' }] };

function gallery() {
  return load(['app.js', 'ui.js', '../../demo/gallery.js'], { html: '<div id="gallery"></div>', routes: { '/api/settings': THEMES } });
}
const titles = (w, sel) => w.document.querySelectorAll(sel).map(e => e.textContent);

test('Gallery: every section, in order, with no error', async () => {
  const w = gallery();
  await settle();
  const root = w.document.getElementById('gallery');
  assert.strictEqual(root.querySelector('h1').textContent, 'Gallery');
  const sections = root.children.filter(c => /\bcard\b/.test(c.className)).map(c => c.querySelector('.card-header .ui-title').textContent);
  assert.deepStrictEqual(sections, ['Inputs', 'Buttons', 'Badges, Chips, Bars and More', 'Notifications', 'Pop-ups', 'Cards']);
  assert.deepStrictEqual(w.notes.filter(n => n.type === 'danger'), [], 'no errors shown');
});

test('Gallery: the cards (titles without "A"), the theme picker and the pop-up kinds', async () => {
  const w = gallery();
  await settle();
  const cards = titles(w, '#gallery .card .card .card-header .ui-title');
  assert.deepStrictEqual(cards, ['Card', 'Card With Tabs', 'Card With Table', 'Card With Chart', 'Card With Settings', 'Card Loading']);
  assert.deepStrictEqual(w.document.querySelectorAll('#gallery input[name="galleryTheme"]').map(i => i.checked), [false, true], 'the theme in use is picked');
  const settings = w.document.querySelectorAll('#gallery .card .card').find(c => c.querySelector('.ui-title').textContent === 'Card With Settings');
  assert.strictEqual(settings.querySelectorAll('.card-footer .ui-usage').length, 2, 'the APIs\' usage in its footer, as in the betting app');
  const loading = w.document.getElementById('galleryLoadLive').closest('.card');
  assert.deepStrictEqual(loading.querySelectorAll('.nav-link').map(b => b.textContent), ['Once', 'Steps', 'Live']);
  assert.strictEqual(loading.querySelector('.card-header .ui-head-btn').title, 'Play', 'Play / Pause next to the title, on every tab');
  const section = name => w.document.getElementById('gallery').children.find(c => c.querySelector && c.querySelector('.card-header .ui-title') &&
    c.querySelector('.card-header .ui-title').textContent === name);
  const popups = section('Pop-ups').querySelectorAll('.gallery-tile .ui-title').map(d => d.textContent);
  assert.deepStrictEqual(popups, ['Basic', 'Form', 'Detailed', 'Confirmation', 'Danger Confirmation'], 'no Small or Large any more');
  assert.deepStrictEqual(section('Pop-ups').querySelectorAll('button').map(b => b.textContent.trim()), ['Open Pop-up', 'Open Pop-up', 'Open Pop-up', 'Open Pop-up', 'Open Pop-up']);
  assert.ok(!titles(w, '#gallery .ui-title').some(t => /^A /.test(t) || t === 'Tables'), 'no "A ..." titles, no Tables section');
  section('Pop-ups').querySelectorAll('.gallery-tile').forEach(tile => assert.ok(tile.children[1].textContent, 'each pop-up tile has its note'));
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
  const card = w.document.querySelectorAll('#gallery .card .card').find(c => c.querySelector('.ui-title').textContent === 'Card With Table');
  const tfoot = card.querySelector('tfoot');
  assert.match(tfoot.textContent, /Total.*58/);
  const input = card.querySelector('.card-header input');
  input.value = 'veg';
  input.dispatchEvent(new w.Event('input'));
  assert.strictEqual(card.querySelectorAll('tbody tr').length, 2);
});

test('Gallery: Live: Play adds a line on top (NEW, +1), Pause stops the refresh', async () => {
  const w = gallery();
  await settle();
  const card = w.document.getElementById('galleryLoadLive').closest('.card');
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
  assert.strictEqual(card.querySelector('[data-bs-target="#galleryLoadLive"] .ui-tab-count').textContent, '+1', 'on the Live tab (not open)');
  play.click();
  assert.strictEqual(play.title, 'Play');
  assert.strictEqual(card.querySelectorAll('.ui-feed-latest').length, 0, 'paused: no blinking dot');
});

test('Gallery: the Form pop-up: Save checks it first, then the pop-up closes', async () => {
  const w = gallery();
  await settle();
  const tile = w.document.querySelectorAll('#gallery .gallery-tile').find(t => t.querySelector('.ui-title').textContent === 'Form');
  tile.querySelector('button').click();
  const pop = w.document.body.children.filter(c => /\bmodal\b/.test(c.className)).pop();
  assert.strictEqual(pop.querySelector('.modal-title').textContent, 'Add Record');
  assert.ok(!pop.querySelector('.modal-footer'), 'the form has its own Save and Cancel');
  const save = pop.querySelectorAll('button').find(b => b.textContent === 'Add Record');
  save.click();
  assert.match(pop.textContent, /Needed\./);
  const [name, amount] = pop.querySelectorAll('input');
  name.value = 'Lamp'; amount.value = '25';
  save.click();
  await new Promise(r => setTimeout(r, 700));
  assert.strictEqual(w.modals[w.modals.length - 1].shown, false, 'the pop-up closed');
});
