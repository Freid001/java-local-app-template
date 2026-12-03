// Loads page scripts into a sandbox with a small fake browser, so they can be tested with Node alone:
//   node --test "src/test/js/*.test.js"
// The template's scripts (src/main/resources/static/core/js) by default. An app's tests use it too, from the template's
// folder (see the README): load(files, { dir: the app's static/js, kit: ['app.js', 'ui.js', 'cards.js'] }) loads the
// template's kit first, then the app's own scripts.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createDocument, Node, Event } = require('./fake-dom');

const JS = path.join(__dirname, '..', '..', 'main', 'resources', 'static', 'core', 'js');

/** A fake fetch: routes['POST /api/x'] or routes['/api/x'] = body | (url, opts) => body | { status, body, headers }. */
function fakeFetch(routes, calls) {
  return (url, opts) => {
    const method = (opts && opts.method) || 'GET';
    calls.push({ url, method, body: opts && opts.body });
    let r = routes[method + ' ' + url] !== undefined ? routes[method + ' ' + url] : routes[url];
    if (r === undefined) {
      const prefix = Object.keys(routes).find(k => k.endsWith('*') && url.startsWith(k.slice(0, -1)));
      r = prefix ? routes[prefix] : undefined;
    }
    if (typeof r === 'function') r = r(url, opts);
    if (r instanceof Error) return Promise.reject(r);
    if (r === undefined) r = { status: 404, body: { error: 'Not Found', path: url } };   // like Spring's 404 for a route the app doesn't have
    const res = r && r.status !== undefined && r.body !== undefined ? r : { status: 200, body: r };
    // as the server marks an answer in the API's format ({data, meta}: docs/api.md), unless the route gives headers
    const isAnswer = res.body && typeof res.body === 'object' && !Array.isArray(res.body) && 'data' in res.body
      && Object.keys(res.body).every(k => k === 'data' || k === 'meta');
    const headers = Object.assign(isAnswer ? { 'api-answer': '1' } : {}, res.headers || {});
    return Promise.resolve({
      ok: res.status >= 200 && res.status < 300, status: res.status,
      headers: { get: name => headers[String(name).toLowerCase()] !== undefined ? headers[String(name).toLowerCase()] : null },
      json: () => Promise.resolve(JSON.parse(JSON.stringify(res.body))),
      text: () => Promise.resolve(JSON.stringify(res.body))
    });
  };
}

/**
 * options: { routes, storage, html, dir, kit, before(window) }. html: the page's elements, before its scripts run. dir:
 * where files are (default: the template's core/js). kit: the template's scripts to load first (their notify and
 * progress are then stood in for again, so a test sees what was shown). before: run after the kit, before files.
 */
/** The UI kit's files, in the order the pages load them (core/fragments.html): 'ui.js' in a list stands for them all. */
const UI_PARTS = ['ui.js', 'ui-buttons.js', 'ui-bits.js', 'ui-inputs.js', 'ui-tables.js', 'ui-charts.js', 'ui-popups.js', 'ui-layout.js'];
const withParts = list => [].concat(list).flatMap(f => f === 'ui.js' ? UI_PARTS : [f]);

function load(files, options) {
  options = options || {};
  const store = Object.assign({}, options.storage || {});
  const document = createDocument();
  const notes = [];
  const calls = [];
  const modals = [];
  const intervals = [];
  const progressed = {};   // progress(key, text, done): the latest text per key (null once done)
  const progressedDone = {};   // ... and how far it's got (the Steps pop-up's bar)
  // (setInterval callbacks are kept, and run by hand with tick(): nothing repeats on its own)
  const sandbox = {
    console, Math, Date, JSON, Promise, Number, String, Array, Object, isNaN, parseInt, parseFloat, Node, Event,
    setTimeout, clearTimeout, setInterval: (fn) => intervals.push(fn), clearInterval: (id) => { intervals[id - 1] = null; },
    document,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    notify: (message, type) => notes.push({ message, type }),
    progress: (key, text, done) => { progressed[key] = text; progressedDone[key] = done; },
    showError: (message) => notes.push({ message, type: 'danger' }),
    bootstrap: {
      // (hide: as Bootstrap does once it's gone, 'hidden.bs.modal', so the kit's pop-ups remove themselves)
      Modal: { getOrCreateInstance: el => { let m = modals.find(x => x.el === el); if (m) return m;
        m = { el, shown: false, show() { this.shown = true; }, hide() { if (!this.shown) return; this.shown = false; el.dispatchEvent(new Event('hidden.bs.modal')); } };
        modals.push(m); return m; } },
      Tooltip: { getInstance: () => null, getOrCreateInstance: () => ({ show() {} }) }
    },
    fetch: fakeFetch(options.routes || {}, calls),
    location: { href: '', pathname: '/', reloaded: 0, reload() { this.reloaded++; } },
    scrollTo: () => {}
  };
  sandbox.window = sandbox;
  // the window's own events (resize, scroll, hashchange): kept, fired only by dispatchEvent
  const winListeners = {};
  sandbox.addEventListener = (type, fn) => { (winListeners[type] = winListeners[type] || []).push(fn); };
  sandbox.removeEventListener = (type, fn) => { winListeners[type] = (winListeners[type] || []).filter(f => f !== fn); };
  sandbox.dispatchEvent = e => { (winListeners[e.type] || []).forEach(fn => fn(e)); return true; };
  vm.createContext(sandbox);
  if (options.html) document.body.innerHTML = options.html;   // the page's elements, before its scripts run
  const run = (dir, f) => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), sandbox, { filename: path.join(dir, f) });
  if (options.kit) {
    const stand = { notify: sandbox.notify, progress: sandbox.progress, showError: sandbox.showError };
    withParts(options.kit).forEach(f => run(JS, f));
    Object.assign(sandbox, stand);   // (app.js's own would draw them)
  }
  if (options.before) options.before(sandbox);   // e.g. a stand-in for a page script (window.Settings)
  for (const f of (options.dir ? [].concat(files) : withParts(files))) run(options.dir || JS, f);
  /** The pop-up showing now (the kit's, made on the spot), or null. */
  sandbox.popUp = () => { const open = modals.filter(m => m.shown); return open.length ? open[open.length - 1].el : null; };
  sandbox.notes = notes;
  sandbox.calls = calls;
  sandbox.modals = modals;
  sandbox.progressed = progressed;
  sandbox.progressedDone = progressedDone;
  sandbox.tick = () => intervals.forEach(fn => fn && fn());   // one round of every interval still set
  sandbox.store = store;
  sandbox.routes = options.routes || {};
  return sandbox;
}

/** Lets pending promises (fake fetches) finish. */
function settle() { return new Promise(r => setTimeout(r, 0)).then(() => new Promise(r => setTimeout(r, 0))).then(() => new Promise(r => setTimeout(r, 5))); }

/** Copies a value made inside the sandbox into a plain one, so deepEqual can compare it. */
function plain(v) { return JSON.parse(JSON.stringify(v)); }

module.exports = { load, settle, plain };
