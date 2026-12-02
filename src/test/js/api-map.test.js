// The API Map (static/core/js/api-map.js): Settings › Debugging's button, its pop-up's node graph and details.
const test = require('node:test');
const assert = require('node:assert');
const { load, settle } = require('./load-scripts');

const popUp = w => w.document.body.children.filter(c => /\bmodal\b/.test(c.className)).pop();
const GRAPH = {
  since: '2026-12-02T00:00:00Z',
  nodes: [
    { id: 'page:/football/match/{id}', type: 'page', label: '/football/match/{id}' },
    { id: 'api:POST /api/football/live/game/{id}/lineups', type: 'endpoint', label: 'POST /api/football/live/game/{id}/lineups' },
    { id: 'job:Live refresh', type: 'job', label: 'Live refresh' },
    { id: 'ext:GOAL API', type: 'external', label: 'GOAL API' }],
  relationships: [
    { from: 'page:/football/match/{id}', to: 'api:POST /api/football/live/game/{id}/lineups', type: 'REQUESTS', count: 2, errors: 0, avgMs: 300, lastAt: '2026-12-02T00:01:00Z' },
    { from: 'api:POST /api/football/live/game/{id}/lineups', to: 'ext:GOAL API', type: 'CALLS', route: '/fixtures/{id}/lineups', count: 2, errors: 0, avgMs: 280, lastAt: '2026-12-02T00:01:00Z' },
    { from: 'job:Live refresh', to: 'ext:GOAL API', type: 'CALLS', route: '/fixtures/{id}/statistics', count: 38, errors: 1, avgMs: 240, lastAt: '2026-12-02T00:02:00Z' },
    { from: 'job:Live refresh', to: 'ext:GOAL API', type: 'CALLS', route: '/fixtures/date/{date}', count: 41, errors: 0, avgMs: 190, lastAt: '2026-12-02T00:02:00Z' }]
};

test('API Map: one external node, a job\'s routes to it drawn as one line with their total, details on click', async () => {
  const w = load(['app.js', 'ui.js', 'api-map.js'], { routes: { '/api/debug/calls': GRAPH } });
  w.ApiMap.open();
  await settle(); await settle();
  const m = popUp(w);
  assert.equal(m.querySelector('.modal-title').textContent, 'API Map');
  const nodes = m.querySelectorAll('[data-node]');
  assert.deepEqual(nodes.map(n => n.getAttribute('data-node')).sort(), GRAPH.nodes.map(n => n.id).sort(), 'a node each, one GOAL API');
  const lines = m.querySelectorAll('line');
  assert.equal(lines.length, 3, 'the job\'s two routes to GOAL API: one line');
  const job = lines.find(l => /Live refresh → GOAL API: 79 calls/.test(l.textContent));
  assert.ok(job, 'its total on hover');
  assert.ok(/api-map-calls/.test(job.getAttribute('class')) && /api-map-errors/.test(job.getAttribute('class')));
  assert.ok(/api-map-requests/.test(lines.find(l => /request/.test(l.textContent)).getAttribute('class')), 'page → our endpoint: dashed');
  job.click();
  const details = m.querySelector('.api-map-details').textContent;
  assert.match(details, /Live refresh → GOAL API/);
  assert.match(details, /\/fixtures\/\{id\}\/statistics/);
  assert.match(details, /\/fixtures\/date\/\{date\}/);
});

test('API Map: nothing recorded yet says how to fill it; Clear starts it again', async () => {
  const empty = { since: '2026-12-02T00:00:00Z', nodes: [], relationships: [] };
  const w = load(['app.js', 'ui.js', 'api-map.js'], { routes: { '/api/debug/calls': GRAPH, 'POST /api/debug/calls/clear': empty } });
  w.ApiMap.open();
  await settle(); await settle();
  popUp(w).querySelectorAll('.modal-footer button').find(b => b.textContent === 'Clear').click();
  await settle(); await settle();
  assert.match(popUp(w).querySelector('.modal-body').textContent, /Nothing Recorded Yet/);
  assert.ok(w.calls.some(c => c.method === 'POST' && c.url === '/api/debug/calls/clear'));
});

test('API Map: a node follows the pointer when dragged (it didn\'t move at all)', async () => {
  const w = load(['app.js', 'ui.js', 'api-map.js'], { routes: { '/api/debug/calls': GRAPH } });
  w.ApiMap.open();
  await settle(); await settle();
  const m = popUp(w);
  const svg = m.querySelector('svg');
  const node = m.querySelectorAll('[data-node]').find(n => n.getAttribute('data-node') === 'ext:GOAL API');
  const where = () => node.getAttribute('transform');
  const before = where();
  node.dispatchEvent(Object.assign(new w.Event('pointerdown'), { pointerId: 1 }));
  svg.dispatchEvent(Object.assign(new w.Event('pointermove'), { clientX: 480, clientY: 260 }));
  assert.notEqual(where(), before, 'moved with the pointer');
  assert.equal(where(), 'translate(480,260)', 'to where the pointer is');
  svg.dispatchEvent(new w.Event('pointerup'));
});

test('API Map: a page not opened yet shows too, hollow, saying so', async () => {
  const g = Object.assign({}, GRAPH, { nodes: GRAPH.nodes.concat([{ id: 'page:/bets', type: 'page', label: '/bets', used: false }]) });
  const w = load(['app.js', 'ui.js', 'api-map.js'], { routes: { '/api/debug/calls': g } });
  w.ApiMap.open();
  await settle(); await settle();
  const bets = popUp(w).querySelectorAll('[data-node]').find(n => n.getAttribute('data-node') === 'page:/bets');
  assert.ok(/api-map-unused/.test(bets.getAttribute('class')));
  assert.match(bets.textContent, /not opened since the app started/);
});
