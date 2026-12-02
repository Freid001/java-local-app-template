/*
 * The API Map's views (api-map.js draws them): each turns the recorded graph (GET /api/debug/calls) into the nodes and
 * lines to draw. Paths (no grouping nodes), Overview (hubs with their details round them), Flow (a column per step),
 * Simple (one Internal API node), and the filters: only (one page or job), noTables (the tables as one Database).
 */
var ApiMapViews = (function () {
  'use strict';

  /**
   * The simple view: our endpoints as one Backend node, each page's line to it labelled with the endpoints it asked
   * ("GET /api/football/live ×12"), the Backend's lines to each external API with their routes. (Endpoints as nodes:
   * the graph as it is.)
   */
  function collapse(g) {
    var BACKEND = 'app:Backend', ep = {};
    (g.nodes || []).forEach(function (n) { if (n.type === 'endpoint') ep[n.id] = n; });
    var nodes = (g.nodes || []).filter(function (n) { return !ep[n.id]; });
    if (Object.keys(ep).length) nodes.push({ id: BACKEND, type: 'endpoint', label: 'Internal API', used: true });
    var by = {};
    (g.relationships || []).forEach(function (r) {
      var from = ep[r.from] ? BACKEND : r.from, to = ep[r.to] ? BACKEND : r.to;
      var route = r.type === 'REQUESTS' && ep[r.to] ? ep[r.to].label : r.route;
      var k = from + '|' + to + '|' + route;
      var x = by[k] || (by[k] = { from: from, to: to, type: r.type, route: route, count: 0, errors: 0, avgMs: 0, lastAt: null, ms: 0 });
      x.ms += (r.avgMs || 0) * r.count;
      x.count += r.count;
      x.errors += r.errors;
      x.avgMs = x.count ? Math.round(x.ms / x.count) : 0;
      if (!x.lastAt || (r.lastAt && r.lastAt > x.lastAt)) x.lastAt = r.lastAt;
    });
    return { since: g.since, nodes: nodes, relationships: Object.keys(by).map(function (k) { return by[k]; }) };
  }

  /**
   * The flow view, left to right: page → our URL → Backend → external URL → external API (background jobs into the
   * Backend too). Each step's own node; lines with counts.
   */
  function flow(g) {
    var BACKEND = 'app:Backend', nodes = [], seen = {}, by = {};
    function node(id, type, label, col, used) {
      if (seen[id]) return;
      seen[id] = true;
      nodes.push({ id: id, type: type, label: label, col: col, used: used !== false });
    }
    function link(from, to, type, r) {
      var k = from + '|' + to;
      var x = by[k] || (by[k] = { from: from, to: to, type: type, count: 0, errors: 0, ms: 0, avgMs: 0, lastAt: null });
      if (type === 'WRITES') x.type = 'WRITES';
      x.ms += (r.avgMs || 0) * r.count;
      x.count += r.count;
      x.errors += r.errors;
      x.avgMs = x.count ? Math.round(x.ms / x.count) : 0;
      if (!x.lastAt || (r.lastAt && r.lastAt > x.lastAt)) x.lastAt = r.lastAt;
    }
    var types = {};
    (g.nodes || []).forEach(function (n) {
      types[n.id] = n;
      if (n.type === 'page') node(n.id, 'page', n.label, 0.06, n.used);
    });
    (g.relationships || []).forEach(function (r) {
      var from = types[r.from] || {}, to = types[r.to] || {};
      if (r.type === 'READS' || r.type === 'WRITES') {   // Backend → the table → the database
        node(r.from, from.type || 'endpoint', from.label || r.from, from.type === 'page' ? 0.06 : 0.28);
        node(BACKEND, 'server', 'Internal API', 0.5);
        if (r.to === 'db:Database') {   // (tables off: straight to the database)
          node(r.to, 'database', 'Database', 0.94);
          if (from.type === 'job' || from.type === 'page') link(r.from, BACKEND, 'REQUESTS', r);
          link(BACKEND, r.to, r.type, r);
          return;
        }
        node(r.to, 'table', to.label || r.to, 0.72);
        node('db:Database', 'database', 'Database', 0.94);
        if (from.type === 'job' || from.type === 'page') link(r.from, BACKEND, 'REQUESTS', r);   // (an endpoint's line to it: its requests)
        link(BACKEND, r.to, r.type, r);
        link(r.to, 'db:Database', r.type, r);
      } else if (r.type === 'REQUESTS') {
        node(r.from, 'page', from.label || r.from, 0.06);
        node(r.to, 'endpoint', to.label || r.to, 0.28);
        node(BACKEND, 'server', 'Internal API', 0.5);
        link(r.from, r.to, 'REQUESTS', r);
        link(r.to, BACKEND, 'REQUESTS', r);
      } else {
        var url = 'xroute:' + r.to + '|' + r.route;
        node(r.from, from.type === 'job' ? 'job' : 'endpoint', from.label || r.from, 0.28);
        node(BACKEND, 'server', 'Internal API', 0.5);
        node(url, 'xroute', r.route, 0.72);
        node(r.to, 'external', to.label || r.to, 0.94);
        if (from.type === 'job') link(r.from, BACKEND, 'REQUESTS', r);
        link(BACKEND, url, 'CALLS', r);
        link(url, r.to, 'CALLS', r);
      }
    });
    return { since: g.since, nodes: nodes, relationships: Object.keys(by).map(function (k) { return by[k]; }) };
  }

  /**
   * Paths: no grouping nodes, just each step: page → our URL (or a background job) → the tables it reads or writes,
   * and the external endpoints it calls ("GOAL API /fixtures/{id}/statistics"). Tables keep to the top right,
   * external endpoints to the bottom right.
   */
  function paths(g) {
    var nodes = [], seen = {}, types = {}, by = {};
    function node(n) { if (!seen[n.id]) { seen[n.id] = true; nodes.push(n); } }
    function link(from, to, type, r) {
      var k = from + '|' + to + '|' + type;
      var x = by[k] || (by[k] = { from: from, to: to, type: type, count: 0, errors: 0, ms: 0, avgMs: 0, lastAt: null });
      x.ms += (r.avgMs || 0) * r.count;
      x.count += r.count;
      x.errors += r.errors;
      x.avgMs = x.count ? Math.round(x.ms / x.count) : 0;
      if (!x.lastAt || (r.lastAt && r.lastAt > x.lastAt)) x.lastAt = r.lastAt;
    }
    (g.nodes || []).forEach(function (n) {
      types[n.id] = n;
      if (n.type === 'page') node({ id: n.id, type: 'page', label: n.label, used: n.used, col: 0.08 });
    });
    function source(id) {
      var n = types[id] || { type: 'endpoint', label: id };
      node({ id: id, type: n.type, label: n.label, used: n.used, col: n.type === 'page' ? 0.08 : 0.38 });
    }
    (g.relationships || []).forEach(function (r) {
      var to = types[r.to] || {};
      source(r.from);
      if (r.type === 'REQUESTS') {
        source(r.to);
        link(r.from, r.to, 'REQUESTS', r);
      } else if (r.type === 'CALLS') {
        var url = 'xroute:' + r.to + '|' + r.route;
        node({ id: url, type: 'xroute', label: (to.label || r.to.replace(/^ext:/, '')) + ' ' + r.route, col: 0.76, rowPull: 0.78 });
        link(r.from, url, 'CALLS', r);
      } else if (r.type === 'READS' || r.type === 'WRITES') {
        node({ id: r.to, type: 'table', label: to.label || r.to, col: 0.76, rowPull: 0.25 });
        link(r.from, r.to, r.type, r);
      }
    });
    return { since: g.since, nodes: nodes, relationships: Object.keys(by).map(function (k) { return by[k]; }) };
  }

  /**
   * The overview: a few hub nodes along the flow, UI → Internal API → Database and → each external API, their lines with
   * the counts; the details hang off each hub as small nodes (UI: its pages; Server: our URLs and background jobs;
   * Database: its tables; an external API: its endpoints). Click one of those for the way it goes: a page lights up
   * the URLs it asks, and the tables and external endpoints they use.
   */
  function hubs(g) {
    var UI_ = 'hub:UI', SERVER = 'hub:Server', DB = 'db:Database';
    var nodes = [], seen = {}, by = {}, types = {}, near = {};
    function node(n) { if (!seen[n.id]) { seen[n.id] = true; nodes.push(n); } }
    function link(from, to, type, count, errors) {
      var k = from + '|' + to + '|' + type;
      var x = by[k] || (by[k] = { from: from, to: to, type: type, count: 0, errors: 0, avgMs: 0, lastAt: null });
      x.count += count || 0;
      x.errors += errors || 0;
    }
    function tie(a, b) { (near[a] = near[a] || {})[b] = true; (near[b] = near[b] || {})[a] = true; }
    (g.nodes || []).forEach(function (n) { types[n.id] = n; });
    node({ id: UI_, type: 'hub', label: 'UI', col: 0.08, row: 0.5, pin: true });
    node({ id: SERVER, type: 'hub', label: 'Internal API', col: 0.4, row: 0.5, pin: true });
    var exts = (g.nodes || []).filter(function (n) { return n.type === 'external'; });
    var hasDb = (g.nodes || []).some(function (n) { return n.type === 'table' || n.type === 'database'; });
    if (hasDb) node({ id: DB, type: 'database', label: 'Database', col: 0.78, row: exts.length ? 0.25 : 0.5, pin: true });
    exts.forEach(function (n, i) {
      node({ id: n.id, type: 'external', label: n.label, col: 0.78, row: hasDb ? 0.6 + 0.3 * (i + 1) / (exts.length + 1) : (i + 1) / (exts.length + 1), pin: true });
    });
    function leaf(n, hub) {
      node({ id: n.id, type: n.type, label: n.label, used: n.used, hub: hub });
      link(hub, n.id, 'SPOKE', 0, 0);
    }
    (g.nodes || []).forEach(function (n) {
      if (n.type === 'page') leaf(n, UI_);
      else if (n.type === 'endpoint' || n.type === 'job') leaf(n, SERVER);
      else if (n.type === 'table') leaf(n, DB);
    });
    (g.relationships || []).forEach(function (r) {
      var from = types[r.from] || {};
      if (r.type === 'REQUESTS') {
        link(UI_, SERVER, 'REQUESTS', r.count, r.errors);
        tie(r.from, r.to);
      } else if (r.type === 'CALLS') {
        var url = 'xroute:' + r.to + '|' + r.route;
        leaf({ id: url, type: 'xroute', label: r.route }, r.to);
        link(SERVER, r.to, 'CALLS', r.count, r.errors);
        tie(r.from, url);
      } else if (r.type === 'READS' || r.type === 'WRITES') {
        if (from.type === 'page') link(UI_, SERVER, 'REQUESTS', 0, 0);   // (a page drawn: the server reads for it)
        link(SERVER, DB, r.type, r.count, r.errors);
        if (r.to !== DB) tie(r.from, r.to);
      }
    });
    var hubOf = {};
    nodes.forEach(function (n) { if (n.hub) hubOf[n.id] = n.hub; });
    /** The nodes on the way of one (what it reaches, what reaches it), with their hubs: lit when it's clicked. */
    function related(id) {
      var on = {}, todo = [id];
      on[id] = true;
      if (!hubOf[id]) {   // a hub: its own details, and the hubs it's joined to
        nodes.forEach(function (n) { if (n.hub === id) on[n.id] = true; });
        Object.keys(by).forEach(function (k) { var l = by[k]; if (l.type !== 'SPOKE' && (l.from === id || l.to === id)) { on[l.from] = on[l.to] = true; } });
        return on;
      }
      while (todo.length) {
        var x = todo.pop();
        Object.keys(near[x] || {}).forEach(function (y) {
          if (on[y]) return;
          // a page → its URLs → their tables and endpoints; never back out to other pages through a shared URL
          if (types[y] && types[y].type === 'page' && x !== id) return;
          on[y] = true;
          todo.push(y);
        });
      }
      Object.keys(on).forEach(function (k) { if (hubOf[k]) on[hubOf[k]] = true; });
      return on;
    }
    return { since: g.since, nodes: nodes, relationships: Object.keys(by).map(function (k) { return by[k]; }), related: related };
  }

  /**
   * Only what one page (or job) uses: the page, the endpoints it asks, and what they (and it) read, write and call.
   * focus: a node's id, or '' for everything.
   */
  function only(g, focus) {
    if (!focus) return g;
    var from = {};
    from[focus] = true;
    (g.relationships || []).forEach(function (r) { if (r.from === focus && r.type === 'REQUESTS') from[r.to] = true; });
    var rels = (g.relationships || []).filter(function (r) { return from[r.from]; });
    var keep = {};
    Object.keys(from).forEach(function (k) { keep[k] = true; });
    rels.forEach(function (r) { keep[r.to] = true; });
    return { since: g.since, nodes: (g.nodes || []).filter(function (n) { return keep[n.id]; }), relationships: rels };
  }

  /** Tables off: the tables as one Database node (the lines to it added up), so the map stays readable. */
  function noTables(g) {
    var DB = 'db:Database', any = false, by = {};
    var nodes = (g.nodes || []).filter(function (n) { if (n.type === 'table') { any = true; return false; } return true; });
    if (any) nodes.push({ id: DB, type: 'database', label: 'Database', used: true });
    var rels = [];
    (g.relationships || []).forEach(function (r) {
      if (r.type !== 'READS' && r.type !== 'WRITES') { rels.push(r); return; }
      var k = r.from + '|' + r.type;
      var x = by[k] || (by[k] = { from: r.from, to: DB, type: r.type, count: 0, errors: 0, avgMs: 0, lastAt: null });
      x.count += r.count;
      if (!x.lastAt || (r.lastAt && r.lastAt > x.lastAt)) x.lastAt = r.lastAt;
    });
    return { since: g.since, nodes: nodes, relationships: rels.concat(Object.keys(by).map(function (k) { return by[k]; })) };
  }

  return { collapse: collapse, flow: flow, paths: paths, hubs: hubs, only: only, noTables: noTables };
})();
