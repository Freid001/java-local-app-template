/*
 * API Map (/ui/api-map, opened from Settings › Debugging): a page with a node graph of which page asked which of our endpoints, and which
 * external API each of them (or a background job) called, by route, with counts. From GET /api/debug/calls (what the
 * app has noted since it started: no API calls). Nodes: pages, background jobs, our endpoints, external APIs; links:
 * REQUESTS (page → endpoint) and CALLS (endpoint or job → external API, one per route, drawn as one line with the
 * total). Drag nodes; click a node to show only its links; click a line for its routes and counts.
 */
var ApiMap = (function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  /** An element, its content text or a list of elements (the kit's el and fill). */
  function el(tag, cls, content) {
    return Array.isArray(content) ? UI._core.fill(UI._core.el(tag, cls), content) : UI._core.el(tag, cls, content);
  }
  var COLUMN = { page: 0.12, job: 0.12, endpoint: 0.5, external: 0.88, table: 0.88 };
  var NAMES = { page: 'Page', job: 'Background job', endpoint: 'Our endpoint', server: 'Internal API', xroute: 'External URL',
    external: 'External API', table: 'Table', database: 'Database' };

  function svgEl(tag, attrs) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }

  /** The graph's links: one per from → to, its routes (CALLS) inside, their counts added up. */
  function linksOf(g) {
    var by = {};
    (g.relationships || []).forEach(function (r) {
      var k = r.from + '→' + r.to;
      var l = by[k] || (by[k] = { from: r.from, to: r.to, type: r.type, count: 0, errors: 0, routes: [] });
      if (r.type === 'WRITES') l.type = 'WRITES';   // (reads and writes the table: drawn as a write)
      l.count += r.count;
      l.errors += r.errors;
      l.routes.push(r);
    });
    return Object.keys(by).map(function (k) { return by[k]; });
  }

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

  /** How many external calls a link stands for (a REQUESTS link: none of its own). */
  function costly(l) { return l.type === 'CALLS'; }

  /** The node graph (an SVG, 960 × 520), its nodes draggable; onPick(link or node) for the details under it. */
  function graph(g, onPick, kept) {
    var W = 1200, H = 640;
    kept = kept || {};
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'class': 'api-map' });
    svg.appendChild(svgEl('title')).textContent = 'API Map';
    var defs = svgEl('defs'), mk = svgEl('marker', { id: 'apiMapArrow', viewBox: '0 0 10 10', refX: '8', refY: '5',
      markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse' });
    mk.appendChild(svgEl('path', { d: 'M2 1L8 5L2 9', fill: 'none', stroke: 'context-stroke', 'stroke-width': '1.5' }));
    defs.appendChild(mk);
    svg.appendChild(defs);
    var edgeLayer = svgEl('g'), nodeLayer = svgEl('g');
    svg.append(edgeLayer, nodeLayer);
    var nodes = (g.nodes || []).map(function (n, i) {
      var was = kept[n.id];   // drawn again (a live update): where it was, so nothing jumps
      var col = n.col || COLUMN[n.type] || 0.5;
      return { id: n.id, type: n.type, label: n.label, used: n.used !== false, col: col, row: n.row, pin: !!n.pin, hub: n.hub,
        x: was ? was.x : W * col + (i % 3 - 1) * 20, y: was ? was.y : n.row != null ? H * n.row : 40 + (i * 67) % (H - 80), vx: 0, vy: 0 };
    });
    nodes.forEach(function (n, i) {   // a detail starts round its hub (it keeps near it)
      var h = n.hub && nodes.filter(function (x) { return x.id === n.hub; })[0];
      if (h && !kept[n.id]) { var a = i * 2.39996; n.x = h.x + Math.cos(a) * 90; n.y = h.y + Math.sin(a) * 90; }
    });
    var settled = nodes.length && nodes.every(function (n) { return kept[n.id]; });
    var by = {};
    nodes.forEach(function (n) { by[n.id] = n; });
    var links = linksOf(g).filter(function (l) { return by[l.from] && by[l.to]; });
    links.forEach(function (l) {
      if (l.type === 'SPOKE') {   // a detail to its hub: a faint line, nothing to click
        l.line = svgEl('line', { 'class': 'api-map-spoke' });
        edgeLayer.appendChild(l.line);
        return;
      }
      var kind = costly(l) ? 'api-map-calls' : l.type === 'WRITES' ? 'api-map-writes' : l.type === 'READS' ? 'api-map-reads' : 'api-map-requests';
      l.line = svgEl('line', { 'class': 'api-map-link ' + kind + (l.errors ? ' api-map-errors' : ''),
        'stroke-width': g.related ? '2' : '1', 'marker-end': 'url(#apiMapArrow)' });   // (external calls: solid; our own data: dashed)
      l.line.appendChild(svgEl('title')).textContent = by[l.from].label + ' → ' + by[l.to].label + ': ' + l.count +
        (costly(l) ? ' call' + (l.count === 1 ? '' : 's') : l.type === 'READS' || l.type === 'WRITES'
          ? ' database statement' + (l.count === 1 ? '' : 's') + (l.type === 'WRITES' ? ' (writes)' : ' (reads)')
          : ' request' + (l.count === 1 ? '' : 's') + ' (no external call of its own)');
      l.line.addEventListener('click', function (e) { e.stopPropagation(); focus(null); onPick({ link: l, by: by }); });
      edgeLayer.appendChild(l.line);
      // its routes written along the line ("/fixtures/{id}/statistics ×38", "GET /api/football/live ×12"), one under another
      if (l.routes.some(function (r) { return r.route; })) {
        l.label = svgEl('text', { 'class': 'api-map-route' + (costly(l) ? '' : ' api-map-route-ours'), 'text-anchor': 'middle' });
        l.routes.forEach(function (r, i) {
          var t = svgEl('tspan', { dy: i ? '1.2em' : '0' });
          t.textContent = (r.route || '') + ' ×' + r.count;
          l.label.appendChild(t);
        });
        edgeLayer.appendChild(l.label);
      }
    });
    var focused = null;
    function focus(n) {
      focused = focused === n ? null : n;
      if (g.related) {   // the overview: what's on its way lights up, the rest dims
        var on = focused ? g.related(focused.id) : null;
        nodes.forEach(function (x) { x.g.classList.toggle('api-map-dim', !!on && !on[x.id]); });
        links.forEach(function (l) { l.line.classList.toggle('api-map-dim', !!on && !(on[l.from] && on[l.to])); });
        return;
      }
      links.forEach(function (l) {
        var on = !focused || l.from === focused.id || l.to === focused.id;
        l.line.classList.toggle('api-map-dim', !on);
      });
      nodes.forEach(function (x) {
        var on = !focused || x === focused || links.some(function (l) {
          return (l.from === focused.id && l.to === x.id) || (l.to === focused.id && l.from === x.id);
        });
        x.g.classList.toggle('api-map-dim', !on);
      });
      links.forEach(function (l) {
        if (l.label) l.label.classList.toggle('api-map-dim', focused && l.from !== focused.id && l.to !== focused.id);
      });
    }
    var drag = null, alpha = 1, moved = false;
    nodes.forEach(function (n) {
      n.g = svgEl('g', { 'class': 'api-map-node api-map-' + n.type + (n.used ? '' : ' api-map-unused') });
      n.g.setAttribute('data-node', n.id);
      if (!n.used) n.g.appendChild(svgEl('title')).textContent = n.label + ': not opened since the app started';
      var big = n.type === 'external' || n.type === 'server' || n.type === 'database' || n.type === 'hub';
      n.g.appendChild(svgEl('circle', { r: big ? '13' : n.type === 'xroute' ? '7' : '9' }));
      var t = svgEl('text', { y: big ? '28' : '23', 'text-anchor': 'middle' });
      t.textContent = n.label;
      n.g.appendChild(t);
      n.g.addEventListener('pointerdown', function (e) { drag = n; moved = false; n.fixed = true; if (n.g.setPointerCapture) n.g.setPointerCapture(e.pointerId); });
      n.g.addEventListener('click', function (e) { e.stopPropagation(); if (moved) return; focus(n); onPick({ node: n, links: links, by: by }); });
      nodeLayer.appendChild(n.g);
    });
    svg.addEventListener('click', function () { if (focused) focus(focused); onPick(null); });
    function point(e) {
      var r = svg.getBoundingClientRect ? svg.getBoundingClientRect() : { left: 0, top: 0, width: W, height: H };
      return { x: (e.clientX - r.left) * W / (r.width || W), y: (e.clientY - r.top) * H / (r.height || H) };
    }
    svg.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var p = point(e);
      drag.x = p.x; drag.y = p.y; moved = true; alpha = Math.max(alpha, 0.3);
      step();   // moves with the pointer at once (the loop then lets the others settle round it)
    });
    svg.addEventListener('pointerup', function () { if (drag) { drag.fixed = false; drag = null; } });
    function step() {
      var i, j;
      for (i = 0; i < nodes.length; i++) {
        for (j = i + 1; j < nodes.length; j++) {
          var a = nodes[i], b = nodes[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy + 0.01, f = 2600 / d2, d = Math.sqrt(d2);
          a.vx -= dx / d * f; a.vy -= dy / d * f; b.vx += dx / d * f; b.vy += dy / d * f;
        }
      }
      links.forEach(function (l) {
        var spoke = l.type === 'SPOKE';
        var s = by[l.from], t = by[l.to], dx = t.x - s.x, dy = t.y - s.y, d = Math.sqrt(dx * dx + dy * dy) || 1, f = (d - (spoke ? 95 : 200)) * (spoke ? 0.05 : 0.015);
        s.vx += dx / d * f; s.vy += dy / d * f; t.vx -= dx / d * f; t.vy -= dy / d * f;
      });
      nodes.forEach(function (n) {
        if (!n.hub) n.vx += (W * n.col - n.x) * 0.03;   // each kind keeps to its column (a detail: near its hub)
        if (n.pin && !n.fixed) { n.x = W * n.col; n.y = H * n.row; n.vx = n.vy = 0; return; }   // a hub stays put
        if (n.fixed) { n.vx = n.vy = 0; return; }
        n.x = Math.max(70, Math.min(W - 70, n.x + n.vx * alpha));
        n.y = Math.max(20, Math.min(H - 35, n.y + n.vy * alpha));
        n.vx *= 0.6; n.vy *= 0.6;
      });
      alpha = Math.max(0.02, alpha * 0.98);
      draw();
    }
    function draw() {
      links.forEach(function (l) {
        var s = by[l.from], t = by[l.to], dx = t.x - s.x, dy = t.y - s.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var r = (t.type === 'external' || t.type === 'server' || t.type === 'database' || t.type === 'hub' ? 13 : t.type === 'xroute' ? 7 : 9) + 4;
        l.line.setAttribute('x1', s.x); l.line.setAttribute('y1', s.y);
        l.line.setAttribute('x2', t.x - dx / d * r); l.line.setAttribute('y2', t.y - dy / d * r);
        if (l.label) {   // at the line's middle, a little above it
          var mx = (s.x + t.x) / 2, my = (s.y + t.y) / 2 - 6 - (l.routes.length - 1) * 7;
          l.label.setAttribute('x', Math.round(mx)); l.label.setAttribute('y', Math.round(my));
          Array.prototype.forEach.call(l.label.childNodes, function (ts) { ts.setAttribute('x', Math.round(mx)); });
        }
      });
      nodes.forEach(function (n) { n.g.setAttribute('transform', 'translate(' + Math.round(n.x) + ',' + Math.round(n.y) + ')'); });
    }
    if (settled) { alpha = 0.05; draw(); } else { for (var k = 0; k < 150; k++) step(); }   // settled before it's shown
    /** Lights up the lines (from→to) that have just been used, and their nodes, for a few seconds: the route taken. */
    svg.flash = function (pairs, details) {
      var lit = [];
      links.forEach(function (l) {
        // a line used (its count went up); in the overview a detail used too (its line to its hub: the sub-route)
        var spoke = l.type === 'SPOKE' && details && (details[l.to] || details[l.from]);
        if (!pairs[l.from + '→' + l.to] && !spoke) return;
        lit.push(l.line, by[l.from].g, by[l.to].g);
        if (l.label) lit.push(l.label);
      });
      lit.forEach(function (n) { n.classList.add('api-map-hot'); });
      setTimeout(function () { lit.forEach(function (n) { n.classList.remove('api-map-hot'); }); }, 4000);
      return lit.length;
    };
    svg.positions = function () {
      var out = {};
      nodes.forEach(function (n) { out[n.id] = { x: n.x, y: n.y }; });
      return out;
    };
    // keeps settling while it's on the page: it isn't yet when drawn (the pop-up puts it in after), so it waits for
    // that rather than stopping (it stopped at once, so dragging did nothing); stops once the pop-up has gone
    var running = true, shown = false;
    (function loop() {
      if (!running) return;
      if (svg.isConnected) shown = true;
      else if (shown) return;
      if (shown && (alpha > 0.05 || drag)) step();
      if (window.requestAnimationFrame) requestAnimationFrame(loop);
    })();
    svg.stop = function () { running = false; };
    return svg;
  }

  /** Under the graph: what was clicked (a line's routes, a node's links), or how to read the map. */
  function details(pick, raw) {
    if (!pick) return el('div', 'text-muted', 'Click a line for its routes and counts, or a node to show only its links. Drag the nodes to move them.');
    var rows, title;
    if (pick.link) {
      var l = pick.link;
      title = pick.by[l.from].label + ' → ' + pick.by[l.to].label;
      rows = l.routes;
    } else {
      title = pick.node.label + ' (' + (NAMES[pick.node.type] || 'Part of the app') + ')';
      rows = [];
      if (raw && raw.related) {   // the overview: every step on its way (the hubs are just there to group them)
        var on = raw.related(pick.node.id);
        rows = (raw.g.relationships || []).filter(function (r) {
          return on[r.from] && (on[r.to] || on['xroute:' + r.to + '|' + r.route]);
        });
      } else {
        pick.links.forEach(function (x) { if (x.from === pick.node.id || x.to === pick.node.id) rows = rows.concat(x.routes); });
      }
    }
    return el('div', null, [el('div', 'fw-semibold mb-1', title), table(rows)]);
  }

  /** The relationships as a table: from, to, route, calls, errors, average time, last. */
  function table(rows) {
    var label = function (id) { return String(id).replace(/^[a-z]+:/, ''); };
    return UI.table({ className: 'table-sm', search: false, rows: rows.map(function (r) {
      return { from: label(r.from), to: label(r.to), route: r.route || '', count: r.count, errors: r.errors, avg: r.avgMs + ' ms',
        last: r.lastAt && r.lastAt !== 'null' ? new Date(r.lastAt).toLocaleTimeString('en-GB') : '' };
    }), columns: [{ key: 'from', label: 'From' }, { key: 'to', label: 'To' }, { key: 'route', label: 'Route' },
      { key: 'count', label: 'Count', align: 'end', desc: true }, { key: 'errors', label: 'Errors', align: 'end' },
      { key: 'avg', label: 'Avg', align: 'end' }, { key: 'last', label: 'Last', align: 'end' }],
      empty: ['Nothing Yet', 'Use the app (open pages, refresh): each request and API call shows here.'] });
  }

  /**
   * The page: Live (reads the map again every 5 seconds while it's on, keeping the nodes where they are), Refresh,
   * Clear; the legend, the graph, the details of what's clicked. host: where it goes.
   */
  function mount(host) {
    var svg = null, sig = null, picked = null, counts = null, rawCounts = null;
    var legend = el('div', 'd-flex flex-wrap align-items-center gap-3 mb-2 api-map-legend');
    var since = el('span', 'text-muted small');
    var area = el('div'), below = el('div', 'mt-3 api-map-details');
    var liveToggle = UI.multiToggle('apiMapLive', [['live', 'Live']], ['live'], function () { schedule(); });
    // Tables: each table (off: one Database node); Show: everything, or one page or job and what it uses
    var tablesToggle = UI.multiToggle('apiMapTables', [['tables', 'Tables']], [], function () { svg = null; read(true); });
    var focus = '';
    try { focus = localStorage.getItem('ui.apiMapFocus') || ''; } catch (e) { /* everything */ }
    var focusSelect = el('select', 'form-select form-select-sm w-auto');
    focusSelect.setAttribute('aria-label', 'Show');
    focusSelect.addEventListener('change', function () {
      focus = focusSelect.value;
      try { localStorage.setItem('ui.apiMapFocus', focus); } catch (e) { /* this time only */ }
      svg = null;
      read(true);
    });
    function focusOptions(g) {   // everything, each page opened, each background job
      var opts = [['', 'Show: Everything']];
      (g.nodes || []).forEach(function (n) {
        if ((n.type === 'page' && n.used !== false) || n.type === 'job') opts.push([n.id, (n.type === 'page' ? 'Page ' : 'Job ') + n.label]);
      });
      opts = [opts[0]].concat(opts.slice(1).sort(function (a, b) { return a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0; })
        .sort(function (a, b) { return (a[1].indexOf('Page') === 0 ? 0 : 1) - (b[1].indexOf('Page') === 0 ? 0 : 1); }));   // pages, then jobs
      if (focus && !opts.some(function (o) { return o[0] === focus; })) focus = '';
      focusSelect.replaceChildren();
      opts.forEach(function (o) {
        var op = el('option', null, o[1]);
        op.value = o[0];
        op.selected = o[0] === focus;
        focusSelect.appendChild(op);
      });
    }
    // the view (remembered): Flow (page → our URL → Backend → external URL → external API), Simple (one Backend node,
    // endpoints and external routes written on the lines) or Endpoints (an endpoint each, straight to the external API)
    var view = 'overview';
    try { view = localStorage.getItem('ui.apiMapView') || 'overview'; } catch (e) { /* the default */ }
    var viewToggle = UI.toggle('apiMapView', [['overview', 'Overview'], ['flow', 'Flow'], ['simple', 'Simple'], ['endpoints', 'Endpoints']], view, function (v) {
      view = v;
      try { localStorage.setItem('ui.apiMapView', v); } catch (e) { /* this time only */ }
      svg = null;
      read(true);
    });
    var refresh = UI.button('Refresh', { kind: 'outline', size: 'sm', onClick: function () { read(true); } });
    var clear = UI.button('Clear', { kind: 'outline', size: 'sm', onClick: function () {
      App.getJson('/api/debug/calls/clear', { method: 'POST' }).then(function (g) { show(g, true); });
    } });
    ['page', 'job', 'endpoint', 'server', 'xroute', 'external', 'table', 'database'].forEach(function (t) { legend.appendChild(el('span', 'api-map-key api-map-' + t, NAMES[t])); });
    legend.appendChild(el('span', 'text-muted small', 'orange: external calls · blue: database (solid: writes, dashed: reads) · grey dashed: requests to us · hollow: a page not opened yet'));
    var bar = el('div', 'd-flex flex-wrap align-items-center gap-2 mb-2', [since, el('span', 'me-auto'), focusSelect, tablesToggle, viewToggle, liveToggle, refresh, clear]);
    host.replaceChildren(bar, legend, area, below);
    below.appendChild(details(null));

    /** Draws the graph again if what it shows has changed (always: fresh), nodes kept where they were. */
    function show(g, fresh) {
      focusOptions(g);
      g = only(g, focus);
      if (!tablesToggle.picked().length && view !== 'overview') g = noTables(g);
      var raw = g;   // (what the overview's details list)   // (the overview: tables round the Database)
      g = view === 'overview' ? hubs(g) : view === 'simple' ? collapse(g) : view === 'flow' ? flow(g) : g;
      if (fresh) counts = rawCounts = null;   // (drawn afresh: nothing to light up)
      // the details used since the last read (pages, our URLs, jobs, tables, external endpoints), from the record itself
      var nowRaw = {}, usedDetails = {};
      (raw.relationships || []).forEach(function (r) {
        var k = r.from + '|' + r.to + '|' + r.route + '|' + r.type;
        nowRaw[k] = r.count;
        if (rawCounts && (rawCounts[k] || 0) < r.count) {
          usedDetails[r.from] = true;
          usedDetails[r.type === 'CALLS' ? 'xroute:' + r.to + '|' + r.route : r.to] = true;
        }
      });
      rawCounts = nowRaw;
      since.textContent = 'Since ' + new Date(g.since).toLocaleTimeString('en-GB') + ' (the app\'s start, or Clear)';
      var now = JSON.stringify([g.nodes, (g.relationships || []).map(function (r) { return [r.from, r.to, r.route, r.count, r.errors]; })]);
      if (!fresh && now === sig) return;
      sig = now;
      if (!(g.nodes || []).length) {
        svg = null;
        area.replaceChildren(UI.empty('Nothing Recorded Yet', 'Use the app (open pages, refresh matches): each request and API call shows here. Nothing is kept after a restart.'));
        return;
      }
      var kept = svg ? svg.positions() : {};   // nodes stay where they were (or were dragged to)
      // what's been used since the last read (a count went up): lit up once drawn, so a request shows its route
      var now2 = {}, used = {};
      (g.relationships || []).forEach(function (r) {
        var k = r.from + '→' + r.to;
        now2[k + '|' + r.route] = r.count;
        if (counts && (counts[k + '|' + r.route] || 0) < r.count) used[k] = true;
      });
      counts = now2;
      if (svg && svg.stop) svg.stop();
      var rawForDetails = g.related ? { g: raw, related: g.related } : null;
      svg = graph(g, function (pick) { picked = pick; below.replaceChildren(details(pick, rawForDetails)); }, kept);
      area.replaceChildren(svg);
      svg.flash(used, usedDetails);
      if (picked) below.replaceChildren(details(null));   // (what was picked was the old drawing's)
      picked = null;
    }
    function read(fresh) { return App.getJson('/api/debug/calls').then(function (g) { show(g, fresh); }); }
    var timer = null;
    function schedule() {   // Live: every 2 seconds (the app's own saved record: no API calls)
      clearInterval(timer);
      timer = liveToggle.picked().length ? setInterval(function () { read(false); }, 2000) : null;
    }
    schedule();
    api._read = function () { return read(false); };   // (tests: a Live read now)
    return read(true);
  }

  var api = { mount: mount, linksOf: linksOf, graph: graph, collapse: collapse, flow: flow, hubs: hubs, only: only, noTables: noTables };
  return api;
})();
