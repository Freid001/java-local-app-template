// The card and footer templates (core/js/cards.js): what an app gets from each, with its own data
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./load-scripts');

const kit = () => load(['ui.js', 'cards.js']);

test('Cards.basic / tabs / inputs / grid: the title, the content, every card takes a footer', () => {
  const { Cards, Footers, UI } = kit();
  const basic = Cards.basic({ title: 'Notes', parts: [['Today', 'Two things.'], ['Later', 'One more.']], footer: Footers.updated('Updated just now') });
  assert.deepStrictEqual(basic.querySelectorAll('.ui-heading').map(h => h.textContent), ['Today', 'Later']);
  assert.match(basic.querySelector('.card-footer').textContent, /Updated just now/);
  const tabs = Cards.tabs({ title: 'Views', tabs: [['First', 'One'], ['Second', 'Two']] });
  assert.deepStrictEqual(tabs.querySelectorAll('.nav-link').map(b => b.textContent), ['First', 'Second']);
  const inputs = Cards.inputs({ title: 'Settings', rows: [['Sounds', UI.onOff('s', true, () => {}), 'Plays a sound.']] });
  assert.match(inputs.querySelector('table.ui-rows').textContent, /Sounds.*Plays a sound\./);
  const grid = Cards.grid({ title: 'Overview', tiles: [{ title: 'Records', note: '12' }, { title: 'Due', note: '3', kind: 'warning' }] });
  assert.strictEqual(grid.querySelectorAll('.ui-tile-box').length, 2);
  assert.ok(!grid.querySelector('button'), 'tiles only: no buttons');
});

test('Cards.table: a search box in the header (unless search: false); pageSize adds the pagination footer', () => {
  const { Cards } = kit();
  const rows = ['a', 'b', 'c', 'd', 'e'].map(n => ({ n }));
  const c = Cards.table({ title: 'Things', columns: [{ key: 'n', label: 'Name' }], rows, pageSize: 2 });
  assert.ok(c.querySelector('.card-header input'), 'search');
  assert.strictEqual(c.querySelectorAll('tbody tr').length, 2);
  assert.match(c.querySelector('.card-footer').textContent, /Showing 1–2 of 5/);
  c.table.goTo(2);
  assert.match(c.querySelector('.card-footer').textContent, /Showing 5–5 of 5/);
  const input = c.querySelector('.card-header input');
  input.value = 'c';
  input.dispatchEvent(new (load(['ui.js']).Event)('input'));
  assert.match(c.querySelector('.card-footer').textContent, /Showing 1–1 of 1/, 'a search starts from the first page');
  assert.ok(!Cards.table({ title: 'T', search: false, columns: [{ key: 'n', label: 'N' }], rows }).querySelector('.card-header input'));
});

test('Cards.chart: one view, no tabs; several, a tab each', () => {
  const { Cards } = kit();
  const one = Cards.chart({ title: 'Spending', type: 'bar', labels: ['a'], values: [1] });
  assert.ok(!one.querySelector('.nav-link'));
  assert.ok(one.querySelector('.ui-chart-bar'));
  const many = Cards.chart({ title: 'Spending', views: [{ label: 'Bars', type: 'bar', labels: ['a'], values: [1] }, { label: 'Pie', type: 'pie', labels: ['a'], values: [1] }] });
  assert.deepStrictEqual(many.querySelectorAll('.nav-link').map(b => b.textContent), ['Bars', 'Pie']);
});

test('Cards.loading: Live adds a line every few seconds (Play / Pause next to the title, +N on its tab)', () => {
  const w = kit();
  const c = w.Cards.loading({ title: 'Feed', tabs: [{ label: 'Once', load: () => 'x' }, { label: 'Live', live: { every: 1000, next: n => ({ time: '10:0' + n, text: 'Item ' + n }) } }] });
  const play = c.querySelector('.card-header .ui-head-btn');
  assert.strictEqual(play.title, 'Play');
  c.play();
  assert.strictEqual(play.title, 'Pause');
  w.tick();
  assert.strictEqual(c.timeline.querySelector('.ui-feed-line').textContent.replace('NEW', ''), '10:00Item 0');
  assert.strictEqual(c.querySelectorAll('.nav-link').find(b => b.textContent.startsWith('Live')).querySelector('.ui-tab-count').textContent, '+1');
  c.pause();
  assert.strictEqual(play.title, 'Play');
});

test('Footers: updated & source, usage boxes, a danger or info zone, pagination', () => {
  const { Footers, UI } = kit();
  assert.match(Footers.updated('Updated 2 minutes ago', ['Example API', 'https://example.com']).textContent, /Updated 2 minutes agoSource: Example API/);
  assert.strictEqual(Footers.usage([{ api: 'A', used: 1, limit: 10 }, { api: 'B' }]).querySelectorAll('.ui-usage').length, 2);
  const danger = Footers.zone('danger', null, ['Deletes everything'], UI.button('Delete'));
  assert.match(danger.className, /alert-danger/);
  assert.strictEqual(danger.querySelector('.ui-title').textContent, 'Danger Zone');
  assert.strictEqual(Footers.zone('info', null, ['Good to know']).querySelector('.ui-title').textContent, 'Info Zone');
});

test('every card type is a Card and takes tabs: a table, rows, tiles or a chart each; the names (Card Table...)', () => {
  const { Cards, UI } = kit();
  const tabsOf = c => c.querySelectorAll('.card-header .nav-link').map(b => b.textContent);
  const panes = c => c.querySelectorAll('.tab-pane');

  const t = Cards.table({ title: 'People', columns: [{ key: 'n', label: 'Name' }], pageSize: 2, tabs: [
    ['Home', { rows: [{ n: 'Ann' }, { n: 'Bob' }, { n: 'Cy' }] }], ['Away', { rows: [{ n: 'Dee' }], columns: [{ key: 'n', label: 'Player' }] }]] });
  assert.deepStrictEqual(tabsOf(t), ['Home', 'Away']);
  assert.strictEqual(t.tables.length, 2);
  assert.strictEqual(t.table, t.tables[0]);
  assert.strictEqual(panes(t)[1].querySelector('th').textContent.replace(/\W+$/, ''), 'Player', 'a tab\'s own columns');
  assert.match(panes(t)[0].textContent, /Showing 1–2 of 3/, 'pages under its table, in its tab');
  assert.ok(t.search, 'one search box in the header, for all its tables');
  assert.strictEqual(t.getAttribute('data-ui'), 'Card Table');

  const inputs = Cards.inputs({ title: 'Settings', tabs: [['General', { rows: [['Sounds', UI.onOff('s1', true, () => {}), 'Plays a sound.']] }],
    ['Alerts', { rows: [['Email', UI.onOff('s2', false, () => {})]] }]] });
  assert.deepStrictEqual(tabsOf(inputs), ['General', 'Alerts']);
  assert.match(panes(inputs)[1].textContent, /Email/);
  assert.strictEqual(inputs.getAttribute('data-ui'), 'Card Inputs');

  const grid = Cards.grid({ title: 'Overview', tabs: [['Today', { tiles: [{ title: 'Records', note: '12' }] }], ['Week', { tiles: [{ title: 'A' }, { title: 'B' }] }]] });
  assert.deepStrictEqual(panes(grid).map(p => p.querySelectorAll('.ui-tile-box').length), [1, 2]);
  assert.strictEqual(grid.getAttribute('data-ui'), 'Card Grid');

  const chart = Cards.chart({ title: 'Records', tabs: [['Bars', { type: 'bar', labels: ['a'], values: [1] }], ['Pie', { type: 'pie', labels: ['a', 'b'], values: [1, 2] }]] });
  assert.deepStrictEqual(tabsOf(chart), ['Bars', 'Pie']);
  assert.strictEqual(chart.getAttribute('data-ui'), 'Card Chart');

  // without tabs: one body, as before; a Card's options on all of them
  const plain = Cards.grid({ title: 'One', note: 'today', updated: 'Updated now', tiles: [{ title: 'X' }] });
  assert.strictEqual(panes(plain).length, 0);
  assert.match(plain.querySelector('.card-footer').textContent, /Updated now/);
  assert.match(plain.querySelector('.card-header').textContent, /today/);
});

test('a Card\'s tabs can load: once loaded, a tab looks as any Card tab does (sub-headings and parts); it\'s a Card; nothing of the app\'s own', async () => {
  const w = load(['ui.js', 'cards.js', 'inspect.js']);
  const { Cards, Inspect, document } = w;
  const card = Cards.basic({ title: 'Records', tabs: [
    ['Plain', [['Sub-heading', 'There to start with.']]],
    { label: 'Once', load: () => Promise.resolve([['Sub-heading', 'Loaded once.'], ['Another Part', 'More.']]) },
    { label: 'Broken', load: () => Promise.reject(new Error('x')) }] });
  document.body.append(card);
  assert.strictEqual(card.getAttribute('data-ui'), 'Card');
  const panes = card.querySelectorAll('.tab-pane');
  assert.match(panes[1].textContent, /Opens when its tab is clicked/);
  card.querySelectorAll('.nav-link')[1].click();
  await new Promise(r => setTimeout(r, 0));
  assert.deepStrictEqual(panes[1].querySelectorAll('.ui-heading, h6, .fw-semibold').map(h => h.textContent).filter(t => /Sub-heading|Another Part/.test(t)),
    ['Sub-heading', 'Another Part'], 'its parts, as a Card\'s');
  card.querySelectorAll('.nav-link')[2].click();
  await new Promise(r => setTimeout(r, 0));
  assert.ok(panes[2].querySelector('.ui-empty'), 'couldn\'t load: the template\'s Empty');
  // loaded once: clicking its tab again leaves it; with again: true, it loads again (the bar too)
  let loads = 0;
  const twice = Cards.basic({ title: 'T', tabs: [{ label: 'Again', again: true, load: () => Promise.resolve('Loaded ' + (++loads)) },
    { label: 'Once', load: () => Promise.resolve('x') }] });
  const btn = twice.querySelectorAll('.nav-link')[0];
  btn.click(); await new Promise(r => setTimeout(r, 0));
  btn.click(); await new Promise(r => setTimeout(r, 0));
  assert.strictEqual(loads, 2, 'again: each click loads it again');
  assert.match(twice.querySelectorAll('.tab-pane')[0].textContent, /Loaded 2/);
  panes.forEach(p => p.classList.add('show', 'active'));
  assert.strictEqual(Inspect.scan().own.length, 0, 'nothing of the app\'s own in it');
});

test('a tab that couldn\'t load says so in place and loads again when its tab is clicked (the shared rule: ui-kit spec)', async () => {
  const w = load(['ui.js', 'cards.js', 'inspect.js']);
  let tries = 0;
  const card = w.Cards.basic({ title: 'Flaky', tabs: [['Plain', 'Start.'],
    { label: 'Flaky', load: () => (++tries === 1 ? Promise.reject(new Error('down')) : Promise.resolve([['Sub-heading', 'Loaded at last.']])) }] });
  w.document.body.append(card);
  const tab = card.querySelectorAll('.nav-link')[1], pane = card.querySelectorAll('.tab-pane')[1];
  tab.click(); await new Promise(r => setTimeout(r, 0));
  assert.ok(pane.querySelector('.ui-empty'), 'the failure is shown where the content goes, as the template\'s Empty');
  tab.click(); await new Promise(r => setTimeout(r, 0));
  assert.strictEqual(tries, 2, 'clicking the tab tries again');
  assert.match(pane.textContent, /Loaded at last/);
  assert.ok(!pane.querySelector('.ui-empty'), 'the failure message is gone once it loads');
});

test('Card Grid as a carousel: one tile at a time, ‹ › and "1 / 3", the next on its own every few seconds, held while the mouse is over it', () => {
  const w = load(['ui.js', 'cards.js']);
  const card = w.Cards.grid({ title: 'Overview', view: 'carousel', every: 1000, tiles: [{ title: 'A' }, { title: 'B', kind: 'info' }, { title: 'C' }] });
  assert.strictEqual(card.getAttribute('data-ui'), 'Card Grid');
  const shown = () => card.querySelectorAll('.ui-carousel-slide').filter(s => !s.classList.contains('d-none')).map(s => s.textContent);
  const count = () => card.querySelector('.ui-carousel-count').textContent;
  const btn = t => card.querySelectorAll('button').find(b => b.title === t);
  assert.deepStrictEqual(shown(), ['A']);
  assert.strictEqual(count(), '1 / 3');
  btn('Next').click();
  assert.deepStrictEqual(shown(), ['B']);
  btn('Previous').click();
  btn('Previous').click();
  assert.deepStrictEqual(shown(), ['C'], 'round from the first to the last');
  // how long until the next: the card's bar under its header (as a stream's next refresh), not one of its own
  const fill = () => card.querySelector('.ui-card-bar-next .ui-card-bar-fill').style.width;
  assert.ok(card.querySelector('.ui-carousel-timer').classList.contains('d-none'), 'no bar of its own');
  for (let i = 0; i < 25; i++) w.tick();
  assert.strictEqual(fill(), '50%', 'the bar: half way to the next');
  for (let i = 0; i < 25; i++) w.tick();
  assert.deepStrictEqual(shown(), ['A'], 'the next on its own');
  assert.strictEqual(fill(), '0%', 'the bar starts again');
  card.querySelector('.ui-carousel').dispatchEvent(new w.Event('mouseenter'));
  for (let i = 0; i < 60; i++) w.tick();
  assert.deepStrictEqual(shown(), ['A'], 'held while the mouse is over it');
  assert.strictEqual(fill(), '0%', 'the bar holds too');
  // the grid, as before, when it isn't one
  assert.ok(w.Cards.grid({ title: 'G', tiles: [{ title: 'A' }] }).querySelector('.ui-grid'));
});

test('a Card tab can refresh: fetched when opened, then again every few seconds, replacing its content (not added to); the bar counts down', async () => {
  const w = load(['ui.js', 'cards.js']);
  let n = 0;
  const card = w.Cards.basic({ title: 'R', tabs: [{ label: 'Refresh', refresh: { every: 5000, load: () => Promise.resolve([['Count', 'Fetched ' + (++n)]]) } }] });
  const pane = card.querySelector('.tab-pane');
  assert.match(pane.textContent, /Refreshes while its tab is open/);
  card.querySelector('.nav-link').click();
  await new Promise(r => setTimeout(r, 0));
  assert.match(pane.textContent, /Fetched 1/);
  assert.ok(!card.querySelector('.ui-card-bar-next').classList.contains('d-none'), 'the countdown to the next');
  w.tick();
  await new Promise(r => setTimeout(r, 0));
  assert.match(pane.textContent, /Fetched 2/);
  assert.doesNotMatch(pane.textContent, /Fetched 1/, 'replaced, not added to');
});

test('a loading or refreshing tab keeps the card\'s picture: only the content beside it is replaced', async () => {
  const w = load(['ui.js', 'cards.js']);
  const card = w.Cards.basic({ title: 'P', image: ['pic.png', 'A view'], tabs: [
    { label: 'Loading', load: () => Promise.resolve([['Sub-heading', 'Loaded.']]) },
    { label: 'Refresh', refresh: { every: 5000, load: () => Promise.resolve('Refreshed.') } }] });
  const [load1, refresh] = card.querySelectorAll('.nav-link');
  const panes = card.querySelectorAll('.tab-pane');
  load1.click(); refresh.click();
  await new Promise(r => setTimeout(r, 0));
  assert.match(panes[0].textContent, /Loaded\./);
  assert.match(panes[1].textContent, /Refreshed\./);
  assert.deepStrictEqual(panes.map(p => !!p.querySelector('img.ui-card-img')), [true, true], 'the picture stays');
});

test('every card type\'s tabs can load and refresh, as Card\'s: what they load is that card\'s own content (a Card Table: rows); a stream is Card\'s only', async () => {
  const w = load(['ui.js', 'cards.js']);
  const { Cards } = w;
  let n = 0;
  const t = Cards.table({ title: 'Records', columns: [{ key: 'name', label: 'Name' }], tabs: [
    ['Saved', { rows: [{ name: 'Ann' }] }],
    { label: 'Today', load: () => Promise.resolve({ rows: [{ name: 'Bob' }, { name: 'Cy' }] }) },
    { label: 'Live', refresh: { every: 5000, load: () => Promise.resolve({ rows: [{ name: 'Call ' + (++n) }] }) } }] });
  assert.strictEqual(t.getAttribute('data-ui'), 'Card Table');
  const panes = t.querySelectorAll('.tab-pane'), tabs = t.querySelectorAll('.nav-link');
  assert.strictEqual(panes[0].querySelectorAll('tbody tr').length, 1, 'a plain tab: there to start with');
  tabs[1].click(); tabs[2].click();
  await new Promise(r => setTimeout(r, 0));
  assert.deepStrictEqual(panes[1].querySelectorAll('tbody tr').map(r => r.textContent), ['Bob', 'Cy'], 'loaded: a table, as the card\'s');
  assert.match(panes[2].textContent, /Call 1/);
  w.tick();
  await new Promise(r => setTimeout(r, 0));
  assert.match(panes[2].textContent, /Call 2/, 'refreshed');
  assert.ok(t.querySelector('.card-header input'), 'its search box');
  assert.ok(t.tables.length >= 3 && t.table === t.tables[0], 'its tables, as they\'re made');

  const g = Cards.grid({ title: 'G', tabs: [{ label: 'Today', load: () => Promise.resolve({ tiles: [{ title: 'A' }, { title: 'B' }] }) }] });
  g.querySelector('.nav-link').click();
  await new Promise(r => setTimeout(r, 0));
  assert.strictEqual(g.querySelectorAll('.ui-tile-box').length, 2, 'a Card Grid loads tiles');

  assert.throws(() => Cards.table({ title: 'S', columns: [], tabs: [{ label: 'Stream', live: { every: 1000, next: () => ({}) } }] }), /stream tab is a Card's/);
});

test('a loading tab keeps what\'s there while it loads (the bar shows it, no spinner); it can bring a new picture too ({parts, image})', async () => {
  const w = load(['ui.js', 'cards.js']);
  let n = 0;
  const card = w.Cards.basic({ title: 'P', image: ['day.png', 'Day'], tabs: [
    { label: 'Loading', again: true, load: () => Promise.resolve({ image: [++n % 2 ? 'night.png' : 'day.png', 'x'], parts: [['Load', 'Number ' + n]] }) }] });
  const tab = card.querySelector('.nav-link'), pane = card.querySelector('.tab-pane'), img = () => pane.querySelector('img.ui-card-img').src;
  tab.click();
  assert.ok(!pane.querySelector('.ui-loading, .spinner-border'), 'no spinner: what was there stays');
  assert.ok(!card.querySelector('.ui-card-bar').classList.contains('d-none'), 'the bar shows it\'s loading');
  await new Promise(r => setTimeout(r, 0));
  assert.match(pane.textContent, /Number 1/);
  assert.strictEqual(img(), 'night.png', 'a new picture');
  tab.click();
  await new Promise(r => setTimeout(r, 0));
  assert.match(pane.textContent, /Number 2/);
  assert.strictEqual(img(), 'day.png', 'and back');
});

test('a first tab that loads loads straight away (it\'s the one shown), in any card type', async () => {
  const { Cards } = kit();
  let calls = 0;
  const c = Cards.table({ title: 'T', search: false, tabs: [{ label: 'One', load: () => { calls++; return Promise.resolve({ columns: [{ key: 'a', label: 'A' }], rows: [{ a: 1 }] }); } },
    { label: 'Two', load: () => { calls += 10; return Promise.resolve({ rows: [] }); } }] });
  await new Promise(r => setTimeout(r, 0));
  assert.strictEqual(calls, 1, 'the first only; the second waits for its click');
  assert.ok(c.querySelector('.tab-pane table'), 'its table is in');
});

test('remember: a key: the tab picked last opens again next time (any card type)', () => {
  const w = kit();
  const make = () => w.Cards.table({ title: 'T', search: false, remember: 'tTab', tabs: [['One', { columns: [{ key: 'a', label: 'A' }], rows: [] }], ['Two', { columns: [{ key: 'a', label: 'A' }], rows: [] }]] });
  const first = make();
  first.querySelectorAll('.nav-link')[1].click();
  assert.strictEqual(w.store.tTab, 'Two');
  const again = make();
  assert.deepStrictEqual(again.querySelectorAll('.nav-link').map(b => b.classList.contains('active')), [false, true]);
  assert.deepStrictEqual(again.querySelectorAll('.tab-pane').map(p => p.classList.contains('active')), [false, true]);
});
