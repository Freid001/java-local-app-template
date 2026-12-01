// Template Overlay (core/js/inspect.js): every piece made from the template names itself (data-ui), and the overlay
// outlines them, and the parts an app made by hand in red. On in Settings → General, on every page.
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./load-scripts');

const kit = (opts) => load(['ui.js', 'cards.js', 'inspect.js'], opts);

test('every piece of the kit names its template, with the options it was made with', () => {
  const { UI, Cards, Footers, document } = kit();
  const card = UI.card({ title: 'Records', body: 'x', source: ['Example API', 'https://example.com'] });
  assert.strictEqual(card.getAttribute('data-ui'), 'Card');
  assert.strictEqual(card.getAttribute('data-ui-opts'), 'title, body, source');
  assert.strictEqual(card.querySelector('.card-footer').getAttribute('data-ui'), 'Footer: Updated & Source',
    'its updated / source footer: the footer template, built in (a template in a template: named too)');
  const t = Cards.table({ title: 'Records', columns: [{ key: 'n', label: 'Name' }], rows: [{ n: 'A' }] });
  assert.strictEqual(t.getAttribute('data-ui'), 'Card Table', 'the card template, not just "Card"');
  assert.strictEqual(t.querySelector('.ui-table').getAttribute('data-ui'), 'Table');
  assert.strictEqual(Footers.usage([{ api: 'Example API', used: 1, limit: 10 }]).getAttribute('data-ui'), 'Footer: Usage');
  assert.strictEqual(UI.compare({ left: 'A', right: 'B', rows: [] }).getAttribute('data-ui'), 'Compare');
  assert.strictEqual(UI.multiToggle('x', [['a', 'A']], [], () => {}).getAttribute('data-ui'), 'Sticky Toggle');
  assert.strictEqual(UI.modal({ title: 'Hi', body: 'x' }).el.getAttribute('data-ui'), 'Pop-up: Basic');
  UI.confirm({ title: 'Delete', danger: true, ok: 'Delete' });
  assert.strictEqual(document.querySelectorAll('.modal').pop().getAttribute('data-ui'), 'Pop-up: Danger Confirmation');
  assert.strictEqual(UI.profile({ title: 'A Player' }).el.getAttribute('data-ui'), 'Pop-up: Profile');
  assert.strictEqual(UI.details({ title: 'A Record', facts: [['Placed', 'Today']] }).el.getAttribute('data-ui'), 'Pop-up: Details');
  assert.strictEqual(UI.mark(document.createElement('div'), 'My Piece').getAttribute('data-ui'), 'My Piece', 'an app can name its own');
});

test('the scan: only the templates (cards, footers, pop-ups, notifications), named as on the Templates page; the app\'s own cards and pop-ups; nothing hidden', () => {
  const { UI, Cards, Footers, Inspect, document } = kit();
  const table = () => UI.table({ columns: [{ key: 'a', label: 'A' }], rows: [{ a: 1 }] });
  const tabs = Cards.tabs({ title: 'Views', tabs: [['One', table()]] });
  const plainWithTable = UI.card({ title: 'Records', body: table(), footer: Footers.updated('Just now') });
  const handCard = document.createElement('div');
  handCard.className = 'card';
  const handTable = document.createElement('table');   // plain Bootstrap: not flagged
  const hidden = UI.card({ title: 'Hidden' });
  const box = document.createElement('div');
  box.className = 'd-none';
  box.appendChild(hidden);
  const select = UI.select([['a', 'A']], 'a', () => {});
  const toggle = UI.multiToggle('f', [['x', 'X']], [], () => {});
  document.body.append(tabs, plainWithTable, handCard, handTable, box, UI.inline([select, toggle]));
  const s = Inspect.scan();
  assert.deepStrictEqual(s.component, [select, toggle], 'components on their own (in a row: each named), not the ones in templates');
  assert.deepStrictEqual([...s.own], [handCard], 'the hand-made card (not a table, not the hidden one)');
  assert.deepStrictEqual(s.template.map(n => n.getAttribute('data-ui')), ['Card', 'Card', 'Footer: Updated & Source'],
    'a card with tabs is a Card too; no Table, Select...: those are Components');
});

test('On: the overlay outlines and names each part and counts them; its button\'s menu shows or hides each kind; Off: it\'s gone; remembered', async () => {
  const w = kit();
  const { UI, Inspect, document } = w;
  const hand = document.createElement('div');
  hand.className = 'card';
  document.body.append(UI.card({ title: 'Records', body: UI.table({ columns: [{ key: 'a', label: 'A' }], rows: [{ a: 1 }] }) }), hand);
  assert.strictEqual(Inspect.isOn(), false, 'off to start with');
  Inspect.set(true);
  assert.strictEqual(w.store['ui.inspect'], 'on');
  const labels = () => document.querySelectorAll('.ui-inspect-label').map(l => l.textContent);
  assert.deepStrictEqual(labels(), ['Card Table', 'In App'], 'a card of a table: named as the Templates page has it');
  assert.ok(document.querySelector('.ui-inspect-own'), 'the app\'s own in red');
  const pill = document.querySelector('.ui-inspect-pill');
  assert.strictEqual(pill.textContent, '1 template · 0 components · 1 in app', '(the table: in the card, so the card\'s)');
  // the button opens a menu: show or hide each kind (Template, Component, In App), remembered
  const menu = document.querySelector('.ui-inspect-menu');
  assert.ok(menu.classList.contains('d-none'), 'closed to start with');
  pill.click();
  assert.ok(!menu.classList.contains('d-none'), 'opened');
  assert.ok(!document.querySelector('.modal'), 'not a pop-up');
  const layer = name => menu.querySelectorAll('button').find(b => b.getAttribute('data-layer') === name);
  assert.deepStrictEqual(menu.querySelectorAll('button').map(b => b.textContent), ['Hide Template (1)', 'Hide Component (0)', 'Hide In App (1)']);
  layer('own').click();
  assert.deepStrictEqual(labels(), ['Card Table'], 'In App hidden');
  assert.deepStrictEqual(JSON.parse(w.store['ui.inspect.hidden']), ['own']);
  assert.strictEqual(layer('own').textContent, 'Show In App (1)');
  layer('template').click();
  assert.deepStrictEqual(labels(), [], 'both hidden');
  assert.ok(pill.isConnected, 'the button stays');
  layer('own').click(); layer('template').click();
  assert.deepStrictEqual(labels(), ['Card Table', 'In App'], 'shown again');
  Inspect.set(false);
  assert.strictEqual(w.store['ui.inspect'], 'off');
  assert.ok(!document.querySelector('.ui-inspect') && !document.querySelector('.ui-inspect-pill'));
  // on in this browser: on every page, once it's built
  const again = kit({ storage: { 'ui.inspect': 'on' } });
  await new Promise(r => setTimeout(r, 5));
  assert.ok(again.document.querySelector('.ui-inspect-pill'));
});

test('the page\'s outlines sit under the top bar and pop-ups; a pop-up\'s own go on top', () => {
  const { UI, Inspect, document } = kit();
  document.body.append(UI.card({ title: 'Records', body: 'x' }));
  UI.modal({ title: 'A Pop-up', body: 'y' });
  Inspect.set(true);
  const [page, top] = document.querySelectorAll('.ui-inspect');
  assert.ok(top.classList.contains('ui-inspect-top'));
  assert.deepStrictEqual(page.querySelectorAll('.ui-inspect-label').map(l => l.textContent), ['Card'], 'under the pop-up');
  assert.deepStrictEqual(top.querySelectorAll('.ui-inspect-label').map(l => l.textContent), ['Pop-up: Basic'], 'over everything');
  Inspect.set(false);
});

test('In App on the page: anything in its main column with no template or component in it (e.g. a match header)', () => {
  const { UI, Inspect, document } = kit();
  const main = document.createElement('div');
  main.className = 'container';
  const header = document.createElement('div');   // the app's own header: teams, kick-off
  header.id = 'header';
  header.textContent = 'Home v Away · Tuesday 20:00';
  const row = document.createElement('div');      // a row of cards: gone into, not flagged
  const col = document.createElement('div');
  col.append(UI.card({ title: 'Records', body: 'x' }));
  const note = document.createElement('p');
  note.textContent = 'A note beside the cards';
  row.append(col, note);
  const empty = document.createElement('div');    // nothing in it: not flagged
  main.append(UI.page('Records'), header, row, empty);
  document.body.append(main);
  assert.deepStrictEqual([...Inspect.scan().own], [header, note]);
  assert.deepStrictEqual(Inspect.scan().component.map(n => n.getAttribute('data-ui')), ['Page Title']);
});

test('a template\'s or component\'s label is a link to its example (a new tab); an In App one\'s isn\'t', () => {
  const { UI, Inspect, document } = kit();
  const main = document.createElement('div');
  main.className = 'container';
  const own = document.createElement('div');
  own.textContent = 'The app\'s own header';
  main.append(UI.page('Records'), own, UI.card({ title: 'Records', tabs: [['a', 'One', 'x']] }));
  document.body.append(main);
  Inspect.set(true);
  const labels = document.querySelectorAll('.ui-inspect-label');
  const by = t => labels.find(l => l.textContent === t);
  assert.strictEqual(by('Card').href, '/ui/templates#ex-card', 'with tabs: a Card');
  assert.strictEqual(by('Card').target, '_blank');
  assert.strictEqual(by('Page Title').tagName, 'A');
  assert.strictEqual(by('In App').tagName, 'SPAN', 'nothing to open');
  Inspect.set(false);
});

test('already on the Templates page: a label goes to its example on this page (no new tab); the same one again: shown again', () => {
  const w = kit();
  const { UI, Inspect, document } = w;
  w.location.pathname = '/ui/templates';
  w.location.hash = '#ex-card';
  let shown = 0;
  w.addEventListener('hashchange', () => shown++);
  document.body.append(UI.card({ title: 'Records', body: 'x' }));
  Inspect.set(true);
  const card = document.querySelectorAll('.ui-inspect-label').find(l => l.textContent === 'Card');
  assert.strictEqual(card.href, '/ui/templates#ex-card');
  assert.ok(!card.target, 'not a new tab');
  card.click();
  assert.strictEqual(shown, 1, 'the page brings it into view again');
  Inspect.set(false);
});

test('In App inside a template: a hand-made table or plain note in a card\'s body or tab is caught; the template\'s own text isn\'t', () => {
  const { UI, Cards, Inspect, document } = kit();
  const handTable = document.createElement('table');   // e.g. a hand-made H2H list, in a template's tab
  handTable.textContent = 'past meetings';
  const note = document.createElement('div');
  note.textContent = 'No odds to check yet.';
  const card = Cards.tabs({ title: 'Profile', tabs: [['H2H', [handTable, note, UI.table({ columns: [{ key: 'a', label: 'A' }], rows: [{ a: 1 }] })]]] });
  const basic = Cards.basic({ title: 'Notes', parts: [['Today', 'Two things.']] });   // the template's own text
  document.body.append(card, basic);
  assert.deepStrictEqual([...Inspect.scan().own], [handTable, note]);
});

test('a Card Table can have a tab with nothing yet (Empty) and a button under its tables; a card with no table isn\'t one', () => {
  const { UI, Inspect, document } = kit();
  const t = () => UI.table({ columns: [{ key: 'a', label: 'A' }], rows: [{ a: 1 }] });
  const bets = UI.card({ title: 'Bets', tabs: [['p1', 'Recommended', UI.empty('No Bet')], ['p2', 'Markets', [t(), UI.button('Show all')]]] });
  const words = UI.card({ title: 'Notes', tabs: [['p3', 'One', UI.empty('Nothing yet')]] });
  document.body.append(bets, words);
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.add('show', 'active'));
  Inspect.set(true);
  const labels = document.querySelectorAll('.ui-inspect-label').map(l => l.textContent);
  assert.ok(labels.includes('Card Table'), 'Bets: ' + labels.join(', '));
  assert.ok(labels.includes('Card'), 'Notes: a Card');
  Inspect.set(false);
});

test('on the Templates page every component inside each template is shown too, at any depth (how it\'s built); elsewhere only the template', () => {
  for (const [path, inside] of [['/ui/templates', true], ['/settings', false]]) {
    const w = kit();
    const { UI, Inspect, document } = w;
    w.location.pathname = path;
    document.body.append(UI.card({ title: 'Records', body: [UI.toggle('t', [['a', 'A'], ['b', 'B']], 'a', () => {}), UI.table({ columns: [{ key: 'a', label: 'A' }], rows: [{ a: 1 }] }),
      UI.grid([UI.stat('Done', '3')])] }));   // (a Stat in a Grid: a component in a component)
    Inspect.set(true);
    const labels = document.querySelectorAll('.ui-inspect-label').map(l => l.textContent);
    assert.strictEqual(labels.includes('Toggle'), inside, path + ': ' + labels.join(', '));
    assert.strictEqual(labels.includes('Table'), inside, path);
    assert.strictEqual(labels.includes('Stat'), inside, path + ': a component in another component too');
    assert.ok(labels.some(l => /^Card/.test(l)), 'the template either way');
    Inspect.set(false);
  }
});

test('Profile and Details pop-ups: their own parts (subtitle, facts, tabs, a note) aren\'t In App', () => {
  const { UI, Inspect } = kit();
  UI.profile({ title: 'Example Project', subtitle: 'Created March 2026', badges: [['On Track', 'success']],
    facts: [['Owner', 'You']], stats: [['Done', '60%', 'of items', 'success']],
    tabs: [['This Month', [{ title: 'Tasks', rows: [['Done', 12]] }]], ['Overall', [{ title: 'Tasks', rows: [['Done', 30]] }]]] });
  UI.details({ title: 'Order #1042', facts: [['Placed', '28 Nov 2026']], note: 'Delivery expected on Wednesday.' });
  const own = [...Inspect.scan().own].map(n => n.className + ': ' + n.textContent);   // (as text: a DOM node's diff is huge)
  assert.deepStrictEqual(own, [], 'nothing of the app\'s own in them');
});
