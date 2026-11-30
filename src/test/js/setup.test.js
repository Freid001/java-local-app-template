// Setup's steps (static/core/js/setup.js): one at a time; Next on Storage saves first; Finish goes to the app's home.
const test = require('node:test');
const assert = require('node:assert');
const { load, settle } = require('./load-scripts');

function steps(lastSaves) {
  return '<div class="setup-step" data-step="1"><button data-next id="n1"></button></div>' +
    '<div class="setup-step d-none" data-step="2"><button data-back id="b2"></button>' +
    (lastSaves ? '<button id="setupFinish" data-save-storage></button>' : '<button data-next data-save-storage id="n2"></button>') + '</div>' +
    (lastSaves ? '' : '<div class="setup-step d-none" data-step="3"><button data-back id="b3"></button><button id="setupFinish" disabled></button></div>');
}

test('Setup: one step at a time; Next on Storage saves it first; Finish once set up goes to the app\'s home', async () => {
  const w = load(['setup.js'], { html: steps(false) });
  w.APP = { home: '/notes' };
  const step = () => w.document.querySelectorAll('.setup-step').findIndex(c => !c.classList.contains('d-none')) + 1;
  assert.strictEqual(step(), 1);
  w.document.getElementById('n1').click();
  assert.strictEqual(step(), 2);
  let saved = 0;
  w.setupSaveStorage = () => { saved++; return Promise.resolve(); };
  w.document.getElementById('n2').click();
  await settle();
  assert.strictEqual(saved, 1);
  assert.strictEqual(step(), 3);
  assert.strictEqual(w.document.getElementById('setupFinish').disabled, true);
  w.setupState({ ready: true });
  assert.strictEqual(w.document.getElementById('setupFinish').disabled, false);
  w.document.getElementById('setupFinish').click();
  assert.strictEqual(w.location.href, '/notes');
  w.document.getElementById('b3').click();
  assert.strictEqual(step(), 2);
});

test('Setup: when Storage is the last step (no API keys), Finish saves it and then goes home', async () => {
  const w = load(['setup.js'], { html: steps(true) });
  w.APP = { home: '/home' };
  w.setupState({ ready: false });
  const finish = w.document.getElementById('setupFinish');
  assert.strictEqual(finish.disabled, false, 'it saves first, so it is on');
  w.setupSaveStorage = () => Promise.resolve();
  finish.click();
  await settle();
  assert.strictEqual(w.location.href, '/home');
});
