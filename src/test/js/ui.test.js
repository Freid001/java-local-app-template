// The UI kit (static/core/js/ui.js): the building blocks the pages share, tested by what they make.
const test = require('node:test');
const assert = require('node:assert');
const { load, plain } = require('./load-scripts');

function kit() { return load(['ui.js']).UI; }

test('UI.plural: "1 call", "3 calls", "0 credits"', () => {
  const UI = kit();
  assert.strictEqual(UI.plural(1, 'call'), '1 call');
  assert.strictEqual(UI.plural(3, 'call'), '3 calls');
  assert.strictEqual(UI.plural(0, 'credit'), '0 credits');
});

test('UI.block: a coloured block with a bold title, bullets ([text, true] bold) and the button inside', () => {
  const w = load(['ui.js']);
  const btn = w.document.createElement('button');
  const b = w.UI.block('danger', 'Delete your local storage', ['Deletes everything', ['This can\'t be undone!', true]], btn);
  assert.match(b.className, /alert alert-danger/);
  assert.strictEqual(b.children[0].textContent, 'Delete your local storage');
  assert.match(b.children[0].className, /fw-semibold/);
  const lis = b.querySelectorAll('li');
  assert.strictEqual(lis.length, 2);
  assert.ok(!/fw-semibold/.test(lis[0].className || ''));
  assert.match(lis[1].className, /fw-semibold/);
  assert.strictEqual(b.children[b.children.length - 1], btn);
  assert.ok(btn.classList.contains('mt-2'));
});

test('UI.block: a plain text note, no title, no button', () => {
  const b = kit().block('info', null, 'Just a note');
  assert.match(b.className, /alert-info/);
  assert.strictEqual(b.children.length, 1);
  assert.strictEqual(b.textContent, 'Just a note');
});

test('UI.box: a bordered box, its name then muted bullets, a link as the last one', () => {
  const w = load(['ui.js']);
  const a = w.document.createElement('a'); a.textContent = 'More';
  const d = w.UI.box('Plans', ['Free', 'Paid'], a);
  assert.match(d.className, /border rounded/);
  assert.strictEqual(d.children[0].textContent, 'Plans');
  const lis = d.querySelectorAll('li');
  assert.strictEqual(lis.length, 3);
  assert.strictEqual(lis[2].children[0], a);
});

test('UI.toggle: theme-coloured buttons, the current one picked, onPick(value) on change', () => {
  const w = load(['ui.js']);
  const picked = [];
  const g = w.UI.toggle('live', [['off', 'Off'], ['on', 'On']], 'on', v => picked.push(v));
  const inputs = g.querySelectorAll('input');
  assert.strictEqual(inputs.length, 2);
  assert.strictEqual(inputs[0].checked, false);
  assert.strictEqual(inputs[1].checked, true);
  assert.match(g.querySelectorAll('label')[0].className, /btn-outline-theme/);
  inputs[0].dispatchEvent(new w.Event('change'));
  assert.deepStrictEqual(picked, ['off']);
});

test('UI.choice: a bordered radio choice; with existing data, a green badge', () => {
  const UI = kit();
  const c = UI.choice('storagePlace', 'docs', 'Documents', 'C:\\Users\\me\\Documents', true, 'Existing data found: it will be used');
  const r = c.querySelector('input');
  assert.strictEqual(r.value, 'docs');
  assert.strictEqual(r.checked, true);
  const badge = c.querySelector('.badge');
  assert.ok(badge);
  assert.match(badge.className, /text-bg-success/);
  assert.strictEqual(badge.textContent, 'Existing data found: it will be used');
  assert.strictEqual(UI.choice('p', 'x', 'X', 'n', false, null).querySelector('.badge'), null);
});

test('Folder picker: lists folders and .db files; clicking a .db resolves to its full path at once', async () => {
  const { settle } = require('./load-scripts');
  const w = load(['app.js', 'ui.js', 'folder-picker.js'], { routes: {
    '/api/settings/storage/folders*': { dir: 'C:\\Users\\me\\Documents', home: 'C:\\Users\\me', roots: ['C:\\'], parent: 'C:\\Users\\me',
      folders: ['Bets'], files: ['old.db'] } } });
  const picked = w.FolderPicker.pick('C:\\Users\\me\\Documents');
  await settle();
  const items = w.document.getElementById('folderPickerList').querySelectorAll('tbody tr');
  assert.deepStrictEqual(items.map(b => b.textContent), ['📁 ..', '📁 Bets', '🗄 old.db (use this file)']);
  items[2].click();
  assert.strictEqual(await picked, 'C:\\Users\\me\\Documents\\old.db');
});

// ---------------------------------------------------------------- the rest of the kit

test('UI.page and UI.card: a title with buttons; a card with its header, tabs (each showing its part), footer', () => {
  const w = load(['ui.js']);
  const p = w.UI.page('Football', [w.UI.button('Refresh')]);
  assert.strictEqual(p.querySelector('h1').textContent, 'Football');
  assert.strictEqual(p.querySelectorAll('button').length, 1);
  const c = w.UI.card({ title: 'Storage', tabs: [['a', 'Local', 'here'], ['b', 'Cloud', 'later']], footer: 'foot' });
  assert.match(c.className, /card/);
  assert.match(c.querySelector('.card-header').textContent, /Storage/);
  const tabs = c.querySelectorAll('.nav-link');
  assert.deepStrictEqual(tabs.map(t => t.getAttribute('data-bs-target')), ['#a', '#b']);
  assert.match(tabs[0].className, /active/);
  assert.strictEqual(c.querySelector('#b').textContent, 'later');
  assert.strictEqual(c.querySelector('.card-footer').textContent, 'foot');
  assert.strictEqual(w.UI.card({ title: 'Plain', body: 'Hello' }).querySelector('.card-body').textContent, 'Hello');
  const withFoot = w.UI.card({ title: 'Odds', body: 'x', updated: 'Updated 2 minutes ago', source: ['Example API', 'https://example.com'] });
  const foot = withFoot.querySelector('.card-footer');
  assert.match(foot.className, /text-muted d-flex justify-content-between/);
  assert.strictEqual(foot.children[0].textContent, 'Updated 2 minutes ago');
  assert.strictEqual(foot.children[1].textContent, 'Source: Example API');
  assert.strictEqual(foot.querySelector('a').target, '_blank');
});

test('UI.button: its kind, size, icon, title and click; an icon button has a label for screen readers', () => {
  const w = load(['ui.js']);
  let clicked = 0;
  const b = w.UI.button('Save', { kind: 'outline', size: 'sm', icon: 'refresh', title: 'Saves it', onClick: () => clicked++ });
  assert.match(b.className, /btn btn-outline-theme btn-sm/);
  assert.ok(b.querySelector('svg'));
  assert.strictEqual(b.title, 'Saves it');
  b.click();
  assert.strictEqual(clicked, 1);
  assert.match(w.UI.button('Go').className, /btn-theme/);
  assert.match(w.UI.button('Ok', { kind: 'success' }).className, /btn-success-emphasis/);
  assert.match(w.UI.button('Del', { kind: 'danger' }).className, /btn-danger/);
  assert.strictEqual(w.UI.button('x', { disabled: true }).disabled, true);
  const i = w.UI.iconButton('info', 'What this is');
  assert.strictEqual(i.getAttribute('aria-label'), 'What this is');
});

test('UI.link: plain, muted, and external ones open a new tab safely', () => {
  const w = load(['ui.js']);
  const a = w.UI.link('GitHub', 'https://github.com', { external: true });
  assert.strictEqual(a.target, '_blank');
  assert.strictEqual(a.rel, 'noopener noreferrer');
  assert.match(w.UI.link('x', '#').className, /link-secondary/, 'grey');
  assert.match(w.UI.link('x', '#', { inBlock: true }).className, /alert-link/, "a block's colour");
});

test('UI.block: success and warning too; a sentence instead of points', () => {
  const w = load(['ui.js']);
  assert.match(w.UI.block('success', 'Done', ['Saved']).className, /alert-success/);
  assert.match(w.UI.block('warning', null, 'Nearly out').className, /alert-warning/);
});

test('UI.modal: normal size, scrolls, body and buttons; a button closes it unless it says not to; removed once closed', () => {
  const w = load(['ui.js']);
  let pressed = 0;
  const m = w.UI.modal({ title: 'Hello', body: 'Some text', buttons: [{ label: 'Keep open', onClick: () => { pressed++; return false; } }, { label: 'OK' }] });
  assert.ok(w.document.body.contains(m.el));
  assert.match(m.el.querySelector('.modal-dialog').className, /modal-dialog-scrollable/, 'a long body scrolls inside');
  assert.doesNotMatch(m.el.querySelector('.modal-dialog').className, /modal-lg/, 'normal size (wide is only for details)');
  assert.strictEqual(m.el.querySelector('.modal-title').textContent, 'Hello');
  assert.strictEqual(m.body.textContent, 'Some text');
  const modal = w.modals[w.modals.length - 1];
  assert.strictEqual(modal.shown, true);
  const [keep, ok] = m.el.querySelectorAll('.modal-footer button');
  keep.click();
  assert.strictEqual(pressed, 1);
  assert.strictEqual(modal.shown, true, 'kept open');
  ok.click();
  assert.strictEqual(modal.shown, false);
  m.el.dispatchEvent(new w.Event('hidden.bs.modal'));
  assert.ok(!w.document.body.contains(m.el), 'removed');
  assert.strictEqual(w.UI.modal({ title: 'x' }).el.querySelector('.modal-footer button').textContent, 'Close');
});

test('UI.modal from a pop-up: that one steps aside (hidden, kept), and comes back when this one closes', () => {
  const w = load(['ui.js']);
  const market = w.UI.modal({ title: 'All Markets', body: 'x' });
  const player = w.UI.modal({ title: 'A Player', body: 'y' });
  const shown = el => w.modals.find(m => m.el === el).shown;
  assert.strictEqual(shown(market.el), false, 'the first steps aside');
  assert.ok(w.document.body.contains(market.el), 'kept, to come back to');
  assert.strictEqual(shown(player.el), true);
  player.close();
  assert.ok(!w.document.body.contains(player.el), 'the player pop-up is gone');
  assert.strictEqual(shown(market.el), true, 'back to the first');
  market.close();
  assert.ok(!w.document.body.contains(market.el));
  const next = w.UI.modal({ title: 'Later', body: 'z' });
  assert.strictEqual(shown(next.el), true, 'nothing under it now: it just shows');
});

test('UI.badge: the kit\'s kinds, or an app\'s own class; a box of figures\' badge can have a tip', () => {
  const w = load(['ui.js']);
  assert.match(w.UI.badge('Good', 'success').className, /text-bg-success/);
  assert.match(w.UI.badge('Great', 'grade-great').className, /badge rounded-pill grade-great$/);
  assert.match(w.UI.badge('x').className, /text-bg-light border/);
  const f = w.UI.figures('Attacking', [['Goals', 9, ['Great', 'grade-great', 'Top 10% for a forward']]]);
  assert.strictEqual(f.querySelector('.badge').title, 'Top 10% for a forward');
});

test('UI.card: a footer source can name several, each a link, joined with ·', () => {
  const w = load(['ui.js']);
  const c = w.UI.card({ title: 'Records', body: 'x', source: [['Example API', 'https://example.com'], ['Other API', 'https://other.example']] });
  const foot = c.querySelector('.card-footer');
  assert.strictEqual(foot.textContent, 'Source: Example API · Other API');
  assert.deepStrictEqual(foot.querySelectorAll('a').map(a => a.href), ['https://example.com', 'https://other.example']);
});

test('UI.compare: A on the left, B on the right, the label between; the higher (or lower) in bold; a tip; rows added later', () => {
  const w = load(['ui.js']);
  const t = w.UI.compare({ left: 'This month', right: 'Last month', middle: 'A week', rows: [
    { label: 'Spent', left: 120, right: 95.5, higher: true },
    { label: 'Saved', left: '20', right: '35', lower: true, tip: 'Less is worse here' },
    { label: 'Bills', left: null, right: 40 }] });
  assert.deepStrictEqual(t.querySelectorAll('th').map(th => th.textContent), ['This month', 'A week', 'Last month']);
  const rows = t.querySelectorAll('tbody tr');
  assert.deepStrictEqual(rows[0].children.map(td => td.textContent), ['120', 'Spent', '95.5']);
  assert.ok(rows[0].children[0].classList.contains('fw-bold') && !rows[0].children[2].classList.contains('fw-bold'), 'the higher');
  assert.ok(rows[1].children[0].classList.contains('fw-bold'), 'lower: the lower one');
  assert.strictEqual(rows[1].children[1].title, 'Less is worse here');
  assert.strictEqual(rows[2].children[0].textContent, '–', 'nothing: a dash');
  t.body.add({ label: 'Total', left: 1, right: 2, bold: true, id: 'totalRow' });
  assert.ok(t.querySelector('#totalRow').classList.contains('fw-bold'));
  assert.ok(t.classList.contains('ui-compare'));
});

test('UI.table as a leaderboard: highest first on the first click, by its own sort value, a top N, heading tips', () => {
  const w = load(['ui.js']);
  const rows = [{ name: 'A', goals: 3, conv: '50%', c: 50 }, { name: 'B', goals: 9, conv: '10%', c: 10 },
    { name: 'C', goals: 5, conv: '30%', c: 30 }];
  const t = w.UI.table({ rows, limit: 2, columns: [{ key: 'name', label: 'Player', sort: false },
    { key: 'goals', label: 'Goals', desc: true, title: 'Goals this season' },
    { key: 'conv', label: 'Conv.', desc: true, sortValue: r => r.c }] });
  const names = () => t.querySelectorAll('tbody tr').map(tr => tr.children[0].textContent);
  assert.deepStrictEqual(names(), ['A', 'B'], 'as given, the first 2');
  const [, goals, conv] = t.querySelectorAll('th');
  assert.strictEqual(goals.title, 'Goals this season');
  goals.click();
  assert.deepStrictEqual(names(), ['B', 'C'], 'most goals first, the top 2');
  conv.click();
  assert.deepStrictEqual(names(), ['A', 'C'], 'by its sort value (50, 30), not the text');
  conv.click();
  assert.deepStrictEqual(names(), ['B', 'C'], 'again: the other way');
});

test('UI.table without headings (headers: false): a list that says what it is in its first column', () => {
  const w = load(['ui.js']);
  const t = w.UI.table({ headers: false, rows: [{ a: 'Result', b: 'Home Win' }], columns: [{ key: 'a', label: 'What' }, { key: 'b', label: 'Call' }] });
  assert.ok(t.querySelector('thead').classList.contains('d-none'));
  assert.strictEqual(t.querySelector('tbody').textContent, 'ResultHome Win');
  assert.ok(!w.UI.table({ rows: [], columns: [{ key: 'a', label: 'A' }] }).querySelector('thead').classList.contains('d-none'));
});

test('UI.confirm: true once OK is pressed, false if closed; a word to type before OK works', async () => {
  const w = load(['ui.js']);
  const yes = w.UI.confirm({ title: 'Clear Data', block: ['Clears it'], boxes: [w.UI.box('Clears', ['Odds'])], ok: 'Clear Data' });
  let m = w.document.querySelectorAll('.modal').pop();
  assert.match(m.textContent, /Clears it/);
  assert.match(m.textContent, /Odds/);
  const ok = m.querySelectorAll('.modal-footer button')[1];
  assert.strictEqual(ok.textContent, 'Clear Data');
  ok.click();
  assert.strictEqual(await yes, true);
  const no = w.UI.confirm({ title: 'Delete', danger: true, block: ['Everything'], ok: 'Delete', typeToConfirm: 'DELETE' });
  m = w.document.querySelectorAll('.modal').pop();
  assert.match(m.querySelector('.alert').className, /alert-danger/);
  const del = m.querySelectorAll('.modal-footer button')[1];
  assert.match(del.className, /btn-danger/);
  assert.strictEqual(del.disabled, true);
  const box = m.querySelector('input');
  box.value = 'DELETE';
  box.dispatchEvent(new w.Event('input'));
  assert.strictEqual(del.disabled, false);
  m.dispatchEvent(new w.Event('hidden.bs.modal'));   // closed without OK
  assert.strictEqual(await no, false);
});

test('UI.confirm: what it uses on top, a note by the buttons, and OK off until ready says yes', async () => {
  const w = load(['ui.js']);
  const top = w.UI.usage({ api: 'Example API', used: 40, limit: 100, text: '40 of 100 calls used', next: 10 });
  let go;
  const ready = new Promise(r => { go = r; });
  w.UI.confirm({ title: 'Refresh', top, boxes: [w.UI.box('Records', ['Fetches each record.'], null, '3 calls')],
    note: w.UI.link('Change these in Settings', '/settings'), ok: 'Refresh', ready });
  const m = w.document.querySelectorAll('.modal').pop();
  assert.strictEqual(m.querySelector('.modal-body').children[0], top, 'the usage box first');
  assert.strictEqual(m.querySelector('.ui-box-note').textContent, '3 calls', "a box's note beside its name");
  assert.strictEqual(m.querySelector('.ui-modal-note').textContent, 'Change these in Settings');
  const ok = m.querySelectorAll('.modal-footer button')[1];
  assert.strictEqual(ok.disabled, true, 'off until ready');
  go(false); await new Promise(r => setTimeout(r, 0));
  assert.strictEqual(ok.disabled, true, 'nothing to do: stays off');
  const again = w.UI.confirm({ title: 'Refresh', ok: 'Refresh', ready: Promise.resolve(true) });
  await new Promise(r => setTimeout(r, 0));
  assert.strictEqual(w.document.querySelectorAll('.modal').pop().querySelectorAll('.modal-footer button')[1].disabled, false);
  void again;
});

test('UI.usage: what is about to be used is a lighter piece on the end of the bar', () => {
  const w = load(['ui.js']);
  const u = w.UI.usage({ api: 'Example API', used: 40, limit: 100, text: 'x', next: 10, notes: ['Last refreshed just now'] });
  const pieces = u.querySelectorAll('.progress-bar');
  assert.strictEqual(pieces.length, 2);
  assert.strictEqual(pieces[1].style.width, '10%');
  assert.ok(pieces[1].classList.contains('ui-progress-next'));
  assert.match(u.textContent, /Last refreshed just now/);
  assert.strictEqual(w.UI.usage({ api: 'A', used: 40, limit: 100 }).querySelectorAll('.progress-bar').length, 1, 'no next: one piece');
});

test('UI.table: set widths line tables up (fixed layout, a col each); centred columns; a cell title', () => {
  const w = load(['ui.js']);
  const t = w.UI.table({ rows: [{ a: 'x', b: 'y' }], columns: [{ key: 'a', label: 'A', width: '5rem' },
    { key: 'b', label: 'B', align: 'center', cellTitle: v => 'is ' + v }] });
  const table = t.querySelector('table');
  assert.ok(table.classList.contains('ui-table-fixed'));
  const cols = t.querySelectorAll('col');
  assert.strictEqual(cols.length, 2);
  assert.strictEqual(cols[0].style.width, '5rem');
  assert.ok(t.querySelectorAll('th')[1].classList.contains('text-center'));
  const td = t.querySelectorAll('td')[1];
  assert.ok(td.classList.contains('text-center'));
  assert.strictEqual(td.title, 'is y');
  assert.ok(!w.UI.table({ rows: [], columns: [{ key: 'a', label: 'A' }] }).querySelector('col'), 'no widths: no cols');
});

test('UI.table: sorts by a heading (again: the other way), searches, adds up totals, says when it is empty', () => {
  const w = load(['ui.js']);
  const rows = [{ item: 'Cinema', amount: 12 }, { item: 'Groceries', amount: 54.5 }, { item: 'Bus', amount: 3 }];
  const t = w.UI.table({ rows, search: true, totals: true, columns: [{ key: 'item', label: 'Item' },
    { key: 'amount', label: 'Amount', align: 'end', total: true, format: v => '£' + Number(v).toFixed(2) }] });
  const items = () => t.querySelectorAll('tbody tr').map(tr => tr.children[0].textContent);
  assert.deepStrictEqual(items(), ['Cinema', 'Groceries', 'Bus']);
  assert.strictEqual(t.querySelector('tfoot').textContent, 'Total£69.50');
  const [byItem, byAmount] = t.querySelectorAll('th');
  byAmount.click();
  assert.deepStrictEqual(items(), ['Bus', 'Cinema', 'Groceries']);
  assert.match(byAmount.className, /sorted-asc/);
  byAmount.click();
  assert.deepStrictEqual(items(), ['Groceries', 'Cinema', 'Bus']);
  assert.match(byAmount.className, /sorted-desc/);
  byItem.click();
  assert.deepStrictEqual(items(), ['Bus', 'Cinema', 'Groceries']);
  const q = t.querySelector('input');
  q.value = 'groc';
  q.dispatchEvent(new w.Event('input'));
  assert.deepStrictEqual(items(), ['Groceries']);
  assert.strictEqual(t.querySelector('tfoot').textContent, 'Total£54.50', 'totals of what is shown');
  q.value = 'zzz';
  q.dispatchEvent(new w.Event('input'));
  assert.match(t.textContent, /No matches/);
  const none = w.UI.table({ rows: [], empty: ['No spending yet', 'Add some.'], columns: [{ key: 'item', label: 'Item' }] });
  assert.match(none.textContent, /No spending yet.*Add some\./);
  assert.match(none.querySelector('table').className, /d-none/);
  none.refresh([{ item: 'Tea' }]);
  assert.strictEqual(none.querySelectorAll('tbody tr').length, 1);
});

test('UI.rows: a bold label, its control, a muted note under it', () => {
  const w = load(['ui.js']);
  const t = w.UI.rows([['Sounds', w.UI.onOff('s', true, () => {}), 'Plays a sound.']]);
  const tds = t.querySelectorAll('td');
  assert.strictEqual(tds[0].textContent, 'Sounds');
  assert.match(tds[0].className, /fw-semibold/);
  assert.ok(tds[1].querySelector('.btn-group'));
  assert.match(tds[1].textContent, /Plays a sound\./);
});

test('UI.onOff and UI.tiles: On | Off; tiles pick several, in their order, and show which are on', () => {
  const w = load(['ui.js']);
  const on = w.UI.onOff('x', false, () => {});
  assert.deepStrictEqual(on.querySelectorAll('label').map(l => l.textContent), ['On', 'Off']);
  assert.strictEqual(on.querySelectorAll('input')[1].checked, true);
  const seen = [];
  const t = w.UI.tiles('m', [['a', 'A', '1 credit'], ['b', 'B'], ['c', 'C']], ['c'], v => seen.push([...v]));
  const boxes = t.querySelectorAll('input');
  boxes[0].checked = true;
  boxes[0].dispatchEvent(new w.Event('change'));
  assert.deepStrictEqual(seen.pop(), ['a', 'c']);
  assert.match(boxes[0].parentNode.className, /ui-tile-on/);
  assert.match(t.textContent, /· 1 credit/);
  boxes[2].checked = false;
  boxes[2].dispatchEvent(new w.Event('change'));
  assert.deepStrictEqual(seen.pop(), ['a']);
});

test('UI.text, number, select, search, date: the boxes, with their buttons and options', () => {
  const w = load(['ui.js']);
  const k = w.UI.text({ value: 'secret12', mask: true, buttons: [w.UI.button('Remove')] });
  assert.strictEqual(k.input.type, 'password');
  const eye = k.querySelectorAll('button')[0];
  eye.click();
  assert.strictEqual(k.input.type, 'text', 'the eye shows it');
  eye.click();
  assert.strictEqual(k.input.type, 'password');
  assert.strictEqual(k.querySelectorAll('button')[1].textContent, 'Remove');
  const n = w.UI.number({ value: 10, prefix: '£', min: 0 });
  assert.strictEqual(n.input.type, 'number');
  assert.strictEqual(n.querySelector('.input-group-text').textContent, '£');
  const s = w.UI.select([['sky', 'Sky Bet'], ['bw', 'Betway']], 'bw');
  assert.deepStrictEqual(s.querySelectorAll('option').map(o => o.textContent), ['Sky Bet', 'Betway']);
  let typed = null;
  const q = w.UI.search('Search teams', t => { typed = t; });
  q.input.value = ' ars ';
  q.input.dispatchEvent(new w.Event('input'));
  assert.strictEqual(typed, 'ars');
  assert.strictEqual(w.UI.date('2026-11-30').type, 'date');
});

test('UI.badge, chip, progressBar, stat, empty, loading, tooltip', () => {
  const w = load(['ui.js']);
  assert.match(w.UI.badge('Live', 'danger').className, /badge rounded-pill text-bg-danger/);
  assert.match(w.UI.badge('Pre').className, /text-bg-light/);
  let removed = 0;
  const holder = w.document.createElement('div');
  const c = w.UI.chip('Arsenal', () => removed++);
  holder.appendChild(c);
  c.querySelector('button').click();
  assert.strictEqual(removed, 1);
  assert.strictEqual(holder.children.length, 0, 'gone');
  assert.strictEqual(w.UI.chip('Fixed').querySelector('button'), null);
  assert.match(w.UI.progressBar(40, 100, 'x').querySelector('.progress-bar').className, /bg-success/);
  assert.match(w.UI.progressBar(80, 100, 'x').querySelector('.progress-bar').className, /bg-warning/);
  assert.match(w.UI.progressBar(95, 100, 'x').querySelector('.progress-bar').className, /bg-danger/);
  assert.match(w.UI.progressBar(null, 0).textContent, /Nothing used yet/);
  const st = w.UI.stat('Budget left', '£160', 'of £400', 'success');
  assert.match(st.textContent, /Budget left£160of £400/);
  assert.match(st.children[1].className, /text-success/);
  assert.match(w.UI.empty('No matches', 'Refresh.').textContent, /No matchesRefresh\./);
  assert.ok(w.UI.loading().querySelector('.spinner-border'));
  const tip = w.UI.tooltip(w.document.createElement('span'), 'More');
  assert.strictEqual(tip.title, 'More');
  assert.strictEqual(w.UI.banner, undefined, 'banners are the apps\' own (e.g. a match page\'s Goal!)');
});

test('UI.button: an action that takes a while makes it busy (a spinner, turned off) until it is done', async () => {
  const { settle } = require('./load-scripts');
  const w = load(['ui.js']);
  let finish;
  const b = w.UI.button('Refresh', { icon: 'refresh', onClick: () => new Promise(r => { finish = r; }) });
  b.click();
  assert.strictEqual(b.disabled, true);
  assert.ok(b.querySelector('.spinner-border'));
  assert.match(b.querySelector('svg').getAttribute('class') || b.querySelector('svg').className, /d-none/, 'the spinner in place of its icon');
  b.click();   // (turned off: nothing more happens)
  finish();
  await settle();
  assert.strictEqual(b.disabled, false);
  assert.strictEqual(b.querySelector('.spinner-border'), null);
  assert.doesNotMatch(String(b.querySelector('svg').getAttribute('class') || b.querySelector('svg').className), /d-none/, 'its icon back');
  assert.strictEqual(b.textContent, 'Refresh');
  const other = w.UI.button('Save');
  w.UI.busy(other, Promise.reject(new Error('no'))).catch(() => {});
  assert.strictEqual(other.disabled, true);
  await settle();
  assert.strictEqual(other.disabled, false, 'done, whatever the outcome');
});

test('UI.figures and UI.profile: boxes of figures with badges; a profile pop-up with initials, badges, facts, stats and tabs', () => {
  const w = load(['ui.js']);
  const f = w.UI.figures('This month', [['Entries', 12], ['Per week', '3.0', ['Good', 'success']]]);
  assert.match(f.textContent, /This monthEntries12Per week3\.0Good/);
  assert.match(f.querySelector('.badge').className, /text-bg-success/);
  const m = w.UI.profile({ title: 'Kitchen Renovation', subtitle: 'Home', badges: [['On Track', 'success']], facts: [['Owner', 'You']],
    stats: [['Done', '60%']], tabs: [['This Month', [{ title: 'Tasks', rows: [['Done', 12]] }]], ['Notes', 'Some notes']] });
  const body = m.el.querySelector('.modal-body');
  assert.strictEqual(m.el.querySelector('.modal-title').textContent, 'Kitchen Renovation');
  assert.match(m.el.querySelector('.modal-dialog').className, /modal-lg/);
  assert.strictEqual(body.querySelector('.ui-avatar').textContent, 'KR', 'initials from the name');
  assert.match(body.textContent, /Home.*On Track.*Owner You.*Done60%/);
  assert.deepStrictEqual(body.querySelectorAll('.nav-link').map(b => b.textContent), ['This Month', 'Notes']);
  assert.match(body.querySelector('.ui-columns').textContent, /TasksDone12/);
  const withPhoto = w.UI.profile({ title: 'X', image: 'https://example.com/a.png', sections: [{ title: 'S', rows: [['a', 1]] }] });
  assert.ok(withPhoto.el.querySelector('.ui-avatar img'));
  assert.ok(withPhoto.el.querySelector('.ui-columns'));
});

test('UI.block: a point can have points under it ({text, points})', () => {
  const w = load(['ui.js']);
  const b = w.UI.block('info', 'Info', [{ text: 'Use this for', points: ['One', 'Two'] }, 'Last']);
  const top = b.querySelector('ul').children;
  assert.strictEqual(top.length, 2);
  assert.deepStrictEqual(top[0].querySelectorAll('li').map(l => l.textContent), ['One', 'Two']);
  assert.match(top[0].textContent, /^Use this for/);
  const withLink = w.UI.block('info', null, [{ text: 'Links:', points: [w.UI.link('Docs', '#', { inBlock: true })] }]);
  assert.strictEqual(withLink.querySelector('ul ul a').textContent, 'Docs', 'a link as a point');
});

test('UI.card: a search box in the header calls back as you type; a loading bar slides, fills, hides', () => {
  const w = load(['ui.js']);
  const seen = [];
  const c = w.UI.card({ title: 'Find', body: 'x', search: ['Search things', (q) => seen.push(q)] });
  const input = c.querySelector('.card-header input');
  assert.ok(input, 'search box in the header');
  assert.strictEqual(input.placeholder, 'Search things');
  assert.strictEqual(c.search, input);
  input.value = ' app ';
  input.dispatchEvent(new w.Event('input'));
  assert.deepStrictEqual(seen, ['app']);

  const bar = c.querySelector('.ui-card-bar');
  assert.match(bar.className, /d-none/, 'hidden until loading');
  c.loading();
  assert.doesNotMatch(bar.className, /d-none/);
  assert.match(bar.className, /ui-card-bar-unknown/, 'slides when not known how long');
  c.loading([2, 5]);
  assert.doesNotMatch(bar.className, /ui-card-bar-unknown/);
  assert.strictEqual(c.querySelector('.ui-card-bar-fill').style.width, '40%');
  c.loading(0.9);
  assert.strictEqual(c.querySelector('.ui-card-bar-fill').style.width, '90%');
  c.loading(false);
  assert.match(bar.className, /d-none/);
});

test('UI.table.find: a card search box narrows the table, and says when nothing matches', () => {
  const w = load(['ui.js']);
  const t = w.UI.table({ rows: [{ n: 'Apples' }, { n: 'Oats' }], columns: [{ key: 'n', label: 'Name' }] });
  const c = w.UI.card({ title: 'Find', search: ['Search', t.find], body: [t] });
  const input = c.querySelector('.card-header input');
  input.value = 'oa';
  input.dispatchEvent(new w.Event('input'));
  assert.strictEqual(t.querySelectorAll('tbody tr').length, 1);
  assert.strictEqual(t.querySelector('tbody td').textContent, 'Oats');
  input.value = 'zzz';
  input.dispatchEvent(new w.Event('input'));
  assert.match(t.textContent, /No matches/);
  input.value = '';
  input.dispatchEvent(new w.Event('input'));
  assert.strictEqual(t.querySelectorAll('tbody tr').length, 2);
});

test('titles get a capital for every word (class ui-title) on pages, cards, pop-ups, blocks, boxes, figures, empty states', () => {
  const UI = load(['ui.js']).UI;
  assert.match(UI.page('my page').querySelector('h1').className, /ui-title/);
  assert.match(UI.card({ title: 'a card', body: 'x' }).querySelector('.card-header span').className, /ui-title/);
  assert.match(UI.block('info', 'good to know', 'x').querySelector('.fw-semibold').className, /ui-title/);
  assert.strictEqual(UI.box('kept', ['x']).querySelector('.fw-semibold .ui-title').textContent, 'kept');
  assert.match(UI.figures('this month', [['a', 1]]).querySelector('.fw-semibold').className, /ui-title/);
  assert.match(UI.empty('nothing yet').querySelector('.fw-semibold').className, /ui-title/);
});

test('UI.heading: a sub-heading inside a card, a capital for every word', () => {
  const UI = load(['ui.js']).UI;
  const h = UI.heading('another part');
  assert.strictEqual(h.textContent, 'another part');
  assert.match(h.className, /ui-heading/);
  assert.match(h.className, /ui-title/);
  const c = UI.card({ title: 'A Card', body: [UI.heading('First'), 'x'] });
  assert.ok(c.querySelector('.card-body .ui-heading'));
});

test('UI.card tabs: onOpen runs with its pane each time the tab is clicked', () => {
  const UI = load(['ui.js']).UI;
  const opened = [];
  const c = UI.card({ title: 'T', tabs: [['ta', 'A', 'a'], ['tb', 'B', 'b', (pane) => opened.push(pane.id)]] });
  const tabs = c.querySelectorAll('.nav-link');
  tabs[0].click();
  assert.deepStrictEqual(opened, []);
  tabs[1].click();
  tabs[1].click();
  assert.deepStrictEqual(opened, ['tb', 'tb']);
});

test('UI.card image: a picture under the header, with its description', () => {
  const UI = load(['ui.js']).UI;
  const c = UI.card({ title: 'A Card', image: ['pic.png', 'A view'], body: 'x' });
  const img = c.querySelector('img.ui-card-img');
  assert.ok(img);
  assert.match(img.src, /pic\.png/);
  assert.strictEqual(img.alt, 'A view');
  assert.ok(!UI.card({ title: 'No picture', body: 'x' }).querySelector('img'));
  // with tabs: beside each tab's content (inside the pane, which hides itself when it isn't open)
  const tabs = UI.card({ title: 'Tabs', image: ['pic.png', 'A view'], tabs: [['t1', 'One', 'a'], ['t2', 'Two', 'b']] });
  const panes = tabs.querySelectorAll('.tab-pane');
  assert.deepStrictEqual(panes.map(p => /d-flex/.test(p.children[0].className) && !!p.children[0].querySelector('img.ui-card-img')), [true, true]);
  assert.ok(panes.every(p => !/d-flex/.test(p.className)), 'not on the pane itself');
  const stream = UI.card({ title: 'S', image: ['pic.png', 'A view'], tabs: [['s1', 'Content', 'a'], ['s2', 'Stream', 'b', null, true]] });
  assert.deepStrictEqual(stream.querySelectorAll('.tab-pane').map(p => !!p.querySelector('img.ui-card-img')), [true, false], 'a stream: the full width');
});

test('live updates: card.bump shows +N on a tab (adds up while it isn\'t open); a timeline line slides in, NEW; new rows highlighted', () => {
  const UI = load(['ui.js']).UI;
  const c = UI.card({ title: 'Live', tabs: [['la', 'Timeline', 'a'], ['lb', 'Table', 'b']] });
  const [open, closed] = c.querySelectorAll('.nav-link');
  c.bump('la').bump('lb').bump('lb');
  assert.strictEqual(open.querySelector('.ui-tab-count').textContent, '+1', 'on the open tab: shown for a moment');
  assert.strictEqual(closed.querySelector('.ui-tab-count').textContent, '+2', 'adds up while not open');

  const feed = UI.timeline([{ time: '09:00', text: 'Old' }], { live: true });
  assert.match(feed.firstElementChild.className, /ui-feed-latest/);
  const row = feed.add({ time: '09:05', text: 'New', detail: 'Alex', initials: 'AM', kind: 'success', flash: true });
  assert.strictEqual(feed.firstElementChild, row, 'newest on top');
  assert.match(row.className, /ui-feed-success/);
  assert.match(row.className, /ui-new/);
  assert.match(row.className, /ui-flash/);
  assert.match(row.className, /ui-feed-latest/, 'the newest has the live dot');
  assert.doesNotMatch(feed.children[1].className, /ui-feed-latest/);
  assert.match(row.textContent, /09:05AMNew · AlexNEW/);
  feed.live(false);
  assert.strictEqual(feed.querySelectorAll('.ui-feed-latest').length, 0, 'paused: no blinking dot');
  feed.live(true);
  assert.match(feed.firstElementChild.className, /ui-feed-latest/);

  const t = UI.table({ rows: [{ n: 'Old' }], columns: [{ key: 'n', label: 'Name' }] });
  t.add({ n: 'New' });
  const trs = t.querySelectorAll('tbody tr');
  assert.strictEqual(trs[0].textContent, 'New');
  assert.match(trs[0].className, /ui-new/);
  assert.doesNotMatch(trs[1].className || '', /ui-new/);

  assert.strictEqual(UI.ago(1000), 'just now');
  assert.strictEqual(UI.ago(12000), '12 seconds ago');
  assert.strictEqual(UI.ago(60000), '1 minute ago');
  assert.strictEqual(UI.ago(3 * 3600000), '3 hours ago');
});

test('UI.headButton in a card header (actions): an icon with its title; .set swaps both', () => {
  const UI = load(['ui.js']).UI;
  let clicks = 0;
  const b = UI.headButton('pause', 'Pause', () => clicks++);
  const c = UI.card({ title: 'Live', actions: [b], body: 'x' });
  assert.strictEqual(c.querySelector('.card-header .ui-head-btn'), b);
  assert.strictEqual(b.title, 'Pause');
  b.click();
  assert.strictEqual(clicks, 1);
  b.set('play', 'Play');
  assert.strictEqual(b.title, 'Play');
  assert.strictEqual(b.getAttribute('aria-label'), 'Play');
});

test('live timing: a new line clears after 5 seconds on screen (20 checks), not before; a tab\'s +N fades with it', () => {
  const w = load(['ui.js']);
  const feed = w.UI.timeline([], { live: true });
  const row = feed.add({ time: '10:00', text: 'New' });
  for (let i = 0; i < 19; i++) w.tick();
  assert.match(row.className, /ui-new/, 'still lit at 4.75s');
  assert.ok(row.querySelector('.ui-new-pill'));
  w.tick();
  assert.doesNotMatch(row.className, /ui-new/, 'cleared at 5s');
  assert.ok(!row.querySelector('.ui-new-pill'), 'NEW gone too');

  const c = w.UI.card({ title: 'Live', tabs: [['ta', 'A', 'a'], ['tb', 'B', 'b']] });
  c.bump('ta');
  assert.match(c.querySelector('.ui-tab-count').style.animation, /uiPill 5s/, 'the open tab\'s +N fades over the same 5s');
});

test('card.nextRefresh fills its own bar until the next refresh (only on its tab); card.updatedAt counts up', () => {
  const w = load(['ui.js']);
  const c = w.UI.card({ title: 'Live', updated: 'Updated 2 minutes ago', tabs: [['ta', 'A', 'a'], ['tb', 'B', 'b']] });
  const bar = c.querySelector('.ui-card-bar-next');
  c.nextRefresh(6000);
  assert.doesNotMatch(bar.className, /d-none/);
  assert.match(bar.title, /Next refresh in [56]s/);
  assert.match(c.querySelectorAll('.ui-card-bar').find(b => b !== bar).className, /d-none/, 'the loading bar is a different one');
  c.nextRefresh(6000, 'tb');
  assert.match(bar.className, /d-none/, 'its tab is not open');
  c.nextRefresh(false);
  assert.match(bar.className, /d-none/);
  c.updatedAt(Date.now() - 12000);
  assert.strictEqual(c.querySelector('.card-footer span').textContent, 'Updated 12 seconds ago');
  c.updatedAt();
  assert.strictEqual(c.querySelector('.card-footer span').textContent, 'Updated just now');
});

test('card header: title, then its icons (actions), then tabs or search on the right', () => {
  const UI = load(['ui.js']).UI;
  const b = UI.headButton('play', 'Play');
  const c = UI.card({ title: 'Live', actions: [b], tabs: [['ta', 'A', 'a']] });
  const kids = c.querySelector('.card-header').children;
  assert.match(kids[0].className, /ui-title/);
  assert.strictEqual(kids[1], b, 'the icon right after the title');
  assert.match(kids[2].className, /me-auto/, 'then the space');
  assert.match(kids[kids.length - 1].className, /nav-pills/, 'tabs last');
});

test('UI.rows: no extra space above the first row (class ui-rows); a card picture sits on the right of its content', () => {
  const UI = load(['ui.js']).UI;
  assert.match(UI.rows([['a', 'b']]).className, /ui-rows/);
  const body = UI.card({ title: 'Card', image: ['p.png', 'x'], body: 'Text' }).querySelector('.card-body').children[0];
  assert.match(body.className, /d-flex/);
  assert.strictEqual(body.children[1].tagName.toLowerCase(), 'img', 'the picture after (right of) the content');
  assert.match(body.children[1].className, /img-thumbnail/);
});

test('UI.multiToggle: several on at once, remembered in this browser for next time', () => {
  const w = load(['ui.js']);
  const seen = [];
  const g = w.UI.multiToggle('show', [['pre', 'Upcoming'], ['live', 'Live'], ['done', 'Finished']], ['pre', 'live'], v => seen.push(v));
  const boxes = g.querySelectorAll('input');
  assert.deepStrictEqual(boxes.map(b => b.type), ['checkbox', 'checkbox', 'checkbox']);
  assert.deepStrictEqual(boxes.map(b => b.checked), [true, true, false], 'the default');
  boxes[2].checked = true;
  boxes[2].dispatchEvent(new w.Event('change'));
  boxes[0].checked = false;
  boxes[0].dispatchEvent(new w.Event('change'));
  assert.deepStrictEqual(plain(seen), [['pre', 'live', 'done'], ['live', 'done']]);
  assert.deepStrictEqual(plain(g.picked()), ['live', 'done']);
  assert.strictEqual(w.store['ui.show'], '["live","done"]');
  const again = w.UI.multiToggle('show', [['pre', 'Upcoming'], ['live', 'Live'], ['done', 'Finished']], ['pre', 'live']);
  assert.deepStrictEqual(again.querySelectorAll('input').map(b => b.checked), [false, true, true], 'remembered next time');
});

test('UI.usage: a box with the API ⓘ, its Low / Medium / High badge, what things cost (one bold), the usage bar at the bottom', () => {
  const UI = load(['ui.js']).UI;
  let opened = 0;
  const grid = UI.usages([
    { api: 'Example API Usage', info: () => opened++, level: ['Low Usage', 'success', 'About 20 a day'],
      costs: [['2 calls per list refresh'], ['5 calls per live refresh', true]], used: 40, limit: 100,
      text: '40 of 100 calls used · 60 left', right: ['12 more refreshes today', 'About 20 a day'] },
    { api: 'New API Usage' }]);
  const [box, fresh] = grid.querySelectorAll('.ui-usage');
  assert.match(grid.className, /ui-usages/);
  assert.match(box.className, /border rounded/);
  assert.match(box.textContent, /^Example API Usage/);
  box.querySelector('.icon-button').click();
  assert.strictEqual(opened, 1, 'the ⓘ');
  const level = box.querySelector('.badge');
  assert.strictEqual(level.textContent, 'Low Usage');
  assert.strictEqual(level.title, 'About 20 a day');
  const costs = box.querySelectorAll('td');
  assert.deepStrictEqual(costs.map(td => td.textContent), ['2 calls per list refresh', '5 calls per live refresh']);
  assert.match(costs[1].className, /fw-semibold/);
  assert.strictEqual(box.querySelector('.progress-bar').style.width, '40%');
  assert.match(box.textContent, /40 of 100 calls used · 60 left12 more refreshes today$/);
  assert.ok(!fresh.querySelector('.progress'), 'no bar before the first call');
  assert.match(fresh.textContent, /Usage shows after the first call\./);
});

test('UI.form: fields as rows; Save checks first (Needed. / A number, please.), then onSave(values); Cancel resets', async () => {
  const w = load(['ui.js']);
  const saved = [];
  const f = w.UI.form({ fields: [{ key: 'name', label: 'Name', required: true }, { key: 'amount', label: 'Amount', type: 'money', required: true },
    { key: 'date', label: 'Date', type: 'date' }, { key: 'cat', label: 'Category', type: 'select', options: [['a', 'A'], ['b', 'B']] }],
    values: { date: '2026-11-30' }, onSave: v => { saved.push(v); } });
  const labels = f.querySelectorAll('label').map(l => l.textContent);
  assert.deepStrictEqual(labels, ['Name', 'Amount', 'Date (optional)', 'Category (optional)']);
  const [name, amount, date] = f.querySelectorAll('input');
  assert.strictEqual(date.value, '2026-11-30');
  f.save.click();
  assert.deepStrictEqual(saved, [], 'nothing saved');
  assert.match(name.className, /is-invalid/);
  assert.match(f.textContent, /Needed\./);
  name.value = 'Paint'; amount.value = 'lots';
  f.save.click();
  assert.match(f.textContent, /A number, please\./);
  assert.deepStrictEqual(saved, []);
  amount.value = '42.50';
  f.save.click();
  await new Promise(r => setTimeout(r, 0));
  assert.deepStrictEqual(plain(saved), [{ name: 'Paint', amount: 42.5, date: '2026-11-30', cat: 'a' }]);
  assert.doesNotMatch(name.className, /is-invalid/);
  f.querySelectorAll('button').find(b => b.textContent === 'Cancel').click();
  assert.strictEqual(name.value, '', 'back to how it started');
  assert.strictEqual(date.value, '2026-11-30');
});

test('UI.table onRow and actions: a click on the row opens it; Edit / Delete icons don\'t; remove and redraw', () => {
  const w = load(['ui.js']);
  const opened = [], edited = [];
  const rows = [{ n: 'A' }, { n: 'B' }];
  const t = w.UI.table({ rows, columns: [{ key: 'n', label: 'Name' }], onRow: r => opened.push(r.n),
    actions: [['edit', 'Edit', r => edited.push(r.n)], ['trash', 'Delete', r => t.remove(r)]] });
  const trs = t.querySelectorAll('tbody tr');
  assert.match(trs[0].className, /ui-row-link/);
  trs[0].click();
  assert.deepStrictEqual(opened, ['A']);
  const icon = (tr, title) => tr.querySelectorAll('button').find(b => b.title === title);
  icon(trs[1], 'Edit').click();
  assert.deepStrictEqual(edited, ['B']);
  assert.deepStrictEqual(opened, ['A'], 'the icon doesn\'t open the row');
  icon(trs[0], 'Delete').click();
  assert.deepStrictEqual(t.querySelectorAll('tbody tr').map(tr => tr.children[0].textContent), ['B']);
  rows[1].n = 'B2';
  t.redraw();
  assert.strictEqual(t.querySelector('tbody td').textContent, 'B2');
});

test('UI.chart: bars or a line in the theme\'s colour, grid and labels, a hover target with each value', () => {
  const UI = load(['ui.js']).UI;
  const opts = { title: 'Spending', labels: ['Jun', 'Jul', 'Aug'], values: [100, 250, 180], format: v => '£' + v };
  const bars = UI.chart(Object.assign({ type: 'bar' }, opts));
  assert.strictEqual(bars.querySelectorAll('.ui-chart-bar').length, 3);
  assert.strictEqual(bars.querySelectorAll('.ui-chart-grid').length, 4);
  // hover: a box over the point with its label and value (and note), the bar highlighted; gone on leaving
  const w2 = load(['ui.js']);
  const hb = w2.UI.chart(Object.assign({ notes: [null, 'The most', null] }, opts));
  const hits = hb.querySelectorAll('.ui-chart-hit'), tip = hb.querySelector('.ui-chart-tip');
  assert.strictEqual(hits.length, 3);
  hits[1].dispatchEvent(new w2.Event('mouseenter'));
  assert.ok(!tip.classList.contains('d-none'));
  assert.strictEqual(tip.textContent, 'Jul£250The most');
  assert.ok(hb.querySelectorAll('.ui-chart-bar')[1].classList.contains('ui-chart-on'));
  hits[1].dispatchEvent(new w2.Event('mouseleave'));
  assert.ok(tip.classList.contains('d-none'));
  assert.match(bars.querySelector('svg').getAttribute('aria-label'), /Spending: Jun £100, Jul £250, Aug £180/);
  const top = bars.querySelectorAll('.ui-chart-label').map(t => t.textContent);
  assert.ok(top.includes('£300') && top.includes('£0'), 'a round top: 0 to 300');
  const line = UI.chart(Object.assign({ type: 'line' }, opts));
  assert.strictEqual(line.querySelectorAll('.ui-chart-line').length, 1);
  assert.strictEqual(line.querySelectorAll('.ui-chart-dot').length, 3);
});

test('UI.chart pie: a part per value in the series colours, in order; the total in the middle; a legend with each share', () => {
  const UI = load(['ui.js']).UI;
  const p = UI.chart({ type: 'pie', title: 'By category', labels: ['Home', 'Food', 'Work', 'Other'], values: [120, 65, 30, 15], format: v => '£' + v });
  const parts = p.querySelectorAll('.ui-pie-part');
  assert.deepStrictEqual(parts.map(x => x.getAttribute('class')), ['ui-pie-part ui-series-1', 'ui-pie-part ui-series-2', 'ui-pie-part ui-series-3', 'ui-pie-part ui-series-4']);
  const w3 = load(['ui.js']);
  const hp = w3.UI.chart({ type: 'pie', labels: ['Home', 'Food'], values: [120, 65], format: v => '£' + v });
  hp.querySelectorAll('.ui-pie-part')[0].dispatchEvent(new w3.Event('mouseenter'));
  assert.strictEqual(hp.querySelector('.ui-chart-tip').textContent, 'Home£120 · 65%', 'hover: its box');
  assert.ok(hp.querySelectorAll('.ui-pie-legend li')[0].classList.contains('ui-pie-on'), 'and its legend row');
  assert.strictEqual(p.querySelector('.ui-pie-total').textContent, '£230');
  assert.deepStrictEqual(p.querySelectorAll('.ui-pie-legend li').map(li => li.textContent), ['Home£12052%', 'Food£6528%', 'Work£3013%', 'Other£157%']);
  assert.match(p.querySelector('svg').getAttribute('aria-label'), /By category: Home £120 \(52%\)/);
  const many = UI.chart({ type: 'pie', labels: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], values: [1, 1, 1, 1, 1, 1, 1] });
  assert.strictEqual(many.querySelectorAll('.ui-pie-legend li').length, 6, 'six parts at most');
});

test('UI.grid and UI.tile: tiles as many to a row as fit; each its name, note and buttons at the bottom; a kind colours it', () => {
  const UI = load(['ui.js']).UI;
  const g = UI.grid([{ title: 'Records', note: '128 saved', buttons: [UI.button('Open')] }, { title: 'Reminders', note: '3 due', kind: 'warning' }], 9);
  assert.match(g.className, /ui-grid/);
  assert.match(g.style.gridTemplateColumns, /minmax\(9rem, 1fr\)/);
  const [a, b] = g.children;
  assert.match(a.className, /border rounded/);
  assert.strictEqual(a.querySelector('.ui-title').textContent, 'Records');
  assert.match(a.textContent, /128 saved/);
  assert.match(a.lastElementChild.className, /mt-auto/, 'its buttons at the bottom');
  assert.match(b.className, /alert alert-warning/);
});

test('UI.code: the code as it is, coloured: calls, option names, strings, numbers, keywords, comments', () => {
  const UI = load(['ui.js']).UI;
  const src = "Cards.table({ title: 'Records', url: 'https://example.com', pageSize: 10, render: function (v) { return v; } }) // a table";
  const pre = UI.code(src);
  assert.strictEqual(pre.textContent, src, 'every character kept');
  const kind = k => pre.querySelectorAll('.ui-code-' + k).map(s => s.textContent);
  assert.deepStrictEqual(kind('call'), ['Cards.table']);
  assert.deepStrictEqual(kind('key'), ['title', 'url', 'pageSize', 'render']);
  assert.deepStrictEqual(kind('string'), ["'Records'", "'https://example.com'"], 'a // inside a string stays in it');
  assert.deepStrictEqual(kind('number'), ['10']);
  assert.deepStrictEqual(kind('keyword'), ['function', 'return']);
  assert.deepStrictEqual(kind('comment'), ['// a table']);
});

test('UI.code format: what fits stays on a line; longer objects and lists break, one option a line, two spaces in', () => {
  const UI = load(['ui.js']).UI;
  const box = UI.code("Cards.grid({ title: 'Card Grid', tiles: [   // each kind\n { title: 'Records', note: '128 saved' }, { title: 'Sync', note: 'Syncing now', kind: 'info' }] })", { format: true });
  assert.strictEqual(box.copyText, [
    'Cards.grid({',
    "  title: 'Card Grid',",
    '  tiles: [',
    "    { title: 'Records', note: '128 saved' },",
    "    { title: 'Sync', note: 'Syncing now', kind: 'info' }",
    '  ]',
    '})'].join('\n'));
  assert.strictEqual(UI.code("UI.badge('Done', 'success')", { format: true }).copyText, "UI.badge('Done', 'success')", 'short: one line');
});

test('UI.code copy: one click copies the code (as laid out), and says so', async () => {
  const w = load(['ui.js']);
  let copied = null;
  w.navigator = { clipboard: { writeText: t => { copied = t; return Promise.resolve(); } } };
  const box = w.UI.code("UI.badge('Done', 'success')");
  const button = box.querySelector('.ui-code-copy');
  assert.strictEqual(button.title, 'Copy');
  button.click();
  await new Promise(r => setTimeout(r, 0));
  assert.strictEqual(copied, "UI.badge('Done', 'success')");
  assert.strictEqual(button.title, 'Copied');
  assert.ok(w.notes.some(n => n.message === 'Copied.'));
});

test('dark mode: the coloured boxes (UI.block: Info Zone, Danger Zone...; coloured tiles) keep their light-mode colours', () => {
  const UI = load(['ui.js']).UI;
  assert.strictEqual(UI.block('danger', 'Danger Zone', ['Deletes everything']).getAttribute('data-bs-theme'), 'light');
  assert.strictEqual(UI.grid([{ title: 'Sync', kind: 'info' }]).children[0].getAttribute('data-bs-theme'), 'light');
  assert.strictEqual(UI.grid([{ title: 'Plain' }]).children[0].getAttribute('data-bs-theme'), null, 'a plain tile follows the page');
});

test('kit options an app\'s settings use: tiles two to a row with a note and a line under, some greyed; a toggle not remembered; a chip with a logo', () => {
  const w = load(['ui.js']);
  const UI = w.UI;
  const picked = [];
  const tiles = UI.tiles('m', [['a', 'Alpha', '1 credit', 'The first'], ['b', 'Beta', null, 'The second']], ['a'],
    v => picked.push(v), { columns: 2, disabled: ['a'] });
  assert.match(tiles.className, /row-cols-md-2/);
  assert.strictEqual(tiles.item('a').box.disabled, true);
  assert.strictEqual(tiles.item('a').box.checked, true);
  assert.match(tiles.item('a').label.textContent, /Alpha· 1 credit\s*The first/);
  tiles.item('b').note.textContent = '· not here';
  assert.match(tiles.item('b').label.textContent, /not here/);
  tiles.item('b').box.checked = true;
  tiles.item('b').box.dispatchEvent(new w.Event('change'));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(picked)), [['a', 'b']]);

  const t = UI.multiToggle('comps', [['pl', 'Premier League', '20 teams'], ['ch', 'Championship']], ['pl'], () => {}, { remember: false });
  assert.match(t.textContent, /Premier League20 teams/);
  const ch = t.querySelector('#comps-ch');
  ch.checked = true;
  ch.dispatchEvent(new w.Event('change'));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(t.picked())), ['pl', 'ch']);
  assert.strictEqual(w.localStorage.getItem('ui.comps'), null, 'not remembered in the browser');

  const logo = w.document.createElement('img');
  const c = UI.chip('Arsenal', () => {}, logo);
  assert.strictEqual(c.children[0], logo, 'the logo first');
  assert.match(c.textContent, /Arsenal/);
});

test('UI.details: one record\'s facts as rows (a bold label, its value), a note under them', () => {
  const w = load(['ui.js']);
  const m = w.UI.details({ title: 'Order #1042', facts: [['Placed', '28 Nov'], ['Items', 3], ['Status', w.UI.badge('Dispatched', 'success')]], note: 'Due Wednesday.' });
  const rows = m.el.querySelectorAll('.ui-rows tr').map(tr => tr.children[0].textContent + '=' + tr.children[1].textContent);
  assert.deepStrictEqual(rows, ['Placed=28 Nov', 'Items=3', 'Status=Dispatched']);
  assert.match(m.el.textContent, /Due Wednesday\./);
  assert.strictEqual(m.el.querySelector('.ui-details-head'), null, 'no picture: that\'s a Profile');
});

test('pop-ups load as cards do: the bar under the title (no spinner) until load\'s content is there; Details as a list or a grid', async () => {
  const { UI, document } = load(['ui.js']);
  let done;
  const m = UI.modal({ title: 'T', load: () => new Promise(r => { done = r; }) });
  const bar = m.el.querySelector('.modal-header .ui-card-bar');
  assert.ok(!bar.classList.contains('d-none') && bar.classList.contains('ui-card-bar-unknown'), 'sliding while it loads');
  assert.strictEqual(m.body.querySelector('.ui-loading'), null, 'no spinner');
  done('Text content.');
  await new Promise(r => setTimeout(r, 0));
  assert.strictEqual(m.body.textContent, 'Text content.');
  assert.ok(bar.classList.contains('d-none'), 'gone once it\'s there');
  m.loading([1, 4]);
  assert.strictEqual(bar.querySelector('.ui-card-bar-fill').style.width, '25%', 'or fills, a step at a time');
  const list = UI.details({ title: 'D', facts: [['Label', 'Value']] });
  assert.ok(list.body.querySelector('.ui-rows'), 'a list by default');
  const grid = UI.details({ title: 'D', view: 'grid', facts: [['Label', '10'], ['Label', UI.badge('Badge', 'success')]] });
  assert.strictEqual(grid.body.querySelectorAll('.ui-grid .ui-stat').length, 2, 'or a Stat Tile each');
  assert.ok(grid.body.querySelector('.ui-stat .badge'), 'a badge as a value');
});
