// The page-wide helpers (static/core/js/app.js): App.getJson / sendJson, notify, progress.
const test = require('node:test');
const assert = require('node:assert');
const { load, settle } = require('./load-scripts');

test('App.getJson: the server\'s message on an error, a restart note for a route the app does not have yet', async () => {
  const w = load(['app.js'], { routes: { '/api/ok': { a: 1 }, '/api/bad': { status: 400, body: { message: 'Nope' } } } });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(await w.App.getJson('/api/ok'))), { a: 1 });
  await assert.rejects(w.App.getJson('/api/bad'), e => e.message === 'Nope' && e.status === 400);
  // a ProblemDetail (the API's errors): its detail
  const p = load(['app.js'], { routes: { '/api/gone': { status: 503, body: { title: 'Service Unavailable', status: 503, detail: 'GOAL API is down' } } } });
  await assert.rejects(p.App.getJson('/api/gone'), e => e.message === 'GOAL API is down' && e.status === 503);
  await assert.rejects(w.App.getJson('/api/missing'), /restart/);
  await w.App.sendJson('/api/ok', { x: 1 });
  const c = w.calls[w.calls.length - 1];
  assert.strictEqual(c.method, 'POST');
  assert.strictEqual(c.body, '{"x":1}');
});

test('App.getJson gives an API answer\'s data, App.getAnswer its data and meta; an answer not in the format is its body', async () => {
  const w = load(['app.js'], { routes: {
    '/api/quota': { data: { remaining: 481 }, meta: { source: 'The Odds API' } },
    '/api/old': { remaining: 12 },
    '/api/list': { data: { items: [1, 2], totalItems: 2 } } } });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(await w.App.getJson('/api/quota'))), { remaining: 481 });
  const a = JSON.parse(JSON.stringify(await w.App.getAnswer('/api/quota')));
  assert.deepStrictEqual(a, { data: { remaining: 481 }, meta: { source: 'The Odds API' } });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(await w.App.getJson('/api/old'))), { remaining: 12 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(await w.App.getAnswer('/api/old'))), { data: { remaining: 12 }, meta: {} });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(await w.App.getJson('/api/list'))), { items: [1, 2], totalItems: 2 });
  // a body that only looks like one isn't unwrapped without the server's mark
  const u = load(['app.js'], { routes: { '/api/x': { status: 200, body: { data: 1 }, headers: { 'api-answer': null } } } });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(await u.App.getJson('/api/x'))), { data: 1 });
});

test('notify: a pop-up in #toasts with its colour and a ×; progress: one per id, gone when done', async () => {
  const w = load(['app.js'], { html: '<div id="toasts"></div>' });
  w.notify = undefined;   // (the test sandbox's stand-in) let app.js's own run
  const fs = require('fs'), path = require('path'), vm = require('vm');
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'app.js'), 'utf8'), w);
  w.matchMedia = () => ({ matches: true });   // no animation: removed at once
  w.notify('Saved.', 'success');
  const toasts = w.document.getElementById('toasts');
  assert.strictEqual(toasts.children.length, 1);
  assert.match(toasts.children[0].className, /bg-success-subtle/);
  assert.strictEqual(toasts.children[0].getAttribute('data-bs-theme'), 'light', 'the same colours in dark mode');
  assert.match(toasts.textContent, /Saved\./);
  w.progress('job', 'Working…');
  w.progress('job', 'Still working…');
  assert.strictEqual(toasts.children.length, 2);
  assert.strictEqual(toasts.children[1].getAttribute('data-bs-theme'), 'light', 'progress too');
  assert.match(toasts.textContent, /Still working…/);
  w.progress('job', null);
  assert.strictEqual(toasts.children.length, 1);
});

test('progress: a bar along its bottom, filling up once it is known how far the work has got, else sliding', () => {
  const w = load(['app.js'], { html: '<div id="toasts"></div>' });
  const fs = require('fs'), path = require('path'), vm = require('vm');
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'app.js'), 'utf8'), w);
  w.matchMedia = () => ({ matches: true });
  w.progress('job', 'Connecting…');
  const t = w.document.getElementById('toasts').children[0];
  const bar = t.querySelector('[data-bar]');
  assert.strictEqual(t.querySelector('.spinner-border'), null, 'no spinner: the bar does it');
  assert.match(bar.className, /toast-progress-unknown/, 'sliding');
  w.progress('job', 'Importing… 2 of 5', [2, 5]);
  assert.doesNotMatch(bar.className, /toast-progress-unknown/);
  assert.strictEqual(bar.querySelector('.toast-progress-fill').style.width, '40%');
  assert.match(t.textContent, /Importing… 2 of 5/);
  w.progress('job', 'Nearly', 0.9);
  assert.strictEqual(bar.querySelector('.toast-progress-fill').style.width, '90%');
  w.progress('job', null);
  assert.strictEqual(w.document.getElementById('toasts').children.length, 0);
});

test('App.getJson: the same GET asked for while it\'s on its way is one request; App.getOnce keeps it for the page', async () => {
  const w = load(['app.js'], { routes: { '/api/a': { a: 1 }, '/api/b': { b: 2 } } });
  const [x, y] = await Promise.all([w.App.getJson('/api/a'), w.App.getJson('/api/a')]);
  assert.deepStrictEqual([x.a, y.a], [1, 1]);
  assert.strictEqual(w.calls.filter(c => c.url === '/api/a').length, 1, 'one request for both');
  await w.App.getJson('/api/a');
  assert.strictEqual(w.calls.filter(c => c.url === '/api/a').length, 2, 'asked again once the first is back: a new request');
  await w.App.getOnce('/api/b'); await w.App.getOnce('/api/b');
  assert.strictEqual(w.calls.filter(c => c.url === '/api/b').length, 1, 'getOnce: kept');
  await w.App.sendJson('/api/a', {}); await w.App.sendJson('/api/a', {});
  assert.strictEqual(w.calls.filter(c => c.url === '/api/a').length, 4, 'a POST is never shared');
});
