// The page-wide helpers (static/core/js/app.js): App.getJson / sendJson, notify, progress.
const test = require('node:test');
const assert = require('node:assert');
const { load, settle } = require('./load-scripts');

test('App.getJson: the server\'s message on an error, a restart note for a route the app does not have yet', async () => {
  const w = load(['app.js'], { routes: { '/api/ok': { a: 1 }, '/api/bad': { status: 400, body: { message: 'Nope' } } } });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(await w.App.getJson('/api/ok'))), { a: 1 });
  await assert.rejects(w.App.getJson('/api/bad'), e => e.message === 'Nope' && e.status === 400);
  await assert.rejects(w.App.getJson('/api/missing'), /restart/);
  await w.App.sendJson('/api/ok', { x: 1 });
  const c = w.calls[w.calls.length - 1];
  assert.strictEqual(c.method, 'POST');
  assert.strictEqual(c.body, '{"x":1}');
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
  assert.match(toasts.textContent, /Saved\./);
  w.progress('job', 'Working…');
  w.progress('job', 'Still working…');
  assert.strictEqual(toasts.children.length, 2);
  assert.match(toasts.textContent, /Still working…/);
  w.progress('job', null);
  assert.strictEqual(toasts.children.length, 1);
});

test('progress: a bar filling up once it is known how far the work has got (no spinner then), else a spinner', () => {
  const w = load(['app.js'], { html: '<div id="toasts"></div>' });
  const fs = require('fs'), path = require('path'), vm = require('vm');
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js', 'app.js'), 'utf8'), w);
  w.matchMedia = () => ({ matches: true });
  w.progress('job', 'Connecting…');
  const t = w.document.getElementById('toasts').children[0];
  const spinner = t.querySelector('[data-spinner]'), bar = t.querySelector('[data-bar]');
  assert.doesNotMatch(spinner.className, /d-none/);
  assert.match(bar.className, /d-none/);
  w.progress('job', 'Importing… 2 of 5', [2, 5]);
  assert.match(spinner.className, /d-none/);
  assert.doesNotMatch(bar.className, /d-none/);
  assert.strictEqual(bar.children[0].style.width, '40%');
  assert.match(t.textContent, /Importing… 2 of 5/);
  w.progress('job', 'Nearly', 0.9);
  assert.strictEqual(bar.children[0].style.width, '90%');
  w.progress('job', null);
  assert.strictEqual(w.document.getElementById('toasts').children.length, 0);
});
