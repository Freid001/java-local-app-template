// The UI kit, part: Buttons, links and blocks (info, success, warning, danger).
// Loaded after ui.js (the kit's core: UI.el, UI.define), as every part; ui.js lists the whole kit.
(function (UI) {
  var el = UI._core.el, fill = UI._core.fill, icon = UI._core.icon;
  // (the kit's pieces from its other parts, called as they're defined)
  function text() { return UI.text.apply(this, arguments); }
  // ---------------------------------------------------------------- buttons and links

  var KINDS = { theme: 'btn-theme', outline: 'btn-outline-theme', secondary: 'btn-outline-secondary', danger: 'btn-danger',
                info: 'btn-info-emphasis', success: 'btn-success-emphasis', warning: 'btn-warning-emphasis',
                'danger-block': 'btn-danger-emphasis' };
  /** A button. opts: {kind (theme), size ('sm' or normal), icon, title, onClick, disabled}. */
  function button(label, opts) {
    opts = opts || {};
    var b = el('button', 'btn ' + (KINDS[opts.kind || 'theme'] || KINDS.theme) + (opts.size === 'sm' ? ' btn-sm' : '') +
      (opts.icon ? ' d-inline-flex align-items-center gap-1' : ''));
    b.type = 'button';
    if (opts.icon) b.appendChild(icon(opts.icon));
    if (label) b.appendChild(document.createTextNode(label));
    if (opts.title) b.title = opts.title;
    if (opts.disabled) b.disabled = true;
    if (opts.onClick) b.addEventListener('click', function (e) {
      var r = opts.onClick(e);
      if (r && typeof r.then === 'function') busy(b, r);
    });
    return b;
  }
  /**
   * A button that's working: turned off, with a spinner in place of its icon (or in front of its label), until the
   * promise is done (whatever the outcome). Returns the promise.
   */
  function busy(b, promise) {
    if (b.disabled) return promise;
    b.disabled = true;
    b.setAttribute('aria-busy', 'true');
    var sp = el('span', 'spinner-border spinner-border-sm me-1 ui-busy');
    sp.setAttribute('aria-hidden', 'true');
    var icn = b.querySelector('svg');   // the spinner takes the icon's place while it works
    if (icn) icn.classList.add('d-none');
    b.prepend(sp);
    function done() {
      b.disabled = false;
      b.removeAttribute('aria-busy');
      sp.remove();
      if (icn) icn.classList.remove('d-none');
    }
    promise.then(done, done);
    return promise;
  }
  /** A small button that's just an icon (its title says what it does, also for screen readers). */
  function iconButton(name, title, onClick) {
    var b = el('button', 'btn btn-link p-0 ms-1 align-baseline text-muted icon-button');
    b.type = 'button';
    b.title = title;
    b.setAttribute('aria-label', title);
    b.appendChild(icon(name));
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }
  /** A link: grey and underlined. opts: {inBlock (a block's colour), external (opens a new tab), onClick}. */
  function link(text, href, opts) {
    opts = opts || {};
    var a = el('a', opts.inBlock ? 'alert-link' : 'link-secondary ui-link', text);
    a.href = href || '#';
    if (opts.external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    if (opts.onClick) a.addEventListener('click', function (e) { e.preventDefault(); opts.onClick(e); });
    return a;
  }

  // ---------------------------------------------------------------- messages

  /** A coloured block (info, success, warning or danger): its bold title, its points (or a sentence), a button inside. */
  function block(kind, title, points, button) {
    var box = el('div', 'alert alert-' + kind + ' px-3 py-2 mb-2 ui-block');   // (small text, wherever it is)
    box.setAttribute('data-bs-theme', 'light');   // the same colours in dark mode (Info Zone, Danger Zone...): clearer
    if (title) box.appendChild(el('div', 'fw-semibold mb-1 ui-title', title));
    if (Array.isArray(points)) {
      var ul = el('ul', 'mb-0 ps-3');
      points.forEach(function (t) {
        if (t && typeof t === 'object' && !Array.isArray(t)) {   // {text, points: [...], bold}: a point with points under it
          var li = el('li', t.bold ? 'fw-semibold' : null, t.text);
          var sub = el('ul', 'mb-0 ps-3');
          (t.points || []).forEach(function (x) { sub.appendChild(fill(el('li'), x)); });   // (text, or e.g. a link)
          li.appendChild(sub);
          ul.appendChild(li);
          return;
        }
        ul.appendChild(Array.isArray(t) ? el('li', 'fw-semibold', t[0]) : el('li', null, t));
      });
      box.appendChild(ul);
    } else if (points) {
      box.appendChild(typeof points === 'string' ? el('div', null, points) : points);
    }
    if (button) {
      button.classList.add('mt-2');   // inside the block, under its points
      box.appendChild(button);
    }
    return box;
  }


  UI.define({ block: block, busy: busy, button: button, iconButton: iconButton, link: link });
  // the kit's own pieces, as it uses them inside each other, name themselves too (Template Overlay)
  block = UI.block; button = UI.button; iconButton = UI.iconButton; link = UI.link;
})(window.UI);
