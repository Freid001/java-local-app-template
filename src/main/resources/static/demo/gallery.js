// Gallery (/gallery, templates/demo/gallery.html): every building block of the UI kit, live, in the theme picked. Each
// section is a card: what they're for, then the pieces (the calls that make them are next to each section here). The examples are made up and generic
// (notes, records, spending): the template knows nothing about any one app.
(function () {
  var el = UI.el, root = document.getElementById('gallery');
  if (!root) return;

  /** A section: a card with what it's for, then the pieces. */
  function section(title, note, pieces, code) {
    var body = [];
    if (note) body.push(el('div', 'text-muted mb-2', note));
    pieces.forEach(function (p) { body.push(p); });
    root.appendChild(UI.card({ title: title, body: body }));   // (code: what makes it, for reading here, not shown)
  }
  /** Pieces side by side, wrapping. */
  function row(list) {
    var d = el('div', 'd-flex flex-wrap align-items-center gap-2 mb-2');
    list.forEach(function (x) { d.appendChild(x); });
    return d;
  }
  /** A small heading inside a section. */
  function sub(text) { return el('div', 'fw-semibold mt-2 mb-1 gallery-sub', text); }   // (the first in a card: no space above)
  /** A link that opens a pop-up (e.g. "what's this?"), not another page. */
  function popupLink(inBlock) {
    return UI.link('Opens Widget', '#', { inBlock: inBlock, onClick: function () {
      UI.modal({ title: 'A Pop-up', body: UI.block('info', null, 'Opened from a link: for a little more detail without leaving the page.') });
    } });
  }
  /** Something that takes a while (a refresh, a save...): done after ms. */
  function work(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms || 1500); }); }

  // the title, and on its right the themes: pick one to see every piece in it (saved, as in Settings)
  var themeBar = el('div', 'btn-group btn-group-sm flex-wrap');
  themeBar.setAttribute('role', 'group');
  themeBar.setAttribute('aria-label', 'Theme');
  root.appendChild(UI.page('Gallery', [themeBar]));
  App.getJson('/api/settings').then(function (s) {
    (s.themes || []).forEach(function (t) {
      var input = el('input', 'btn-check');
      input.type = 'radio'; input.name = 'galleryTheme'; input.id = 'galleryTheme-' + t.key; input.checked = t.key === s.theme;
      input.addEventListener('change', function () {
        App.sendJson('/api/settings/theme?key=' + encodeURIComponent(t.key)).then(function () {
          var root = document.documentElement.style;   // the new colours straight away
          root.setProperty('--theme', t.color); root.setProperty('--theme-hover', t.hover); root.setProperty('--theme-rgb', t.rgb);
          root.setProperty('--theme-text', t.text); root.setProperty('--theme-text-rgb', t.textRgb); root.setProperty('--theme-ink', t.ink);
          root.setProperty('--theme-accent', t.accent || '#ffffff');
        }).catch(function (e) { notify(e.message, 'danger'); });
      });
      var label = el('label', 'btn btn-outline-theme text-nowrap d-inline-flex align-items-center gap-1');
      label.htmlFor = input.id;
      label.title = t.name;
      var sw = el('span');
      sw.style.cssText = 'display:inline-block;width:.75rem;height:.75rem;border-radius:.2rem;border:1px solid rgba(255,255,255,.6);' +
        'box-shadow:0 0 0 1px rgba(0,0,0,.2);background:' + t.color;
      label.append(sw, document.createTextNode(t.name));
      themeBar.append(input, label);
    });
  }).catch(function () { themeBar.remove(); });

  // ---------------------------------------------------------------- layout
  section('Cards', null, [
    (function () {
      var r = el('div', 'row g-2');
      var a = el('div', 'col-md-6'), b = el('div', 'col-md-6');
      a.appendChild(UI.card({ title: 'A card', body: [el('div', null, 'Its content.')],
        updated: 'Updated 2 minutes ago', source: ['Example API', 'https://example.com'] }));
      b.appendChild(UI.card({ title: 'A card with tabs', tabs: [
        ['galleryTabA', 'First', [el('div', null, 'The first tab.')]],
        ['galleryTabB', 'Second', [el('div', null, 'The second tab.')]]
      ], updated: 'Updated 2 minutes ago', source: ['Example API', 'https://example.com'] }));
      var cc = el('div', 'col-md-6'), d = el('div', 'col-md-6');
      // a card with a search box in its header: the table below narrows as you type
      var found = UI.table({ sort: ['name', 'asc'], columns: [
        { key: 'name', label: 'Name' }, { key: 'type', label: 'Type', render: function (v) { return UI.badge(v, 'muted'); } },
        { key: 'count', label: 'Count', align: 'end' }], rows: [
        { name: 'Apples', type: 'Fruit', count: 12 }, { name: 'Carrots', type: 'Vegetable', count: 8 },
        { name: 'Cherries', type: 'Fruit', count: 30 }, { name: 'Leeks', type: 'Vegetable', count: 3 },
        { name: 'Oats', type: 'Grain', count: 5 }] });
      cc.appendChild(UI.card({ title: 'A card with search', search: ['Search', found.find], body: [found] }));
      // a card with a loading bar: slides while loading, fills when it's known how far it's got
      var body = el('div', null, 'Its content.');
      var loadCard = UI.card({ title: 'A card loading', body: [body], updated: 'Updated 2 minutes ago' });
      function load(steps) {
        body.textContent = 'Loading…';
        loadCard.loading(steps ? [0, steps] : undefined);
        var n = 0;
        return new Promise(function (done) {
          var t = setInterval(function () {
            n++;
            if (steps && n < steps) { loadCard.loading([n, steps]); return; }
            if (!steps && n < 4) return;
            clearInterval(t);
            loadCard.loading(false);
            body.textContent = 'Its content, loaded.';
            done();
          }, 500);
        });
      }
      var loadRow = row([
        UI.button('Load', { size: 'sm', kind: 'outline', icon: 'refresh', onClick: function () { return load(); } }),
        UI.button('Load in Steps', { size: 'sm', kind: 'outline', onClick: function () { return load(5); } })
      ]);
      loadRow.className = loadRow.className.replace('mb-2', 'mt-2 mb-0');
      body.parentNode.appendChild(loadRow);
      d.appendChild(loadCard);
      r.append(a, b, cc, d);
      return r;
    })()
  ]);

  // ---------------------------------------------------------------- buttons and links
  section('Buttons and Links', null, [
    sub('Styles: main, secondary, cancel, delete'),
    row([UI.button('Save'), UI.button('Edit', { kind: 'outline' }), UI.button('Cancel', { kind: 'secondary' }),
         UI.button('Delete', { kind: 'danger' })]),
    sub('Small, with an icon, busy, turned off'),
    row([UI.button('Refresh', { size: 'sm', icon: 'refresh', title: 'Click: busy for a moment',
           onClick: function () { return work(2000).then(function () { notify('Refreshed.', 'success'); }); } }),
         UI.button('Add', { size: 'sm', kind: 'outline', icon: 'plus' }),
         UI.button('Turned off', { size: 'sm', disabled: true })]),
    sub('Icon button: next to a title, for more about it'),
    (function () {
      var t = el('div', 'fw-semibold');
      t.append(document.createTextNode('Usage'), UI.iconButton('info', 'What this is', function () {
        UI.modal({ title: 'Usage', body: UI.block('info', null, 'A little more about it: opened from the ⓘ next to its title.') });
      }));
      return t;
    })(),
    sub('Links'),
    row([UI.link('Opens Page', '/settings'), UI.link('Opens New Tab', 'https://github.com', { external: true }),
         popupLink(false)])
  ], "UI.button('Save', { kind: 'theme' | 'outline' | 'secondary' | 'danger', size: 'sm', icon, onClick: () => promise })  ·  " +
     "UI.busy(button, promise)  ·  UI.iconButton('info', title, onClick)  ·  UI.link(text, href, { external })");

  // ---------------------------------------------------------------- pop-ups
  var lines = [];
  for (var i = 1; i <= 30; i++) lines.push(el('p', 'mb-1', 'Line ' + i + ' of a long pop-up: it scrolls inside, the title and buttons stay put.'));
  section('Pop-ups', null, [
    row([UI.button('Normal', { kind: 'outline', onClick: function () {
           UI.modal({ title: 'Normal', body: [UI.block('info', null, ['A block on top, then boxes side by side']),
             UI.boxes([UI.box('Included', ['First thing', 'Second thing']), UI.box('More', ['Another thing'], UI.link('Opens Page', '/settings'))])] });
         } }),
         UI.button('Large', { kind: 'outline', onClick: function () { UI.modal({ title: 'Large', size: 'lg', body: lines }); } }),
         UI.button('Detailed', { kind: 'outline', onClick: function () {
           UI.details({ title: 'Alex Morgan', subtitle: 'Team A · Captain', badges: [['Active', 'success'], ['Member since 2021', 'muted']],
             facts: [['Age', 29], ['Role', 'Lead'], ['Number', 9]],
             stats: [['Score', '8.4', 'average', 'success'], ['Entries', 42, 'this year'], ['Streak', '6', 'weeks']],
             tabs: [['This year', [
               { title: 'Activity', rows: [['Entries', 42], ['Per week', '0.9', ['Good', 'success']], ['Longest streak', '6 weeks']] },
               { title: 'Results', rows: [['Completed', 38], ['Missed', 4, ['Low', 'muted']], ['Success rate', '90%', ['Excellent', 'success']]] },
               { title: 'Time', rows: [['Total', '63 h'], ['Average', '1.5 h']] }]],
               ['Last year', [{ title: 'Activity', rows: [['Entries', 31], ['Per week', '0.6', ['Fair', 'warning']]] }]]] });
         } }),
         UI.button('Confirmation', { kind: 'outline', onClick: function () {
           UI.confirm({ title: 'Archive Records', block: ['Archives last year\'s records', 'Keeps this year\'s'], ok: 'Archive Records',
             boxes: [UI.box('Archives', ['Records before 2026']), UI.box('Keeps', ['This year\'s records', 'Your settings'])] })
             .then(function (yes) { notify(yes ? 'You said yes.' : 'Cancelled.', yes ? 'success' : 'info'); });
         } }),
         UI.button('Danger Confirmation', { kind: 'danger', onClick: function () {
           UI.confirm({ title: 'Delete All Records', danger: true, block: ['Deletes every record', ['This can\'t be undone!', true]],
             ok: 'Delete All Records', typeToConfirm: 'DELETE' })
             .then(function (yes) { notify(yes ? 'Deleted (not really: it\'s the gallery).' : 'Cancelled.', yes ? 'warning' : 'info'); });
         } })])
  ], "UI.modal({ title, body, size: 'sm' | 'lg', buttons: [{ label, kind, onClick }] })  ·  " +
     "UI.confirm({ title, block, boxes, ok, danger, typeToConfirm }).then(yes => …)  ·  UI.box(title, items, link), UI.boxes([...])  ·  " +
     "UI.details({ title, subtitle, image | initials, badges, facts, stats, sections | tabs: [[label, [{ title, rows: [[label, value, [badge, kind]]] }]]] })");

  // ---------------------------------------------------------------- messages
  // each kind once: its block says when to use it (as a block on the page), and its buttons show its notifications
  function buttonsRow(list) { var d = el('div', 'd-flex flex-wrap align-items-center gap-2'); list.forEach(function (x) { d.appendChild(x); }); return d; }
  var importing = function () {
    var steps = 5, n = 0;
    progress('galleryBar', 'Importing… 0 of ' + steps, [0, steps]);
    return new Promise(function (resolve) {
      var timer = setInterval(function () {
        n++;
        progress('galleryBar', 'Importing… ' + n + ' of ' + steps, [n, steps]);
        if (n === steps) { clearInterval(timer); setTimeout(resolve, 400); }
      }, 700);
    }).then(function () { progress('galleryBar', null); notify('Imported 5 files.', 'success'); });
  };
  var connecting = function () {
    progress('gallerySpin', 'Connecting…');
    return work(2500).then(function () { progress('gallerySpin', null); notify('Connected.', 'success'); });
  };
  var kinds = [
    ['info', 'Info', [{ text: 'Use this for:', points: ['something good to know', 'something that takes a while (connecting, importing)'] },
      { text: 'Progress:', points: ['a bar along the bottom', 'sliding while it isn\'t known how long it\'ll take', 'filling up once it\'s known how far it\'s got'] }, { text: 'Notification:', points: ['clears after 5 seconds'] }],
      [UI.button('Show Notification', { kind: 'info', size: 'sm', onClick: function () { notify('3 new records since yesterday.', 'info'); } }),
       UI.button('Connect', { kind: 'info', size: 'sm', title: 'How long isn\'t known: the bar slides', onClick: connecting }),
       UI.button('Import', { kind: 'info', size: 'sm', title: 'How far it\'s got is known: the bar fills up', onClick: importing })]],
    ['success', 'Success', [{ text: 'Use this for:', points: ['something that worked (saved, refreshed, imported)'] }, { text: 'Notification:', points: ['clears after 5 seconds'] }],
      [UI.button('Show Notification', { kind: 'success', size: 'sm', onClick: function () { notify('Saved.', 'success'); } })]],
    ['warning', 'Warning', [{ text: 'Use this for:', points: ['done, but with a problem worth knowing', 'something coming up (an allowance nearly used)'] },
      { text: 'Notification:', points: ['clears after 10 seconds'] }],
      [UI.button('Show Notification', { kind: 'warning', size: 'sm', onClick: function () { notify('Done, but 2 records were skipped.', 'warning'); } })]],
    ['danger', 'Danger', [{ text: 'Use this for:', points: ['something that failed (say what, and what to do)', 'before something that can\'t be undone'] },
      { text: 'Notification:', points: ['stays until closed'] }],
      [UI.button('Show Notification', { kind: 'danger-block', size: 'sm', onClick: function () { notify('Couldn\'t reach the server. Check your connection and try again.', 'danger'); } })]]
  ];
  var blocks = el('div', 'row g-2 mb-2');
  kinds.forEach(function (k) {
    var col = el('div', 'col-md-6');
    var buttons = buttonsRow(k[3]);
    // its links, in the block's colour, as the last point
    var points = k[2].concat([{ text: 'Links:', points: [UI.link('Opens Page', '/settings', { inBlock: true }),
      UI.link('Opens New Tab', 'https://github.com', { inBlock: true, external: true }), popupLink(true)] }]);
    var blk = UI.block(k[0], k[1], points, buttons);
    // the buttons at the bottom of the block (blocks side by side are the same height), with room above them
    blk.classList.add('d-flex', 'flex-column');
    buttons.classList.replace('mt-2', 'mt-auto');
    buttons.classList.add('pt-3');
    // top right: the icon its notification has (as in the notifications top right of the page)
    var head = blk.firstChild;
    head.classList.add('d-flex', 'align-items-center', 'justify-content-between', 'gap-2');
    head.appendChild(svgIcon(k[0]));
    blk.classList.add('h-100', 'mb-0');
    col.appendChild(blk);
    blocks.appendChild(col);
  });
  section('Notifications', null, [
    blocks
  ], "UI.block('info' | 'success' | 'warning' | 'danger', title, points, button)  ·  notify(text, 'info' | 'success' | 'warning' | 'danger')  ·  " +
     "progress(id, text, [n, of]) … progress(id, null)  ·  button kinds inside a block: 'info' | 'success' | 'warning' | 'danger-block'  ·  " +
     "UI.link(text, href, { inBlock: true })");

  // ---------------------------------------------------------------- tables
  var money = function (v) { return '£' + Number(v).toFixed(2); };
  var spending = [
    { date: '2026-11-02', item: 'Groceries', category: 'Food', amount: 54.2 },
    { date: '2026-11-05', item: 'Train ticket', category: 'Travel', amount: 23.5 },
    { date: '2026-11-09', item: 'Cinema', category: 'Fun', amount: 12 },
    { date: '2026-11-12', item: 'Groceries', category: 'Food', amount: 61.75 },
    { date: '2026-11-20', item: 'Electricity', category: 'Bills', amount: 88.4 }
  ];
  section('Tables', null, [
    UI.table({ search: 'Search spending', totals: true, sort: ['date', 'asc'], rows: spending, columns: [
      { key: 'date', label: 'Date' }, { key: 'item', label: 'Item' },
      { key: 'category', label: 'Category', render: function (v) { return UI.badge(v, 'muted'); } },
      { key: 'amount', label: 'Amount', align: 'end', total: true, format: money }] }),
    sub('With nothing in it'),
    UI.table({ rows: [], empty: ['No records yet', 'Add one, or import a spreadsheet.'], columns: [{ key: 'item', label: 'Item' }] }),
    sub('Settings rows'),
    UI.rows([['Sounds', UI.onOff('gallerySounds', true, function () {}), 'Plays a sound when something happens.'],
             ['Refresh', UI.toggle('galleryRefresh', [[1, '1 min'], [5, '5 min'], [0, 'Off']], 5, function () {}), 'How often it updates.']])
  ], "UI.table({ columns: [{ key, label, align: 'end', format, render, total }], rows, search, totals, sort: [key, 'asc'], empty: [title, text] })  ·  " +
     "UI.rows([[label, control, note]])");

  // ---------------------------------------------------------------- inputs
  var picked = el('span', 'text-muted small ms-2');
  section('Inputs', null, [
    UI.rows([
      ['Toggle', UI.toggle('galleryPeriod', [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']], 'week', function () {})],
      ['On | Off', UI.onOff('galleryOnOff', false, function () {})],
      ['Tick tiles', [UI.tiles('galleryExtras', [['a', 'Reminders', 'free'], ['b', 'Weekly summary', '1 call'], ['c', 'Backups']], ['a'],
        function (v) { picked.textContent = 'Picked: ' + (v.join(', ') || 'none'); }), picked]],
      ['Choices', [UI.choice('galleryPlace', 'a', 'Documents (recommended)', 'C:\\Users\\you\\Documents\\App\\app.db', true),
        UI.choice('galleryPlace', 'b', 'OneDrive (synced)', 'C:\\Users\\you\\OneDrive\\Documents\\App\\app.db', false, 'Existing data found: it will be used')]],
      ['Text', UI.text({ placeholder: 'Type something', buttons: [UI.button('Save', { size: 'sm' })] })],
      ['Hidden', UI.text({ value: 'abcd1234secret', mask: true, buttons: [UI.button('Remove', { size: 'sm', kind: 'outline' })] }), 'Like an API key.'],
      ['Money', UI.number({ value: 10, prefix: '£', min: 0, step: 1 })],
      ['Drop-down', UI.select([['a', 'Option A'], ['b', 'Option B']], 'a')],
      ['Search', UI.search('Search records', function () {})],
      ['Date', UI.date('2026-11-30')]
    ])
  ], "UI.toggle(name, [[value, label]], current, onPick)  ·  UI.onOff(name, on, onPick)  ·  UI.tiles(name, [[value, label, note]], picked, onChange)  ·  " +
     "UI.choice(name, value, title, note, checked, badge)  ·  UI.text({ placeholder, mask, buttons })  ·  UI.number({ prefix: '£' })  ·  UI.select(options, value)  ·  " +
     "UI.search(placeholder, onInput)  ·  UI.date(value)");

  // ---------------------------------------------------------------- bits
  var stats = el('div', 'row g-2 mb-2');
  [['Spent this month', '£239.85', '5 payments', null], ['Budget left', '£160.15', 'of £400', 'success'],
   ['Over budget', '2', 'categories', 'danger']].forEach(function (s) {
    var col = el('div', 'col-md-4');
    col.appendChild(UI.stat(s[0], s[1], s[2], s[3]));
    stats.appendChild(col);
  });
  section('Badges, Chips, Bars and More', null, [
    sub('Badges'),
    row([UI.badge('Theme', 'theme'), UI.badge('Done', 'success'), UI.badge('Due soon', 'warning'), UI.badge('Overdue', 'danger'),
         UI.badge('New', 'info'), UI.badge('Draft', 'muted')]),
    sub('Chips'),
    row([UI.chip('Work', function () {}), UI.chip('Home', function () {}), UI.chip('Can\'t remove')]),
    sub('Progress bars'),
    UI.progressBar(40, 100, '40 of 100 calls used · 60 left', ['About 3 a day', 'At this rate']),
    UI.progressBar(80, 100, '80 of 100 used'),
    UI.progressBar(95, 100, '95 of 100 used'),
    sub('Stat tiles'), stats,
    sub('Figures (a box of them; details pop-ups pack several in columns)'),
    UI.columns([UI.figures('This month', [['Entries', 12], ['Per week', '3.0', ['Good', 'success']], ['Missed', 1]]),
                UI.figures('This year', [['Entries', 140], ['Per week', '2.9', ['Good', 'success']]])]),
    sub('Empty and loading'),
    row([UI.empty('No records yet', 'Add one to get started.', UI.button('Add Record', { size: 'sm', icon: 'plus' })), UI.loading()]),
    sub('Tooltip'), UI.tooltip(UI.badge('Hover me', 'info'), 'A tooltip:\nsays a bit more on hover'),
    sub('Icons'),
    row(['info', 'eye', 'eyeOff', 'x', 'plus', 'refresh', 'check', 'warning', 'search'].map(function (n) {
      var s = el('span', 'd-inline-flex align-items-center gap-1 small text-muted');
      s.append(UI.icon(n), document.createTextNode(n));
      return s;
    }))
  ], "UI.badge(text, kind)  ·  UI.chip(text, onRemove)  ·  UI.progressBar(used, limit, text, [right, tip])  ·  UI.stat(label, value, note, kind)  ·  " +
     "UI.figures(title, [[label, value, [badge, kind]]])  ·  UI.columns([boxes])  ·  UI.empty(title, text, button)  ·  UI.loading(text)  ·  " +
     "UI.tooltip(element, text)  ·  UI.icon(name)");
})();
