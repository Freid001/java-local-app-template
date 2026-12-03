// The template's page-wide helpers, on every page (core/fragments.html loads it in the page head):
//   App.el(tag, cls, text)        a new element
//   App.getJson(url) / App.sendJson(url, body, method)   our own server's JSON (rejects with its message); the same GET
//   asked for while it's on its way shares it. App.getOnce(url): a GET kept for the page's life
//   notify(text, type)            a pop-up message, top right: 'success' | 'warning' | 'danger' | 'info'
//   progress(id, text, done)      a blue pop-up while work runs, a bar along its bottom: filling up if done (0-1, or
//                                 [n, of]) is known, else sliding; progress(id, null) when it's finished
// and the Restart needed pop-up (Java code changed since the app started), the menu's current page, and a spinner on a
// form's submit button while it posts.
window.App = (function () {
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  /**
   * GET (or send) JSON from our own server: {data, meta} (docs/api.md). An answer in the API's format (the
   * Api-Answer: 1 header) gives its data and meta; one that isn't yet gives its body as the data. Rejects with an Error
   * whose message is the error's detail (Problem Details) or {"message"}, "the app needs a restart…" for a route the
   * running app doesn't have yet (new code not loaded), else "HTTP <status>". The status is on error.status.
   */
  var pending = {};   // GETs on their way, by URL: the same one asked for again meanwhile shares it (one request)
  function getAnswer(url, opts) {
    var get = !opts || !opts.method || opts.method === 'GET';
    if (get && pending[url]) return pending[url];
    var p = fetch(url, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (body) {
        if (!r.ok) {
          var e = new Error(body.detail || body.message || (r.status === 404 ? 'the app needs a restart to load this' : 'HTTP ' + r.status));
          e.status = r.status;
          throw e;
        }
        var marked = r.headers && typeof r.headers.get === 'function' && r.headers.get('Api-Answer') === '1';
        return marked && body && typeof body === 'object' && 'data' in body
          ? { data: body.data, meta: body.meta || {} } : { data: body, meta: {} };
      });
    });
    if (!get) return p;
    pending[url] = p;
    var done = function () { delete pending[url]; };
    p.then(done, done);
    return p;
  }
  /** GET (or send) JSON: the answer's data (see getAnswer). */
  function getJson(url, opts) {
    return getAnswer(url, opts).then(function (a) { return a.data; });
  }
  /**
   * The same GET once for the page's life (e.g. a competition's table, asked for by several cards): the answer is kept
   * and shared; a failed one is asked again next time.
   */
  var kept = {};
  function getOnce(url) {
    if (!kept[url]) kept[url] = getJson(url).catch(function (e) { delete kept[url]; throw e; });
    return kept[url];
  }
  /** POST (or method) a JSON body, or nothing, and read the JSON answer. */
  function sendJson(url, body, method) {
    var opts = { method: method || 'POST' };
    if (body !== undefined) {
      opts.headers = { 'Content-Type': 'application/json' };
      opts.body = JSON.stringify(body);
    }
    return getJson(url, opts);
  }
  return { el: el, getJson: getJson, getAnswer: getAnswer, getOnce: getOnce, sendJson: sendJson };
})();

// Show a spinner and disable the submit button while a form is posting.
document.addEventListener('submit', function (event) {
  if (event.defaultPrevented) return;
  var button = event.target.querySelector('button[type="submit"]');
  if (!button || button.disabled) return;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  var spinner = document.createElement('span');
  spinner.className = 'spinner-border spinner-border-sm me-2';
  spinner.setAttribute('aria-hidden', 'true');
  button.prepend(spinner);
});

// Pop-up messages (Bootstrap toasts), top-right, stacked, in the top bar's #toasts. Every message uses notify(text, type):
//   'success' green ✓  something finished (saved, refreshed)        fades after 5s
//   'warning' yellow ⚠ done, but with a problem worth knowing        fades after 10s
//   'danger'  red ✕    something failed                              stays until closed
//   'info'    blue ℹ   neutral information                           fades after 5s
// Work in progress uses progress(id, text): a blue pop-up with a spinner and no time-out, updated in place;
// progress(id, null) removes it when the work is done (then notify the result). Every pop-up has a × to close it.
(function () {
  /** Bootstrap Icons (filled), drawn inline so nothing extra is loaded. Colour follows the text. */
  var ICONS = {
    success: ['M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0zm-3.97-3.03a.75.75 0 0 0-1.08.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-.01-1.05z'],
    info: ['M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16zm.93-9.412-1 4.705c-.07.34.029.533.304.533.194 0 .487-.07.686-.246l-.088.416c-.287.346-.92.598-1.465.598-.703 0-1.002-.422-.808-1.319l.738-3.468c.064-.293.006-.399-.287-.47l-.451-.081.082-.381 2.29-.287zM8 5.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2z'],
    warning: ['M8.982 1.566a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767L8.982 1.566zM8 5c.535 0 .954.462.9.995l-.35 3.507a.552.552 0 0 1-1.1 0L7.1 5.995A.905.905 0 0 1 8 5zm.002 6a1 1 0 1 1 0 2 1 1 0 0 1 0-2z'],
    danger: ['M11.46.146A.5.5 0 0 0 11.107 0H4.893a.5.5 0 0 0-.353.146L.146 4.54A.5.5 0 0 0 0 4.893v6.214a.5.5 0 0 0 .146.353l4.394 4.394a.5.5 0 0 0 .353.146h6.214a.5.5 0 0 0 .353-.146l4.394-4.394a.5.5 0 0 0 .146-.353V4.893a.5.5 0 0 0-.146-.353L11.46.146zM8 4c.535 0 .954.462.9.995l-.35 3.507a.552.552 0 0 1-1.1 0L7.1 4.995A.905.905 0 0 1 8 4zm.002 6a1 1 0 1 1 0 2 1 1 0 0 1 0-2z'],
    restart: ['M8 3a5 5 0 1 0 4.546 2.914.5.5 0 0 1 .908-.417A6 6 0 1 1 8 2v1z', 'M8 4.466V.534a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384L8.41 4.658A.25.25 0 0 1 8 4.466z']
  };
  function svgIcon(name) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16'); svg.setAttribute('width', '18'); svg.setAttribute('height', '18');
    svg.setAttribute('fill', 'currentColor'); svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('flex-shrink-0');
    (ICONS[name] || ICONS.info).forEach(function (d) {
      var path = document.createElementNS(ns, 'path'); path.setAttribute('d', d); svg.appendChild(path);
    });
    return svg;
  }

  window.notify = function (message, type) {
    if (type === 'error') type = 'danger';
    var styles = {
      // Bootstrap's alert colours (as .alert-success etc.): pale background, dark text, matching border
      success: { cls: 'bg-success-subtle text-success-emphasis border border-success-subtle', icon: '✓', delay: 5000 },
      warning: { cls: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle', icon: '⚠', delay: 10000 },
      danger:  { cls: 'bg-danger-subtle text-danger-emphasis border border-danger-subtle', icon: '✕', delay: 0 },      // errors stay until closed
      info:    { cls: 'bg-info-subtle text-info-emphasis border border-info-subtle', icon: 'ℹ', delay: 5000 }
    };
    var st = styles[type] || styles.info;
    var t = document.createElement('div');
    t.className = 'toast align-items-center shadow-sm ' + st.cls;
    t.setAttribute('data-bs-theme', 'light');   // the same colours in dark mode: clearer
    t.setAttribute('data-ui', 'Notification');   // (Template Overlay)
    t.setAttribute('role', type === 'danger' ? 'alert' : 'status');
    t.setAttribute('aria-live', type === 'danger' ? 'assertive' : 'polite');
    t.setAttribute('aria-atomic', 'true');
    var row = document.createElement('div'); row.className = 'd-flex';
    var body = document.createElement('div'); body.className = 'toast-body d-flex align-items-center gap-2';
    var text = document.createElement('span'); text.textContent = message;
    body.append(svgIcon(type in ICONS ? type : 'info'), text);
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'btn-close me-2 m-auto';
    close.setAttribute('aria-label', 'Close');
    close.onclick = function () { dismissToast(t, true); };
    row.appendChild(body); row.appendChild(close); t.appendChild(row);
    t.classList.add('show');
    if (st.delay > 0) {
      // Fades after the delay; the bar shows the time left, and both pause while the mouse is over it
      var bar = document.createElement('div'); bar.className = 'toast-timer';
      bar.style.animationDuration = st.delay + 'ms';
      t.appendChild(bar);
      var left = st.delay, started = Date.now();
      var timer = setTimeout(function () { dismissToast(t); }, left);
      t.addEventListener('mouseenter', function () { clearTimeout(timer); left -= Date.now() - started; });
      t.addEventListener('mouseleave', function () { started = Date.now(); timer = setTimeout(function () { dismissToast(t); }, Math.max(left, 800)); });
    }
    toasts().appendChild(t);
  };

  /**
   * Removes a pop-up. Timed out: slides out to the right and the ones below move up.
   * Closed with × (byUser): just slides out to the right, then goes.
   */
  window.dismissToast = function (t, byUser) {
    if (!t || !t.isConnected || t.classList.contains('toast-leaving') || t.classList.contains('toast-closing')) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { t.remove(); return; }
    if (byUser) {
      t.classList.add('toast-closing');
      setTimeout(function () { t.remove(); }, 250);
      return;
    }
    t.style.maxHeight = t.scrollHeight + 'px';
    void t.offsetHeight;   // apply the starting height before animating it to 0
    t.classList.add('toast-leaving');
    setTimeout(function () { t.remove(); }, 320);
  };

  /** A × button that removes the pop-up it's in; onClose runs after. */
  function closeButton(t, dark, onClose) {
    var x = document.createElement('button');
    x.type = 'button';
    x.className = 'btn-close me-2 m-auto flex-shrink-0' + (dark ? '' : ' btn-close-white');
    x.setAttribute('aria-label', 'Close');
    x.onclick = function () { dismissToast(t, true); if (onClose) onClose(); };
    return x;
  }

  /**
   * progress(id, text, done): a blue pop-up while work runs, updated in place, with a bar along its bottom. done: how
   * far it's got, 0 to 1 (or [n, of]): the bar fills up; without it (how long isn't known) a piece slides along it.
   * progress(id, null) when it's finished.
   */
  window.progress = (function () {
    var open = {}, closed = {};
    return function (id, message, done) {
      var t = open[id];
      if (message === null || message === undefined) {   // work finished
        if (t) dismissToast(t);
        delete open[id]; delete closed[id];
        return;
      }
      if (closed[id]) return;   // you closed it: stay hidden until this piece of work finishes
      if (!t) {
        t = document.createElement('div');
        t.className = 'toast show shadow-sm bg-info-subtle text-info-emphasis border border-info-subtle';
        t.setAttribute('data-bs-theme', 'light');   // (as notify's)
        t.setAttribute('data-ui', done === undefined || done === null ? 'Notification: Progress' : 'Notification: Steps');   // (Template Overlay)
        t.setAttribute('role', 'status');
        t.setAttribute('aria-live', 'polite');
        var row = document.createElement('div'); row.className = 'd-flex';
        var body = document.createElement('div'); body.className = 'toast-body d-flex align-items-center gap-2';
        var text = document.createElement('span'); text.setAttribute('data-text', '');
        body.append(svgIcon('info'), text);   // like the other pop-ups: their icon, then the words
        row.append(body, closeButton(t, true, function () { delete open[id]; closed[id] = true; }));
        // the bar along the bottom, like the other pop-ups' time-left bar: filling up, or sliding while it isn't known how far
        var bar = document.createElement('div'); bar.className = 'toast-progress'; bar.setAttribute('role', 'progressbar');
        bar.setAttribute('data-bar', '');
        var fill = document.createElement('div'); fill.className = 'toast-progress-fill';
        bar.appendChild(fill);
        t.append(row, bar);
        toasts().appendChild(t);
        open[id] = t;
      }
      t.querySelector('[data-text]').textContent = message;
      var f = Array.isArray(done) ? (done[1] > 0 ? done[0] / done[1] : null) : done;
      var known = typeof f === 'number' && !isNaN(f);
      var barEl = t.querySelector('[data-bar]'), fillEl = barEl.querySelector('.toast-progress-fill');
      barEl.classList.toggle('toast-progress-unknown', !known);   // not known how far: a piece slides along it
      if (known) {
        var pct = Math.round(100 * Math.max(0, Math.min(1, f)));
        barEl.setAttribute('aria-valuenow', String(pct));
        fillEl.style.width = pct + '%';
      } else {
        barEl.removeAttribute('aria-valuenow');
        fillEl.style.width = '';
      }
    };
  })();

  // Restart needed: a green pop-up shown while Java code or config has changed since the app started.
  // It clears itself once the app has been restarted; × hides it until you next open a page.
  (function () {
    var shown = null, dismissed = false;
    function check() {
      window.App.getJson('/api/app/status').catch(function () { return null; }).then(function (st) {
        if (!st) return;
        if (st.restartNeeded && !shown && !dismissed) {
          shown = document.createElement('div');
          shown.className = 'toast show shadow-sm bg-success-subtle text-success-emphasis border border-success-subtle';
          shown.setAttribute('role', 'status');
          shown.setAttribute('aria-live', 'polite');
          var body = document.createElement('div');
          body.className = 'toast-body';
          var b = document.createElement('div'); b.className = 'fw-semibold mb-1 d-flex align-items-center gap-2';
          b.append(svgIcon('restart'), document.createTextNode('Restart needed to load new changes'));
          var t = document.createElement('div'); t.className = 'mb-1';
          t.textContent = 'In the terminal, stop the app (Ctrl+C) and run:';
          var c = document.createElement('code'); c.className = 'd-block bg-white text-dark border rounded px-2 py-1 mb-1';
          c.textContent = 'mvn clean spring-boot:run';
          var f = document.createElement('div'); f.className = 'small opacity-75';
          f.textContent = 'Changed: ' + st.changed.join(', ') + '. This clears once the app has restarted.';
          body.append(b, t, c, f);
          var row = document.createElement('div'); row.className = 'd-flex align-items-start';
          var x = closeButton(shown, true, function () { shown = null; dismissed = true; });
          x.classList.remove('m-auto'); x.classList.add('mt-2');
          row.append(body, x);
          shown.appendChild(row);
          toasts().prepend(shown);
        } else if (!st.restartNeeded && shown) {
          dismissToast(shown); shown = null;
          window.notify('App restarted with the latest changes.', 'success');
        }
      }).catch(function () { /* app stopped: keep the message until it's back */ });
    }
    document.addEventListener('DOMContentLoaded', function () {   // (its pop-up goes in the top bar's #toasts)
      check();
      setInterval(check, 15000);
    });
  })();


  function toasts() { return document.getElementById('toasts'); }
  window.svgIcon = svgIcon;
  window.closeButton = closeButton;

  // Highlight the menu item for the section you're in (e.g. Football on /football/match/...).
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.site-nav .nav-link').forEach(function (a) {
      var href = a.getAttribute('href');
      if (location.pathname === href || location.pathname.indexOf(href + '/') === 0) {
        a.classList.add('active');
        a.setAttribute('aria-current', 'page');
      }
    });
  });
})();
