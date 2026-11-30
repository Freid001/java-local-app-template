// The Setup page (templates/core/setup.html): its steps, one at a time (General, Storage, API Keys if the app needs
// any, then the app's own), each a card from the templates (Cards.basic with Footers.steps). settings.js draws the template's steps and calls window.setupState({chosen, ready}) when
// the storage or keys change; Finish is on once the app's set up, and goes to the app's home.
(function () {
  var step = 1, state = { chosen: false, ready: false };
  var $ = function (id) { return document.getElementById(id); };
  var count = document.querySelectorAll('.setup-step').length;

  // each step's content (from the server) as a card from the templates: Cards.basic (its title, "Step n of N" on the
  // right) with Footers.steps (Back, then Next or Finish; data-saves: it saves where to keep the data first)
  if (window.Cards) {
    Array.prototype.slice.call(document.querySelectorAll('section.setup-step')).forEach(function (sec) {
      var n = +sec.getAttribute('data-step'), total = +sec.getAttribute('data-total') || count, saves = sec.hasAttribute('data-saves');
      var body = Array.prototype.slice.call(sec.childNodes);
      var card = Cards.basic({ title: sec.getAttribute('data-title'), note: 'Step ' + n + ' of ' + total, body: body,
        footer: Footers.steps({ back: n > 1, last: n === total, saves: saves }) });
      card.classList.add('setup-step');
      card.setAttribute('data-step', String(n));
      sec.replaceWith(card);
    });
  }

  /** Shows step n's card (each says "Step n of N" in its header). */
  function show(n) {
    step = Math.max(1, Math.min(count, n));
    document.querySelectorAll('.setup-step').forEach(function (c) { c.classList.toggle('d-none', +c.getAttribute('data-step') !== step); });
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('[data-next]').forEach(function (b) {
    b.addEventListener('click', function () {
      // Storage: Next saves the location first (no separate Save), then goes on
      if (b.hasAttribute('data-save-storage') && window.setupSaveStorage) {
        b.disabled = true;
        window.setupSaveStorage().then(function () { show(step + 1); }, function () {})
          .then(function () { b.disabled = false; });
        return;
      }
      show(step + 1);
    });
  });
  document.querySelectorAll('[data-back]').forEach(function (b) { b.addEventListener('click', function () { show(step - 1); }); });

  var finish = $('setupFinish');
  var savesFirst = finish.hasAttribute('data-save-storage');   // Storage is the last step: Finish saves it, then goes
  /** From settings.js: Finish is on once the app's set up (or, on the Storage step, always: it saves first). */
  window.setupState = function (s) {
    if (s.chosen !== undefined) state.chosen = s.chosen;
    if (s.ready !== undefined) state.ready = s.ready;
    if (savesFirst) return;
    finish.disabled = !state.ready;
    finish.title = state.ready ? '' : 'Finish the steps first';
  };
  function home() { location.href = (window.APP || {}).home || '/'; }
  finish.addEventListener('click', function () {
    if (!savesFirst) { home(); return; }
    finish.disabled = true;
    window.setupSaveStorage().then(home, function () { finish.disabled = false; });
  });
  show(1);
})();
