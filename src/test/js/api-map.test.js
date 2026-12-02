// The API Map (static/core/js/api-map.js, the /ui/api-map page): its node graph, details, Live, Refresh and Clear.
const test = require('node:test');
const assert = require('node:assert');
const { load, settle } = require('./load-scripts');

/** The page with the map mounted (routes: the server's answers). */
function page(routes, storage) {
  const w = load(['app.js', 'ui.js', 'api-map-views.js', 'api-map.js'], { html: '<div id="apiMap"></div>', routes,
    storage: storage || { 'ui.apiMapView': 'endpoints' } });   // (an endpoint each, as the tests below were written)
  w.ApiMap.mount(w.document.getElementById('apiMap'));
  return w;
}
const host = w => w.document.getElementById('apiMap');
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
  const w = page({ '/api/debug/calls': GRAPH });
  await settle(); await settle();
  const m = host(w);
  const nodes = m.querySelectorAll('[data-node]');
  assert.deepEqual(nodes.map(n => n.getAttribute('data-node')).sort(), GRAPH.nodes.map(n => n.id).sort(), 'a node each, one GOAL API');
  const lines = m.querySelectorAll('line');
  assert.equal(lines.length, 3, 'the job\'s two routes to GOAL API: one line');
  const job = lines.find(l => /Live refresh → GOAL API: 79 calls/.test(l.textContent));
  assert.ok(job, 'its total on hover');
  assert.ok(/api-map-calls/.test(job.getAttribute('class')) && /api-map-errors/.test(job.getAttribute('class')));
  assert.ok(/api-map-requests/.test(lines.find(l => /request/.test(l.textContent)).getAttribute('class')), 'page → our endpoint: dashed');
  assert.ok(lines.every(l => l.getAttribute('stroke-width') === '1'), 'external calls as thin as the dashed lines (solid)');
  const routes = m.querySelectorAll('.api-map-route').map(t => t.textContent);
  assert.ok(routes.some(t => /\/fixtures\/\{id\}\/statistics ×38/.test(t) && /\/fixtures\/date\/\{date\} ×41/.test(t)), 'the routes on the line');
  job.click();
  const details = m.querySelector('.api-map-details').textContent;
  assert.match(details, /Live refresh → GOAL API/);
  assert.match(details, /\/fixtures\/\{id\}\/statistics/);
  assert.match(details, /\/fixtures\/date\/\{date\}/);
});

test('API Map: nothing recorded yet says how to fill it; Clear starts it again', async () => {
  const empty = { since: '2026-12-02T00:00:00Z', nodes: [], relationships: [] };
  const w = page({ '/api/debug/calls': GRAPH, 'POST /api/debug/calls/clear': empty });
  await settle(); await settle();
  host(w).querySelectorAll('button').find(b => b.textContent === 'Clear').click();
  await settle(); await settle();
  assert.match(host(w).textContent, /Nothing Recorded Yet/);
  assert.ok(w.calls.some(c => c.method === 'POST' && c.url === '/api/debug/calls/clear'));
});

test('API Map: a node follows the pointer when dragged (it didn\'t move at all)', async () => {
  const w = page({ '/api/debug/calls': GRAPH });
  await settle(); await settle();
  const m = host(w);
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
  const w = page({ '/api/debug/calls': g });
  await settle(); await settle();
  const bets = host(w).querySelectorAll('[data-node]').find(n => n.getAttribute('data-node') === 'page:/bets');
  assert.ok(/api-map-unused/.test(bets.getAttribute('class')));
  assert.match(bets.textContent, /not opened since the app started/);
});

test('API Map: Refresh draws the new counts with every node where it was (dragged ones too)', async () => {
  let g = GRAPH;
  const w = page({ '/api/debug/calls': () => g });
  await settle(); await settle();
  const goal = () => host(w).querySelectorAll('[data-node]').find(n => n.getAttribute('data-node') === 'ext:GOAL API');
  const svg = host(w).querySelector('svg');
  goal().dispatchEvent(Object.assign(new w.Event('pointerdown'), { pointerId: 1 }));
  svg.dispatchEvent(Object.assign(new w.Event('pointermove'), { clientX: 700, clientY: 300 }));
  svg.dispatchEvent(new w.Event('pointerup'));
  g = Object.assign({}, GRAPH, { relationships: GRAPH.relationships.map(r => Object.assign({}, r, { count: r.count + 1 })) });
  host(w).querySelectorAll('button').find(b => b.textContent === 'Refresh').click();
  await settle(); await settle();
  assert.equal(goal().getAttribute('transform'), 'translate(700,300)', 'where it was dragged to');
  assert.ok(host(w).querySelectorAll('line').some(l => /Live refresh → GOAL API: 81 calls/.test(l.textContent)), 'the new counts');
});

test('API Map: Simple: one Backend node, each page\'s line to it labelled with the endpoints it asked', async () => {
  const w = page({ '/api/debug/calls': GRAPH }, { 'ui.apiMapView': 'simple' });
  await settle(); await settle();
  const ids = host(w).querySelectorAll('[data-node]').map(n => n.getAttribute('data-node')).sort();
  assert.deepEqual(ids, ['app:Backend', 'ext:GOAL API', 'job:Live refresh', 'page:/football/match/{id}']);
  const labels = host(w).querySelectorAll('.api-map-route').map(t => t.textContent);
  assert.ok(labels.some(t => /POST \/api\/football\/live\/game\/\{id\}\/lineups ×2/.test(t)), 'the endpoint on the page\'s line');
  assert.ok(labels.some(t => /\/fixtures\/\{id\}\/lineups ×2/.test(t)), 'the Backend\'s route to GOAL API');
  // Endpoints: an endpoint each again
  host(w).querySelectorAll('input').find(i => i.id === 'apiMapView-endpoints').dispatchEvent(new w.Event('change'));
  await settle(); await settle();
  assert.ok(host(w).querySelectorAll('[data-node]').some(n => n.getAttribute('data-node') === 'api:POST /api/football/live/game/{id}/lineups'));
});

test('API Map: on load the whole map, nothing lit; a request since lights up the route it took', async () => {
  let g = GRAPH;
  const w = page({ '/api/debug/calls': () => g }, { 'ui.apiMapView': 'simple' });
  await settle(); await settle();
  assert.equal(host(w).querySelectorAll('.api-map-hot').length, 0, 'on load: nothing lit');
  g = Object.assign({}, GRAPH, { relationships: GRAPH.relationships.map(r => /lineups/.test(r.to + (r.route || '')) ? Object.assign({}, r, { count: r.count + 1 }) : r) });
  host(w).querySelectorAll('button').find(b => b.textContent === 'Refresh').click();   // (Refresh draws afresh: nothing lit)
  await settle(); await settle();
  assert.equal(host(w).querySelectorAll('.api-map-hot').length, 0);
  g = Object.assign({}, g, { relationships: g.relationships.map(r => /lineups/.test(r.to + (r.route || '')) ? Object.assign({}, r, { count: r.count + 1 }) : r) });
  w.ApiMap._read();   // the Live read
  await settle(); await settle();
  const hot = host(w).querySelectorAll('.api-map-hot');
  assert.ok(hot.some(n => n.getAttribute && n.getAttribute('data-node') === 'page:/football/match/{id}'), 'the page');
  assert.ok(hot.some(n => n.getAttribute && n.getAttribute('data-node') === 'app:Backend'), 'the Backend');
  assert.ok(hot.some(n => n.getAttribute && n.getAttribute('data-node') === 'ext:GOAL API'), 'GOAL API');
  assert.ok(!hot.some(n => n.getAttribute && n.getAttribute('data-node') === 'job:Live refresh'), 'not the job: it made no calls since');
});

test('API Map: Flow: page → our URL → Internal API → external URL → external API, jobs into the Internal API', async () => {
  const w = page({ '/api/debug/calls': GRAPH }, { 'ui.apiMapView': 'flow' });
  await settle(); await settle();
  const ids = host(w).querySelectorAll('[data-node]').map(n => n.getAttribute('data-node')).sort();
  assert.deepEqual(ids, ['api:POST /api/football/live/game/{id}/lineups', 'app:Backend', 'ext:GOAL API', 'job:Live refresh',
    'page:/football/match/{id}', 'xroute:ext:GOAL API|/fixtures/date/{date}', 'xroute:ext:GOAL API|/fixtures/{id}/lineups',
    'xroute:ext:GOAL API|/fixtures/{id}/statistics']);
  const lines = host(w).querySelectorAll('line').map(l => l.textContent);
  assert.ok(lines.some(t => /^Internal API → \/fixtures\/\{id\}\/statistics: 38 calls/.test(t)));
  assert.ok(lines.some(t => /^\/fixtures\/date\/\{date\} → GOAL API: 41 calls/.test(t)));
  assert.ok(lines.some(t => /^Live refresh → Internal API/.test(t)), 'the job into the Backend');
});

test('API Map: the database: who reads or writes which table (Flow: Internal API → table → Database)', async () => {
  const g = Object.assign({}, GRAPH, {
    nodes: GRAPH.nodes.concat([{ id: 'db:live_fixtures', type: 'table', label: 'live_fixtures' }]),
    relationships: GRAPH.relationships.concat([
      { from: 'job:Live refresh', to: 'db:live_fixtures', type: 'WRITES', count: 40, errors: 0, avgMs: 0, lastAt: null },
      { from: 'api:POST /api/football/live/game/{id}/lineups', to: 'db:live_fixtures', type: 'READS', count: 3, errors: 0, avgMs: 0, lastAt: null }]) });
  // Tables off (the default): the tables as one Database node
  const off = page({ '/api/debug/calls': g }, { 'ui.apiMapView': 'flow' });
  await settle(); await settle();
  const offIds = host(off).querySelectorAll('[data-node]').map(n => n.getAttribute('data-node'));
  assert.ok(offIds.includes('db:Database') && !offIds.includes('db:live_fixtures'));
  assert.ok(host(off).querySelectorAll('line').some(l => /^Internal API → Database: 43 database statements \(writes\)/.test(l.textContent)));
  const w = page({ '/api/debug/calls': g }, { 'ui.apiMapView': 'flow', 'ui.apiMapTables': '["tables"]' });
  await settle(); await settle();
  const ids = host(w).querySelectorAll('[data-node]').map(n => n.getAttribute('data-node'));
  assert.ok(ids.includes('db:live_fixtures') && ids.includes('db:Database'));
  const line = host(w).querySelectorAll('line').find(l => /^Internal API → live_fixtures/.test(l.textContent));
  assert.match(line.textContent, /43 database statements \(writes\)/);
  assert.ok(/api-map-writes/.test(line.getAttribute('class')));
  // Endpoints view: straight from who asked
  const e = page({ '/api/debug/calls': g }, { 'ui.apiMapView': 'endpoints', 'ui.apiMapTables': '["tables"]' });
  await settle(); await settle();
  const reads = host(e).querySelectorAll('line').find(l => /lineups → live_fixtures/.test(l.textContent));
  assert.ok(/api-map-reads/.test(reads.getAttribute('class')), 'reads: dashed');
});

test('API Map: Show one page: only it, the endpoints it asks and what they use (no jobs, nothing else)', async () => {
  const g = Object.assign({}, GRAPH, {
    nodes: GRAPH.nodes.concat([{ id: 'page:/bets', type: 'page', label: '/bets', used: true }, { id: 'api:GET /api/bets', type: 'endpoint', label: 'GET /api/bets' }]),
    relationships: GRAPH.relationships.concat([{ from: 'page:/bets', to: 'api:GET /api/bets', type: 'REQUESTS', count: 4, errors: 0, avgMs: 5, lastAt: null }]) });
  const w = page({ '/api/debug/calls': g }, { 'ui.apiMapView': 'endpoints', 'ui.apiMapFocus': 'page:/football/match/{id}' });
  await settle(); await settle();
  const ids = host(w).querySelectorAll('[data-node]').map(n => n.getAttribute('data-node')).sort();
  assert.deepEqual(ids, ['api:POST /api/football/live/game/{id}/lineups', 'ext:GOAL API', 'page:/football/match/{id}']);
  const opts = host(w).querySelectorAll('option').map(o => o.textContent);
  assert.deepEqual(opts, ['Show: Everything', 'Page /bets', 'Page /football/match/{id}', 'Job Live refresh'], 'pages, then jobs');
});

test('API Map: Overview: hubs UI → Server → Database / GOAL API, details round them; a page lights up its way', async () => {
  const g = Object.assign({}, GRAPH, {
    nodes: GRAPH.nodes.concat([{ id: 'db:live_fixtures', type: 'table', label: 'live_fixtures' }, { id: 'db:bets', type: 'table', label: 'bets' },
      { id: 'page:/bets', type: 'page', label: '/bets', used: true }]),
    relationships: GRAPH.relationships.concat([
      { from: 'api:POST /api/football/live/game/{id}/lineups', to: 'db:live_fixtures', type: 'READS', count: 3, errors: 0, avgMs: 0, lastAt: null },
      { from: 'page:/bets', to: 'db:bets', type: 'READS', count: 2, errors: 0, avgMs: 0, lastAt: null }]) });
  const w = page({ '/api/debug/calls': g }, { 'ui.apiMapView': 'overview' });
  await settle(); await settle();
  const ids = host(w).querySelectorAll('[data-node]').map(n => n.getAttribute('data-node'));
  ['hub:UI', 'hub:Server', 'db:Database', 'ext:GOAL API', 'page:/football/match/{id}', 'db:live_fixtures', 'xroute:ext:GOAL API|/fixtures/{id}/lineups']
    .forEach(id => assert.ok(ids.includes(id), id));
  const lines = host(w).querySelectorAll('line.api-map-link').map(l => l.textContent);
  assert.ok(lines.some(t => /^UI → Internal API: 2 requests/.test(t)), 'the hubs joined, with counts');
  assert.ok(lines.some(t => /^Internal API → GOAL API: 81 calls/.test(t)));
  // the match page: its URL, the table and GOAL endpoint that uses, lit; /bets and its table not
  host(w).querySelectorAll('[data-node]').find(n => n.getAttribute('data-node') === 'page:/football/match/{id}').click();
  const dim = id => /api-map-dim/.test(host(w).querySelectorAll('[data-node]').find(n => n.getAttribute('data-node') === id).getAttribute('class'));
  assert.equal(dim('api:POST /api/football/live/game/{id}/lineups'), false);
  assert.equal(dim('db:live_fixtures'), false);
  assert.equal(dim('xroute:ext:GOAL API|/fixtures/{id}/lineups'), false);
  assert.equal(dim('hub:Server'), false);
  assert.equal(dim('page:/bets'), true);
  assert.equal(dim('db:bets'), true);
  assert.equal(dim('xroute:ext:GOAL API|/fixtures/{id}/statistics'), true, 'the job\'s, not this page\'s');
  assert.match(host(w).querySelector('.api-map-details').textContent, /\/fixtures\/\{id\}\/lineups/);
});

test('API Map: Overview: Live lights up the details a request used (its URL, the external endpoint), not just the hubs', async () => {
  let g = GRAPH;
  const w = page({ '/api/debug/calls': () => g }, { 'ui.apiMapView': 'overview' });
  await settle(); await settle();
  g = Object.assign({}, GRAPH, { relationships: GRAPH.relationships.map(r => /lineups/.test(r.to + (r.route || '')) ? Object.assign({}, r, { count: r.count + 1 }) : r) });
  w.ApiMap._read();
  await settle(); await settle();
  const hot = host(w).querySelectorAll('.api-map-hot').map(n => n.getAttribute && n.getAttribute('data-node')).filter(Boolean);
  ['page:/football/match/{id}', 'api:POST /api/football/live/game/{id}/lineups', 'xroute:ext:GOAL API|/fixtures/{id}/lineups', 'hub:Server', 'ext:GOAL API']
    .forEach(id => assert.ok(hot.includes(id), id));
  assert.ok(!hot.includes('xroute:ext:GOAL API|/fixtures/{id}/statistics'), 'not the endpoints it didn\'t use');
  assert.ok(!hot.includes('job:Live refresh'));
});

test('API Map: Paths (the default): no grouping nodes: page → our URL → its tables and external endpoints', async () => {
  const g = Object.assign({}, GRAPH, {
    nodes: GRAPH.nodes.concat([{ id: 'db:live_fixtures', type: 'table', label: 'live_fixtures' }]),
    relationships: GRAPH.relationships.concat([
      { from: 'api:POST /api/football/live/game/{id}/lineups', to: 'db:live_fixtures', type: 'READS', count: 3, errors: 0, avgMs: 0, lastAt: null }]) });
  const w = page({ '/api/debug/calls': g }, {});
  await settle(); await settle();
  const ids = host(w).querySelectorAll('[data-node]').map(n => n.getAttribute('data-node')).sort();
  assert.deepEqual(ids, ['api:POST /api/football/live/game/{id}/lineups', 'db:live_fixtures', 'job:Live refresh', 'page:/football/match/{id}',
    'xroute:ext:GOAL API|/fixtures/date/{date}', 'xroute:ext:GOAL API|/fixtures/{id}/lineups', 'xroute:ext:GOAL API|/fixtures/{id}/statistics']);
  const lines = host(w).querySelectorAll('line.api-map-link').map(l => l.textContent);
  assert.ok(lines.some(t => /^POST \/api\/football\/live\/game\/\{id\}\/lineups → live_fixtures: 3 database statements \(reads\)/.test(t)));
  assert.ok(lines.some(t => /→ GOAL API \/fixtures\/\{id\}\/lineups: 2 calls/.test(t)));
  assert.ok(!ids.some(id => /^hub:|^app:|^db:Database$|^ext:/.test(id)), 'no grouping nodes');
});
