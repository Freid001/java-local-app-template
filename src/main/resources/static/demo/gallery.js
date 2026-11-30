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
  /** Pieces side by side, for a row of UI.rows. */
  function line(list) { var d = row(list); d.classList.remove('mb-2'); return d; }
  /** What each row is for: a short line above it (as in Pop-ups). */
  var NOTES = {
    'Toggle': 'Pick one of a few, side by side.', 'Sticky Toggle': 'Pick several: remembered next time.', 'On | Off': 'Turn one thing on or off.',
    'Tick tiles': 'Pick any of them, each with a note.', 'Choices': 'Pick one, with more about each.',
    'Text': 'Type something, with a button for it.', 'Hidden': 'A secret, like an API key.',
    'Money': 'A number, with £ in front.', 'Drop-down': 'Pick one of many.', 'Folder Picker': 'Pick a folder or file on this computer.', 'Search': 'Narrow a list as you type.',
    'Date': 'Pick a day.',
    'Styles': 'Main, secondary, cancel and delete.', 'Small': 'For toolbars: with an icon, busy, or turned off.',
    'Icon Button': 'Next to a title, for more about it.', 'Links': 'To a page, a new tab, or a pop-up.',
    'Badges': 'A word or two of status.', 'Chips': 'Tags you can remove.', 'Progress Bars': 'How much is used.',
    'Stat Tiles': 'One number that matters, and what it means.', 'Figures': 'Labels and values, in a box.',
    'Empty and Loading': 'Nothing there yet, or on its way.',
    'Basic': 'For most things.', 'Form': 'Add or edit a record.', 'Detailed': 'Everything about one record.', 'Confirmation': 'Asks before doing something.', 'Danger Confirmation': 'Asks before something that can\'t be undone.', 'Tooltip': 'A bit more, on hover.', 'Icons': 'The icons in the kit.'
  };
  /** Rows as on the Settings page (UI.rows): the name on the left; the piece on the right, its note under it. */
  function listed(rows) {
    return UI.rows(rows.map(function (r) { return [r[0], r[1], NOTES[r[0]]]; }));
  }
  /** Pieces as tiles in a grid (UI.grid), as Notifications: a dangerous one red, as its block would be. */
  function grid(rows) {
    return UI.grid(rows.map(function (r) {
      return { title: r[0], note: NOTES[r[0]], kind: /^Danger/.test(r[0]) ? 'danger' : null, buttons: r[1] };
    }), 14);
  }
  /** A small heading inside a section. */
  function sub(text) { return UI.heading(text); }
  /** A link that opens a pop-up (e.g. "what's this?"), not another page. */
  function popupLink(inBlock) {
    return UI.link('Opens Widget', '#', { inBlock: inBlock, onClick: function () {
      UI.modal({ title: 'Pop-up', body: UI.block('info', null, 'Opened from a link: for a little more detail without leaving the page.') });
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

  // ---------------------------------------------------------------- inputs
  var picked = el('span', 'text-muted small');
  var shown = el('span', 'text-muted small');
  section('Inputs', null, [
    listed([
      ['Toggle', UI.toggle('galleryPeriod', [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']], 'week', function () {})],
      ['Sticky Toggle', line([UI.multiToggle('galleryShow', [['pre', 'Upcoming'], ['live', 'Live'], ['done', 'Finished']], ['pre', 'live'],
        function (v) { shown.textContent = 'Showing: ' + (v.join(', ') || 'nothing'); }), shown])],
      ['On | Off', UI.onOff('galleryOnOff', false, function () {})],
      ['Tick tiles', line([UI.tiles('galleryExtras', [['a', 'Reminders', 'free'], ['b', 'Weekly summary', '1 call'], ['c', 'Backups']], ['a'],
        function (v) { picked.textContent = 'Picked: ' + (v.join(', ') || 'none'); }), picked])],
      ['Choices', [UI.choice('galleryPlace', 'a', 'Documents (recommended)', 'C:\\Users\\you\\Documents\\App\\app.db', true),
        UI.choice('galleryPlace', 'b', 'OneDrive (synced)', 'C:\\Users\\you\\OneDrive\\Documents\\App\\app.db', false, 'Existing data found: it will be used')]],
      ['Text', UI.text({ placeholder: 'Type something', buttons: [UI.button('Save', { size: 'sm' })] })],
      ['Hidden', UI.text({ value: 'abcd1234secret', mask: true, buttons: [UI.button('Remove', { size: 'sm', kind: 'outline' })] })],
      ['Money', UI.number({ value: 10, prefix: '£', min: 0, step: 1 })],
      ['Folder Picker', (function () {   // the app's own folder browser, as in Settings › Storage
        var input = el('input', 'form-control form-control-sm font-monospace');
        input.placeholder = 'Press Browse… to pick a folder';
        input.readOnly = true;
        var browse = UI.button('Browse…', { kind: 'outline', size: 'sm', onClick: function () {
          if (!window.FolderPicker) return;
          window.FolderPicker.pick(input.value).then(function (p) { if (p) input.value = p; });
        } });
        var group = el('div', 'input-group input-group-sm');
        group.append(input, browse);
        return group;
      })()],
      ['Drop-down', UI.select([['a', 'Option A'], ['b', 'Option B']], 'a')],
      ['Search', UI.search('Search records', function () {})],
      ['Date', UI.date('2026-11-30')]
    ])
  ], "UI.toggle(name, [[value, label]], current, onPick)  ·  UI.onOff(name, on, onPick)  ·  UI.tiles(name, [[value, label, note]], picked, onChange)  ·  " +
     "UI.choice(name, value, title, note, checked, badge)  ·  UI.text({ placeholder, mask, buttons })  ·  UI.number({ prefix: '£' })  ·  UI.select(options, value)  ·  " +
     "UI.search(placeholder, onInput)  ·  UI.date(value)");

  // ---------------------------------------------------------------- buttons (and links)
  section('Buttons', null, [
    listed([
      ['Styles', line([UI.button('Save'), UI.button('Edit', { kind: 'outline' }), UI.button('Cancel', { kind: 'secondary' }),
         UI.button('Delete', { kind: 'danger' })])],
      ['Small', line([UI.button('Refresh', { size: 'sm', icon: 'refresh', title: 'Click: busy for a moment',
           onClick: function () { return work(2000).then(function () { notify('Refreshed.', 'success'); }); } }),
         UI.button('Add', { size: 'sm', kind: 'outline', icon: 'plus' }),
         UI.button('Turned off', { size: 'sm', disabled: true })])],
      ['Icon Button', (function () {
        var t = el('div', 'fw-semibold');
        t.append(document.createTextNode('Usage'), UI.iconButton('info', 'What this is', function () {
          UI.modal({ title: 'Usage', body: UI.block('info', null, 'A little more about it: opened from the ⓘ next to its title.') });
        }));
        return t;
      })()],
      ['Links', line([UI.link('Opens Page', '/gallery'), UI.link('Opens New Tab', 'https://github.com', { external: true }),
         popupLink(false)])]
    ])
  ], "UI.button('Save', { kind: 'theme' | 'outline' | 'secondary' | 'danger', size: 'sm', icon, onClick: () => promise })  ·  " +
     "UI.busy(button, promise)  ·  UI.iconButton('info', title, onClick)  ·  UI.link(text, href, { external })");

  // ---------------------------------------------------------------- bits
  var stats = el('div', 'row g-2');
  [['Spent this month', '£239.85', '5 payments', null], ['Budget left', '£160.15', 'of £400', 'success'],
   ['Over budget', '2', 'categories', 'danger']].forEach(function (s) {
    var col = el('div', 'col-md-4');
    col.appendChild(UI.stat(s[0], s[1], s[2], s[3]));
    stats.appendChild(col);
  });
  section('Badges, Chips, Bars and More', null, [
    listed([
      ['Badges', line([UI.badge('Theme', 'theme'), UI.badge('Done', 'success'), UI.badge('Due soon', 'warning'), UI.badge('Overdue', 'danger'),
         UI.badge('New', 'info'), UI.badge('Draft', 'muted')])],
      ['Chips', line([UI.chip('Work', function () {}), UI.chip('Home', function () {}), UI.chip('Can\'t remove')])],
      ['Progress Bars', [UI.progressBar(40, 100, '40 of 100 calls used · 60 left', ['About 3 a day', 'At this rate']),
         UI.progressBar(80, 100, '80 of 100 used'), UI.progressBar(95, 100, '95 of 100 used')]],
      ['Stat Tiles', stats],
      ['Figures', UI.columns([UI.figures('This Month', [['Entries', 12], ['Per week', '3.0', ['Good', 'success']], ['Missed', 1]]),
         UI.figures('This Year', [['Entries', 140], ['Per week', '2.9', ['Good', 'success']]])])],
      ['Empty and Loading', line([UI.empty('No records yet', 'Add one to get started.', UI.button('Add Record', { size: 'sm', icon: 'plus' })), UI.loading()])],
      ['Tooltip', UI.tooltip(UI.badge('Hover me', 'info'), 'A tooltip:\nsays a bit more on hover')],
      ['Icons', line(['info', 'eye', 'eyeOff', 'x', 'plus', 'refresh', 'check', 'warning', 'search'].map(function (n) {
        var sp = el('span', 'd-inline-flex align-items-center gap-1 small text-muted');
        sp.append(UI.icon(n), document.createTextNode(n));
        return sp;
      }))]
    ])
  ], "UI.badge(text, kind)  ·  UI.chip(text, onRemove)  ·  UI.progressBar(used, limit, text, [right, tip])  ·  UI.stat(label, value, note, kind)  ·  " +
     "UI.figures(title, [[label, value, [badge, kind]]])  ·  UI.columns([boxes])  ·  UI.empty(title, text, button)  ·  UI.loading(text)  ·  " +
     "UI.tooltip(element, text)  ·  UI.icon(name)");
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
      [UI.button('Try It', { kind: 'info', size: 'sm', onClick: function () { notify('3 new records since yesterday.', 'info'); } }),
       UI.button('Try Progress', { kind: 'info', size: 'sm', title: 'How long isn\'t known: the bar slides', onClick: connecting }),
       UI.button('Try Steps', { kind: 'info', size: 'sm', title: 'How far it\'s got is known: the bar fills up in steps', onClick: importing })]],
    ['success', 'Success', [{ text: 'Use this for:', points: ['something that worked (saved, refreshed, imported)'] }, { text: 'Notification:', points: ['clears after 5 seconds'] }],
      [UI.button('Try It', { kind: 'success', size: 'sm', onClick: function () { notify('Saved.', 'success'); } })]],
    ['warning', 'Warning', [{ text: 'Use this for:', points: ['done, but with a problem worth knowing', 'something coming up (an allowance nearly used)'] },
      { text: 'Notification:', points: ['clears after 10 seconds'] }],
      [UI.button('Try It', { kind: 'warning', size: 'sm', onClick: function () { notify('Done, but 2 records were skipped.', 'warning'); } })]],
    ['danger', 'Danger', [{ text: 'Use this for:', points: ['something that failed (say what, and what to do)', 'before something that can\'t be undone'] },
      { text: 'Notification:', points: ['stays until closed'] }],
      [UI.button('Try It', { kind: 'danger-block', size: 'sm', onClick: function () { notify('Couldn\'t reach the server. Check your connection and try again.', 'danger'); } })]]
  ];
  var blocks = el('div', 'row g-2 mb-2');
  kinds.forEach(function (k) {
    var col = el('div', 'col-md-6');
    var buttons = buttonsRow(k[3]);
    // its links, in the block's colour, as the last point
    var points = k[2].concat([{ text: 'Links:', points: [UI.link('Opens Page', '/gallery', { inBlock: true }),
      UI.link('Opens New Tab', 'https://github.com', { inBlock: true, external: true }), popupLink(true)] }]);
    var blk = UI.block(k[0], k[1], points, buttons);
    // the buttons at the bottom of the block (blocks side by side are the same height), with room above them
    blk.classList.add('d-flex', 'flex-column');
    buttons.classList.replace('mt-2', 'mt-auto');
    buttons.classList.add('pt-3');
    // top right: the icon its notification has (as in the notifications top right of the page)
    var head = blk.firstElementChild;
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

  // ---------------------------------------------------------------- pop-ups
  section('Pop-ups', null, [
    grid([
      ['Basic', [UI.button('Try It', { kind: 'outline', size: 'sm', onClick: function () {
           UI.modal({ title: 'Basic', body: [UI.block('info', null, ['A block on top, then boxes side by side']),
             UI.boxes([UI.box('Included', ['First thing', 'Second thing']), UI.box('More', ['Another thing'], UI.link('Opens Page', '/gallery'))])] });
         } })]],
      ['Form', [UI.button('Try It', { kind: 'outline', size: 'sm', onClick: function () {
        var m, f = UI.form({ fields: [{ key: 'name', label: 'Name', required: true, placeholder: 'What it was' },
          { key: 'amount', label: 'Amount', type: 'money', required: true, placeholder: '0.00' }, { key: 'date', label: 'Date', type: 'date' },
          { key: 'category', label: 'Category', type: 'select', options: [['Home', 'Home'], ['Work', 'Work'], ['Food', 'Food']] }],
          values: { date: new Date().toISOString().slice(0, 10) }, saveLabel: 'Add Record',
          onCancel: function () { m.close(); },
          onSave: function (v) { return work(600).then(function () { m.close(); notify('Added ' + v.name + '.', 'success'); }); } });
        m = UI.modal({ title: 'Add Record', body: f, buttons: [] });
      } })]],
      ['Detailed', [UI.button('Try It', { kind: 'outline', size: 'sm', onClick: function () {
           UI.details({ title: 'Kitchen Renovation', subtitle: 'Home · Started March 2026',
             badges: [['On Track', 'success'], ['Due June', 'muted']],
             facts: [['Owner', 'You'], ['Budget', '£8,000'], ['Due', '30 Jun']],
             stats: [['Done', '60%', 'of tasks', 'success'], ['Spent', '£5,200', 'of £8,000'], ['Days Left', 42, 'until due']],
             tabs: [['This Month', [
               { title: 'Tasks', rows: [['Done', 12], ['Open', 5, ['Due Soon', 'warning']], ['Overdue', 1, ['Late', 'danger']]] },
               { title: 'Spending', rows: [['Materials', '£1,200'], ['Labour', '£800'], ['Total', '£2,000', ['Under Budget', 'success']]] },
               { title: 'Time', rows: [['Hours', 36], ['Per Week', 9]] }]],
               ['Overall', [{ title: 'Tasks', rows: [['Done', 30], ['Open', 20, ['On Track', 'success']]] }]]] });
         } })]],
      ['Confirmation', [UI.button('Try It', { kind: 'outline', size: 'sm', onClick: function () {
           UI.confirm({ title: 'Archive Records', block: ['Archives last year\'s records', 'Keeps this year\'s'], ok: 'Archive Records',
             boxes: [UI.box('Archives', ['Records before 2026']), UI.box('Keeps', ['This year\'s records', 'Your settings'])] })
             .then(function (yes) { notify(yes ? 'You said yes.' : 'Cancelled.', yes ? 'success' : 'info'); });
         } })]],
      ['Danger Confirmation', [UI.button('Try It', { kind: 'danger-block', size: 'sm', onClick: function () {
           UI.confirm({ title: 'Delete All Records', danger: true, block: ['Deletes every record', ['This can\'t be undone!', true]],
             ok: 'Delete All Records', typeToConfirm: 'DELETE' })
             .then(function (yes) { notify(yes ? 'Deleted (not really: it\'s the gallery).' : 'Cancelled.', yes ? 'warning' : 'info'); });
         } })]]
    ])
  ], "UI.modal({ title, body, buttons: [{ label, kind, onClick }] })  ·  " +
     "UI.confirm({ title, block, boxes, ok, danger, typeToConfirm }).then(yes => …)  ·  UI.box(title, items, link), UI.boxes([...])  ·  " +
     "UI.details({ title, subtitle, image | initials, badges, facts, stats, sections | tabs: [[label, [{ title, rows: [[label, value, [badge, kind]]] }]]] })");

  // ---------------------------------------------------------------- layout
  section('Cards', null, [
    (function () {
      var r = el('div', 'row g-2');
      var a = el('div', 'col-md-6'), b = el('div', 'col-md-6');
      // a made-up picture (a drawing in the page, so it shows without the internet)
      var picture = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 150">' +
        '<rect width="150" height="150" fill="#dfe7ee"/><circle cx="110" cy="40" r="16" fill="#f2c14e"/>' +
        '<path d="M0 150 L50 70 L90 125 L120 90 L150 150 Z" fill="#7a9e7e"/></svg>');
      a.appendChild(UI.card({ title: 'Card', image: [picture, 'Hills and a sun'], body: [UI.heading('Sub-heading'), el('div', null, 'Its content.'),
        UI.heading('Another Part'), el('div', null, 'More of its content.')] }));
      b.appendChild(UI.card({ title: 'Card With Tabs', tabs: [
        ['galleryTabA', 'First', [el('div', null, 'The first tab.')]],
        ['galleryTabB', 'Second', [el('div', null, 'The second tab.')]]
      ] }));
      var cc = el('div', 'col-md-6'), d = el('div', 'col-md-6');
      // a card with a table: sortable, with totals, and a search box in the header that narrows it as you type
      var found = UI.table({ sort: ['name', 'asc'], totals: true, columns: [
        { key: 'name', label: 'Name' }, { key: 'type', label: 'Type', render: function (v) { return UI.badge(v, 'muted'); } },
        { key: 'count', label: 'Count', align: 'end', total: true }], rows: [
        { name: 'Apples', type: 'Fruit', count: 12 }, { name: 'Carrots', type: 'Vegetable', count: 8 },
        { name: 'Cherries', type: 'Fruit', count: 30 }, { name: 'Leeks', type: 'Vegetable', count: 3 },
        { name: 'Oats', type: 'Grain', count: 5 }] });
      cc.appendChild(UI.card({ title: 'Card With Table', search: ['Search', found.find], body: [found],
        source: ['Example API', 'https://example.com'] }));
      // a card loading: clicking a tab loads it, the bar sliding (not known how long) or filling (in steps); Live
      // gets something new every few seconds, with the refresh bar filling until the next, until it's paused
      var loadCard, loadingNow = false;
      function load(steps) {
        return function (pane) {
          if (loadingNow) return;
          loadingNow = true;
          pane.textContent = 'Loading…';
          loadCard.loading(steps ? [0, steps] : undefined);
          var n = 0, t = setInterval(function () {
            n++;
            if (steps && n < steps) { loadCard.loading([n, steps]); return; }
            if (!steps && n < 4) return;
            clearInterval(t);
            loadCard.loading(false);
            loadingNow = false;
            pane.textContent = steps ? 'Loaded in ' + steps + ' steps.' : 'Loaded.';
            loadCard.updatedAt();
          }, 500);
        };
      }
      var EVERY = 6000, events = [
        { text: 'Record added', detail: 'Kitchen', initials: 'KR', kind: 'success', flash: true },
        { text: 'Reminder sent', detail: 'Weekly summary', kind: 'info' },
        { text: 'Backup finished', kind: 'theme' }, { text: 'Note changed', detail: 'Alex', initials: 'AM' },
        { text: 'Sync is slow', kind: 'warning' }, { text: 'Upload failed', detail: 'photo.jpg', kind: 'danger', flash: true }];
      var clock = function () { return new Date().toTimeString().slice(0, 5); };
      var feed = UI.timeline([{ time: '09:12', text: 'Backup finished', kind: 'theme' },
        { time: '09:05', text: 'Record added', detail: 'Garden', initials: 'GD', kind: 'success' }], { live: true });
      var liveTimer = null, sent = 0;
      var playButton = UI.headButton('play', 'Play', function () { liveTimer ? stopLive() : startLive(); });   // (whichever tab is open)
      function setPlay(on) { playButton.set(on ? 'pause' : 'play', on ? 'Pause' : 'Play'); }
      function startLive() {
        if (liveTimer) return;
        setPlay(true);
        feed.live(true);
        loadCard.nextRefresh(EVERY, 'galleryLoadLive');
        liveTimer = setInterval(function () {
          var e = events[sent++ % events.length];
          feed.add({ time: clock(), text: e.text, detail: e.detail, initials: e.initials, kind: e.kind, flash: e.flash });
          loadCard.bump('galleryLoadLive').updatedAt().nextRefresh(EVERY, 'galleryLoadLive');
          if (sent % 30 === 0) stopLive();   // (left running: pauses itself after a while)
        }, EVERY);
      }
      function stopLive() {
        clearInterval(liveTimer);
        liveTimer = null;
        setPlay(false);
        feed.live(false);
        loadCard.nextRefresh(false);
      }
      loadCard = UI.card({ title: 'Card Loading', updated: 'Updated 2 minutes ago', actions: [playButton], tabs: [
        ['galleryLoadA', 'Once', [el('div', null, 'Click a tab to load it.')], load()],
        ['galleryLoadB', 'Steps', [el('div', null, 'Click a tab to load it.')], load(5)],
        ['galleryLoadLive', 'Live', [feed], function () { if (!sent) startLive(); }]
      ] });
      d.appendChild(loadCard);
      var about = function (name) {
        return function () { UI.modal({ title: name, body: UI.block('info', null, ['What it\'s for, its plans, and getting a key.']) }); };
      };
      // a card with settings: Settings-style rows (the name on the left; the control, its note under it), and in its
      // footer the usage of the APIs they're about (each one's allowance, and what things cost)
      var sCol = el('div', 'col-md-6');
      sCol.appendChild(UI.card({ title: 'Card With Settings', body: [UI.rows([
        ['Sounds', UI.onOff('gallerySetSounds', true, function () {}), 'Plays a sound when something happens.'],
        ['Refresh', UI.toggle('gallerySetRefresh', [[1, '1 min'], [5, '5 min'], [15, '15 min'], [0, 'Off']], 5, function () {}), 'How often it updates.'],
        ['Show', UI.multiToggle('gallerySetShow', [['pre', 'Upcoming'], ['live', 'Live'], ['done', 'Finished']], ['pre', 'live']), 'What the list shows: remembered next time.'],
        ['Folder', (function () {
          var input = el('input', 'form-control form-control-sm font-monospace');
          input.readOnly = true;
          input.value = 'C:\\Users\\you\\Documents\\App';
          var group = el('div', 'input-group input-group-sm');
          group.append(input, UI.button('Browse…', { kind: 'outline', size: 'sm', onClick: function () {
            if (window.FolderPicker) window.FolderPicker.pick(input.value).then(function (p) { if (p) input.value = p; });
          } }));
          return group;
        })(), 'Where it keeps its data.']])],
        // its footer: what the settings above cost (as the betting app's Settings › APIs)
        footer: [UI.usages([
        { api: 'Example API Usage', info: about('Example API'), level: ['Low Usage', 'success', 'About 20 refreshes a day on your 100 calls'],
          costs: [['2 calls per list refresh'], ['1 call per detail refresh'], ['5 calls per live refresh (about 40 a day)', true]],
          used: 40, limit: 100, text: '40 of 100 calls used · 60 left · resets 00:00',
          right: ['12 more refreshes today', 'About 20 refreshes a day at these settings'] },
        { api: 'Other API Usage', info: about('Other API'), level: ['High Usage', 'danger', 'About 2 refreshes a month on your 10,000 credits'],
          costs: [['20 credits per list refresh'], ['300 credits per full refresh (about 4,000 a month)', true]],
          used: 9400, limit: 10000, text: '9,400 of 10,000 credits used · 600 left · resets on the 1st',
          right: ['2 more refreshes this month', 'About 2 refreshes a month at these settings'] }])] }));
      // a card with a grid: tiles as many to a row as fit, each with its name, a short status and its button
      var gridCol = el('div', 'col-md-6');
      var open = function (name) { return UI.button('Open', { kind: 'outline', size: 'sm', onClick: function () { notify('Opens ' + name + '.', 'info'); } }); };
      gridCol.appendChild(UI.card({ title: 'Card With Grid', body: [UI.grid([
        { title: 'Records', note: '128 saved', buttons: [open('Records')] },
        { title: 'Reminders', note: '3 due today', kind: 'warning', buttons: [open('Reminders')] },
        { title: 'Backups', note: 'Last one yesterday', buttons: [open('Backups')] },
        { title: 'Imports', note: 'None yet', buttons: [open('Imports')] }], 9)] }));
      var hCol = el('div', 'col-md-6');
      // a chart: spending per month, as bars or the trend as a line
      var months = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'], spent = [310, 280, 365, 240, 295, 230];
      var money0 = function (v) { return '£' + Math.round(v); };
      hCol.appendChild(UI.card({ title: 'Card With Chart', updated: 'Updated 2 minutes ago', tabs: [
        ['galleryChartBars', 'Bars', [UI.chart({ type: 'bar', title: 'Spending per month', labels: months, values: spent, format: money0 })]],
        ['galleryChartLine', 'Trend', [UI.chart({ type: 'line', title: 'Spending per month', labels: months, values: spent, format: money0 })]],
        ['galleryChartPie', 'Pie', [UI.chart({ type: 'pie', title: 'November by category', labels: ['Home', 'Food', 'Work', 'Other'],
          values: [120, 65, 30, 15], format: money0 })]]] }));
      r.append(a, b, cc, hCol, sCol, d, gridCol);
      return r;
    })()
  ]);

})();
