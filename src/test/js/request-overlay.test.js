// The Request Overlay (static/core/js/request-overlay.js): Settings › Debugging's On | Off, its button and panel.
const test = require('node:test');
const assert = require('node:assert');
const { load, settle } = require('./load-scripts');

const TRACES = [
  { seq: 2, kind: 'request', name: 'POST /api/football/live/game/{game}/lineups', page: '/football/match/{id}', at: '2026-12-02T17:00:01Z',
    ms: 320, status: 200, dbMs: 1.4, tables: [{ table: 'games', reads: 1, writes: 0, ms: 0.8 }, { table: 'game_lineups', reads: 0, writes: 1, ms: 0.6 }],
    calls: [{ service: 'GOAL API', route: '/fixtures/{id}/lineups', status: 200, ms: 290, startMs: 10 }] },
  { seq: 1, kind: 'page', name: 'GET /football/match/{id}', at: '2026-12-02T17:00:00Z', ms: 25, status: 200,
    tables: [{ table: 'settings', reads: 3, writes: 0 }], calls: [] }];

function page(storage, routes) {
  const w = load(['request-overlay.js'], { storage: storage || {}, routes: Object.assign({
    '/api/debug/requests*': { on: true, requests: TRACES },
    'POST /api/debug/requests/on?on=true': { on: true, requests: [] },
    'POST /api/debug/requests/on?on=false': { on: false, requests: [] }
  }, routes || {}) });
  return w;
}
const pill = w => w.document.body.querySelector('.ui-req-pill');
const panel = w => w.document.body.querySelector('.ui-req-panel');

test('Request Overlay: off (the default) there\'s no button and the app isn\'t asked anything', async () => {
  const w = page();
  await settle();
  assert.equal(pill(w), null);
  assert.equal(w.calls.length, 0);
});

test('Request Overlay: on, a button bottom right; its panel lists each request, newest first, with what it touched', async () => {
  const w = page({ 'ui.requestOverlay': 'on' });
  await settle(); await settle();
  assert.ok(w.calls.some(c => c.method === 'POST' && c.url === '/api/debug/requests/on?on=true'), 'the app told to trace');
  assert.match(pill(w).textContent, /^Trace · 2 new$/, 'the button: Trace');
  assert.match(panel(w).textContent, /^Trace · newest first/);
  pill(w).click();
  const rows = panel(w).querySelectorAll('.ui-req-row');
  assert.match(rows[0].textContent, /POST \/api\/football\/live\/game\/\{game\}\/lineups/);
  assert.match(rows[0].textContent, /POST \/api\/football\/live\/game\/\{game\}\/lineups 320 ms200 · from \/football\/match\/\{id\} · 2 tables \(1\.4 ms\) · 1 external call/);
  assert.ok(rows[0].querySelector('.ui-req-ours'), 'our URL: green');
  assert.equal(rows[0].querySelector('.ui-req-call').textContent, '↳ GOAL API /fixtures/{id}/lineups · 290 ms', 'its external call: orange, with its time');
  assert.match(rows[1].textContent, /^pageGET \/football\/match\/\{id\} 25 ms200 · 1 table \(0 ms\) · no external calls/);
  rows[0].click();   // its trace: the tables and the external call with its bar
  const d = panel(w).querySelector('.ui-req-detail').textContent;
  assert.match(d, /Database · 1\.4 ms/);
  assert.match(d, /games: read · 0\.8 ms/);
  assert.match(d, /game_lineups: written/);
  assert.match(d, /GOAL API \/fixtures\/\{id\}\/lineups · 290 ms · 200/);
  assert.ok(panel(w).querySelector('.ui-req-bar').querySelector('span'), 'its time as a bar');
});

test('Request Overlay: Settings\' Off removes the button and tells the app (which then traces nothing)', async () => {
  const w = page({ 'ui.requestOverlay': 'on' });
  await settle(); await settle();
  await w.RequestOverlay.set(false);
  assert.equal(pill(w), null);
  assert.ok(w.calls.some(c => c.method === 'POST' && c.url === '/api/debug/requests/on?on=false'));
  assert.equal(w.RequestOverlay.isOn(), false);
});
