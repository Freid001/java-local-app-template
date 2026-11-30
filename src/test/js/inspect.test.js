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
  const t = Cards.table({ title: 'Records', columns: [{ key: 'n', label: 'Name' }], rows: [{ n: 'A' }] });
  assert.strictEqual(t.getAttribute('data-ui'), 'Card With Table', 'the card template, not just "Card"');
  assert.strictEqual(t.querySelector('.ui-table').getAttribute('data-ui'), 'Table');
  assert.strictEqual(Footers.usage([{ api: 'Example API', used: 1, limit: 10 }]).getAttribute('data-ui'), 'Footer: Usage');
  assert.strictEqual(UI.compare({ left: 'A', right: 'B', rows: [] }).getAttribute('data-ui'), 'Compare');
  assert.strictEqual(UI.multiToggle('x', [['a', 'A']], [], () => {}).getAttribute('data-ui'), 'Sticky Toggle');
  assert.strictEqual(UI.modal({ title: 'Hi', body: 'x' }).el.getAttribute('data-ui'), 'Pop-up');
  UI.confirm({ title: 'Delete', danger: true, ok: 'Delete' });
  assert.strictEqual(document.querySelectorAll('.modal').pop().getAttribute('data-ui'), 'Pop-up: Danger Confirmation');
  assert.strictEqual(UI.details({ title: 'A Record' }).el.getAttribute('data-ui'), 'Pop-up: Detailed');
  assert.strictEqual(UI.mark(document.createElement('div'), 'My Piece').getAttribute('data-ui'), 'My Piece', 'an app can name its own');
});

test('the scan: template parts, and the app\'s own (a hand-made table in a card, a hand-made card); hidden ones left out', () => {
  const { UI, Cards, Inspect, document } = kit();
  const tabs = Cards.tabs({ title: 'Views', tabs: [['One', UI.table({ columns: [{ key: 'a', label: 'A' }], rows: [{ a: 1 }] })]] });
  const own = document.createElement('table');   // the app's own table, in the template's card
  tabs.querySelector('.tab-pane').appendChild(own);
  const handCard = document.createElement('div');
  handCard.className = 'card';
  const hidden = document.createElement('table');
  const box = document.createElement('div');
  box.className = 'd-none';
  box.appendChild(hidden);
  document.body.append(tabs, handCard, box);
  const s = Inspect.scan();
  assert.deepStrictEqual(s.own, [own, handCard], 'the hand-made ones (not the hidden one)');
  assert.deepStrictEqual(s.template.map(n => n.getAttribute('data-ui')), ['Card With Tabs', 'Table']);
  assert.ok(!s.own.some(n => n.closest('.card-header')), 'the card\'s own tabs are the template\'s');
});

test('On: the overlay outlines and names each part, counts them, and lists them; Off: it\'s gone; remembered', async () => {
  const w = kit();
  const { UI, Inspect, document } = w;
  document.body.append(UI.card({ title: 'Records', body: UI.table({ columns: [{ key: 'a', label: 'A' }], rows: [{ a: 1 }] }) }),
    document.createElement('table'));
  assert.strictEqual(Inspect.isOn(), false, 'off to start with');
  Inspect.set(true);
  assert.strictEqual(w.store['ui.inspect'], 'on');
  const labels = document.querySelectorAll('.ui-inspect-label').map(l => l.textContent);
  assert.deepStrictEqual(labels, ['Card', 'Table', 'App\'s Own']);
  assert.ok(document.querySelector('.ui-inspect-own'), 'the app\'s own in red');
  const pill = document.querySelector('.ui-inspect-pill');
  assert.strictEqual(pill.textContent, '2 templates · 1 app\'s own');
  pill.click();
  const list = document.querySelectorAll('.modal').pop();
  assert.strictEqual(list.querySelector('.modal-title').textContent, 'Templates on This Page');
  assert.match(list.textContent, /Card1title, body.*Table1columns, rows/);
  assert.match(list.textContent, /Made by the app.*Table1/);
  Inspect.set(false);
  assert.strictEqual(w.store['ui.inspect'], 'off');
  assert.ok(!document.querySelector('.ui-inspect') && !document.querySelector('.ui-inspect-pill'));
  // on in this browser: on every page, once it's built
  const again = kit({ storage: { 'ui.inspect': 'on' } });
  await new Promise(r => setTimeout(r, 5));
  assert.ok(again.document.querySelector('.ui-inspect-pill'));
});
