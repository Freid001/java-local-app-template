/*
 * Request Overlay (Settings › General › Debugging): for building an app. On, a button bottom right on every page
 * counts the requests traced; it opens a panel listing them as they happen, newest first: each page drawn, each of
 * the app's URLs a page asks (with that page), and each background job, with how long it took. Click one for its
 * trace: the database tables it read or wrote, and the external API endpoints it called, each with its time drawn
 * against the whole. From GET /api/debug/requests (the app's own record: no API calls). Only names and times.
 *
 *   RequestOverlay.isOn()     on in this browser?
 *   RequestOverlay.set(on)    turn it on or off (Settings' On | Off): here and in the app (which only traces while on)
 */
var RequestOverlay = (function () {
  'use strict';
  var KEY = 'ui.requestOverlay';
  var pill = null, panel = null, list = null, timer = null, after = 0, rows = [], openOne = null, unseen = 0;

  function isOn() {
    try { return localStorage.getItem(KEY) === 'on'; } catch (e) { return false; }
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function post(url) {
    return fetch(url, { method: 'POST' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  /** One request's line: kind, name, where from, time, what it touched ("2 tables · 1 external call"). */
  function row(r) {
    var d = el('div', 'ui-req-row');
    d.setAttribute('data-req', r.seq);
    var top = el('div');
    // our own URL (or page, or job) in green; the external calls it made in orange under it, each with its time
    top.append(el('span', 'ui-req-kind', r.kind === 'request' ? 'url' : r.kind), el('span', 'ui-req-name ui-req-ours', r.name),
      el('span', 'ui-req-ms', ' ' + r.ms + ' ms'));
    var bits = [];
    if (r.kind !== 'job' && r.status) bits.push(String(r.status));
    if (r.page) bits.push('from ' + r.page);
    bits.push(r.tables.length + ' table' + (r.tables.length === 1 ? '' : 's') + (r.tables.length ? ' (' + (r.dbMs || 0) + ' ms)' : ''));
    var sub = el('div', 'ui-req-sub', bits.join(' · ') + ' · ');
    var ext = el('span', r.calls.length ? 'ui-req-ext' : null, r.calls.length ? r.calls.length + ' external call' + (r.calls.length === 1 ? '' : 's') : 'no external calls');
    sub.appendChild(ext);
    if (r.status >= 400 || r.calls.some(function (c) { return c.status === 0 || c.status >= 400; })) sub.appendChild(el('span', 'ui-req-err', ' · error'));
    d.append(top, sub);
    r.calls.forEach(function (c) {
      d.appendChild(el('div', 'ui-req-call' + (c.status === 0 || c.status >= 400 ? ' ui-req-err' : ''),
        '↳ ' + c.service + ' ' + c.route + ' · ' + c.ms + ' ms'));
    });
    d.addEventListener('click', function () { openOne = openOne === r.seq ? null : r.seq; draw(); });
    return d;
  }

  /** Its trace: the tables (read / written, how often), the external calls each as a bar on the request's time. */
  function detail(r) {
    var d = el('div', 'ui-req-detail');
    if (r.tables.length) {
      d.appendChild(el('div', 'fw-semibold', 'Database · ' + (r.dbMs || 0) + ' ms'));
      r.tables.forEach(function (t) {
        var how = [t.reads ? 'read' + (t.reads > 1 ? ' ×' + t.reads : '') : '', t.writes ? 'written' + (t.writes > 1 ? ' ×' + t.writes : '') : '']
          .filter(Boolean).join(', ');
        d.appendChild(el('div', null, t.table + ': ' + how + (t.ms != null ? ' · ' + t.ms + ' ms' : '')));
      });
    }
    if (r.calls.length) {
      d.appendChild(el('div', 'fw-semibold mt-1', 'External calls'));
      var total = Math.max(1, r.ms);
      r.calls.forEach(function (c) {
        d.appendChild(el('div', c.status === 0 || c.status >= 400 ? 'ui-req-err' : null,
          c.service + ' ' + c.route + ' · ' + c.ms + ' ms' + (c.status ? ' · ' + c.status : ' · failed')));
        var bar = el('div', 'ui-req-bar'), span = el('span');
        span.style.left = Math.min(100, 100 * c.startMs / total) + '%';
        span.style.width = Math.max(0.5, Math.min(100, 100 * c.ms / total)) + '%';
        bar.appendChild(span);
        d.appendChild(bar);
      });
    }
    if (!r.tables.length && !r.calls.length) d.appendChild(el('div', 'text-muted', 'No database or external calls.'));
    return d;
  }

  function draw() {
    if (!list) return;
    list.replaceChildren();
    if (!rows.length) {
      list.appendChild(el('div', 'ui-req-row text-muted', 'Nothing yet: use the app (open a page, refresh something) and each request shows here.'));
    }
    rows.forEach(function (r) {
      var d = row(r);
      if (r.fresh) d.classList.add('ui-req-new');
      list.appendChild(d);
      if (openOne === r.seq) list.appendChild(detail(r));
    });
  }
  function count() {
    if (pill) pill.textContent = 'Trace' + (unseen ? ' · ' + unseen + ' new' : ' · ' + rows.length);
  }

  /** The requests since the last read (newest first), the first 100. */
  function read() {
    return fetch('/api/debug/requests?after=' + after).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
      if (!b) return;
      if (b.on === false) { post('/api/debug/requests/on?on=true'); return; }   // (the app restarted: tell it again)
      var fresh = b.requests || [];
      if (!fresh.length) return;
      rows.forEach(function (r) { r.fresh = false; });
      fresh.forEach(function (r) { r.fresh = true; });
      after = fresh[0].seq;
      rows = fresh.concat(rows).slice(0, 100);
      if (!panel || panel.classList.contains('d-none')) unseen += fresh.length;
      count();
      draw();
    }).catch(function () { /* the app stopped: try again next time */ });
  }

  function start() {
    if (pill) return;
    pill = el('button', 'ui-req-pill', 'Trace');
    pill.type = 'button';
    pill.title = 'Each request traced: its time, tables and external calls (Settings → General → Debugging → Request Overlay: Off to remove this button)';
    panel = el('div', 'ui-req-panel d-none');
    var head = el('div', 'ui-req-head d-flex align-items-center gap-2');
    head.appendChild(el('span', 'fw-semibold me-auto', 'Trace · newest first'));
    var clear = el('button', 'btn btn-sm btn-outline-secondary py-0', 'Clear');
    clear.type = 'button';
    clear.addEventListener('click', function () { post('/api/debug/requests/clear'); rows = []; unseen = 0; openOne = null; count(); draw(); });
    head.appendChild(clear);
    list = el('div');
    panel.append(head, list);
    pill.addEventListener('click', function () {
      panel.classList.toggle('d-none');
      unseen = 0;
      count();
    });
    document.body.append(pill, panel);
    post('/api/debug/requests/on?on=true').then(function () { read(); });
    timer = setInterval(read, 2000);   // the app's own record: no API calls
    draw();
  }
  function stop() {
    if (!pill) return;
    clearInterval(timer);
    pill.remove(); panel.remove();
    pill = panel = list = timer = null;
    rows = []; after = 0; unseen = 0; openOne = null;
  }

  /** On or off: in this browser, and in the app (it traces only while on). Resolves once the app has it. */
  function set(on) {
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* this page only */ }
    if (on) start(); else stop();
    return post('/api/debug/requests/on?on=' + !!on);
  }

  // on every page, once it's built
  if (isOn()) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else setTimeout(start, 0);
  }

  return { isOn: isOn, set: set, _read: read };
})();
