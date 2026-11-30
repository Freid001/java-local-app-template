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

test('Setup: each step a card from the templates: its title, "Step n of N" on the right, Back and Next (or Finish) in its footer', () => {
  const html = '<section class="setup-step" data-step="1" data-title="General" data-total="3"><p>Welcome</p></section>' +
    '<section class="setup-step" data-step="2" data-title="Storage" data-total="3" data-saves><div id="storage"></div></section>' +
    '<section class="setup-step" data-step="3" data-title="API Keys" data-total="3"><div id="keys"></div></section>';
  const w = load(['ui.js', 'cards.js', 'setup.js'], { html });
  const cards = w.document.querySelectorAll('.setup-step');
  assert.deepStrictEqual(cards.map(c => c.querySelector('.card-header .ui-title').textContent), ['General', 'Storage', 'API Keys']);
  assert.deepStrictEqual(cards.map(c => c.querySelector('.card-header .text-muted').textContent), ['Step 1 of 3', 'Step 2 of 3', 'Step 3 of 3']);
  const buttons = c => c.querySelector('.card-footer').querySelectorAll('button').map(b => b.textContent.trim());
  assert.deepStrictEqual(cards.map(buttons), [['Next'], ['Back', 'Next'], ['Back', 'Finish']]);
  assert.ok(cards[1].querySelector('[data-save-storage]'), 'Storage\'s Next saves first');
  assert.strictEqual(w.document.getElementById('setupFinish').disabled, true, 'Finish: on once set up');
  assert.ok(cards[0].querySelector('.card-body p'), 'the server\'s content, inside');
  assert.ok(w.document.getElementById('storage') && w.document.getElementById('keys'), 'settings.js still finds its boxes');
  assert.deepStrictEqual(cards.map(c => c.classList.contains('d-none')), [false, true, true], 'one step at a time');
});
