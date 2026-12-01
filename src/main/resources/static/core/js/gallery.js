// The template's two pages of what it gives every app (hidden: reached from Settings → Template Overlay; the demo app
// has them in its menu), live in the theme picked, each section with a Code tab showing the call that makes each one:
//   Components (/ui/components, templates/core/components.html): the small pieces: inputs, buttons, badges, chips, bars…
//   Templates (/ui/templates, templates/core/templates.html): what's built from them: notifications, pop-ups, cards and
//   card footers.
// Every section and example has an id (section-cards, ex-card-table...): the overlay's labels open the page at
// the example they name, which is brought into view and outlined for a moment.
// The examples are made up and generic (records, items): the template knows nothing about any one app.
(function () {
  var el = UI.el, root = document.getElementById('templates') || document.getElementById('components');
  if (!root) return;
  /** Whether this is that page (components or templates). */
  var on = function (page) { return root.id === page; };
  /** An example's id from its name: "Card Table" → ex-card-table (the overlay links to it). */
  var slug = function (name) { return String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  var exId = function (name) { return 'ex-' + slug(name); };

  /** What each row is for: a short line above it (as in Pop-ups). */
  var NOTES = {
    'Table': 'Rows and columns: sort, search, totals, pages.', 'Chart': 'Bars, a line or a pie, with hover.',
    'Timeline': 'What\'s happened, newest first.', 'Usage': 'An API\'s allowance, and what\'s left.',
    'Blocks': 'Info, success, warning or danger: a title and its points.', 'Boxes': 'Plain boxes side by side, a title and points.',
    'Rows': 'A name, its control and a note under it (as in Settings).', 'Tiles in a Grid': 'Boxes side by side, as many to a row as fit.',
    'Carousel': 'One at a time, the next every few seconds.', 'Form': 'Its fields checked on Save, then saved.',
    'Sub-headings and Text': 'A Card\'s parts: a sub-heading (Heading) and its content (Text).',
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
    'Basic': 'For most things.', 'Form': 'Add or edit a record.', 'Profile': 'Everything about one person or thing.', 'Folder Picker': 'Pick a folder or a .db file on this computer.', 'Details': 'One record\'s facts.', 'Confirmation': 'Asks before doing something.', 'Danger Confirmation': 'Asks before something that can\'t be undone.', 'Tooltip': 'A bit more, on hover.', 'Icons': 'The icons in the kit.'
  };
  /** Pieces as tiles in a grid (UI.grid), as Notifications: a dangerous one red, as its block would be. */
  function grid(rows) {
    return rows.map(function (r) {
      return { title: r[0], note: NOTES[r[0]], kind: /^Danger/.test(r[0]) ? 'danger' : null, buttons: r[1] };
    });
  }
  /** A section of rows (as Settings: the name, the piece, its note under it), and a Code tab with each one's call. */
  function rowsSection(title, rows) {
    var list = UI.rows(rows.map(function (r) { return [r[0], r[1](), NOTES[r[0]]]; }));
    Array.prototype.forEach.call(list.querySelector('tbody').children, function (tr, i) { tr.id = exId(rows[i][0]); });
    tabbed(title, [list], rows);
  }
  /** A link that opens a pop-up (e.g. "what's this?"), not another page. */
  function popupLink(inBlock) {
    return UI.link('Opens Widget', '#', { inBlock: inBlock, onClick: function () {
      UI.modal({ title: 'Pop-up', body: UI.block('info', null, 'Opened from a link: for a little more detail without leaving the page.') });
    } });
  }
  /** Something that takes a while (a refresh, a save...): done after ms. */
  function work(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms || 1500); }); }

  // the title, and on its right Theme: a pop-up with the theme and the mode, as in Settings (saved), to see every piece
  // in each
  var settings = null;
  App.getJson('/api/settings').then(function (x) { settings = x; }).catch(function () { themeButton.classList.add('d-none'); });
  var themeButton = UI.button('Theme', { kind: 'outline', size: 'sm', onClick: function () { if (settings) themePopUp(settings); } });
  root.appendChild(UI.page(on('components') ? 'Components' : 'Templates', [themeButton]));
  function themePopUp(s) {
    var themes = el('div', 'btn-group btn-group-sm flex-wrap');
    themes.setAttribute('role', 'group');
    themes.setAttribute('aria-label', 'Theme');
    (s.themes || []).forEach(function (t) {
      var input = el('input', 'btn-check');
      input.type = 'radio'; input.name = 'galleryTheme'; input.id = 'galleryTheme-' + t.key; input.checked = t.key === s.theme;
      input.addEventListener('change', function () {
        App.sendJson('/api/settings/theme?key=' + encodeURIComponent(t.key)).then(function () {
          s.theme = t.key;
          var root = document.documentElement.style;   // the new colours straight away
          root.setProperty('--theme', t.color); root.setProperty('--theme-hover', t.hover); root.setProperty('--theme-rgb', t.rgb);
          root.setProperty('--theme-text', t.text); root.setProperty('--theme-text-rgb', t.textRgb); root.setProperty('--theme-ink', t.ink); document.documentElement.setAttribute('data-theme', t.key);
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
      themes.append(input, label);
    });
    var mode = UI.toggle('galleryMode', [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Auto']], s.mode || 'auto', function (m) {
      s.mode = m;
      if (window.applyMode) window.applyMode(m);
      App.sendJson('/api/settings/mode?key=' + encodeURIComponent(m)).catch(function (e) { notify(e.message, 'danger'); });
    });
    UI.modal({ title: 'Theme', size: 'lg', body: UI.rows([['Theme', themes, 'The colours of the top bar, headers and buttons.'],
      ['Mode', mode, 'Light or dark pages. Auto follows your computer\'s setting.']]),
      note: 'Saved, as in Settings: every page uses it.' });
  }

  // ---------------------------------------------------------------- what this page is
  if (on('components')) {
    // Bootstrap's version, as the page has it (its script is loaded deferred: read once the page is ready)
    var about = UI.block('info', 'About Components', [
      'The small pieces every page is built from, on Bootstrap 5 (included with the app: it works without the internet).',
      'Most are a Bootstrap piece made one way: in the theme\'s colours, a set size, one call to make it (UI.toggle, UI.table…).',
      'Some add their own behaviour: tables (sort, search, pages), charts, the carousel, the timeline, the folder picker, forms, usage bars.',
      'Templates (the Templates page) put them together: cards, pop-ups, footers and notifications.'],
      UI.link('Bootstrap\'s own pages', 'https://getbootstrap.com/docs/5.3/getting-started/introduction/', { external: true, inBlock: true }));
    root.appendChild(about);
    document.addEventListener('DOMContentLoaded', function () {
      var bs = window.bootstrap && (bootstrap.Modal || bootstrap.Tooltip), first = about.querySelector('li');
      if (bs && bs.VERSION && first) first.textContent = first.textContent.replace('Bootstrap 5', 'Bootstrap ' + bs.VERSION);
    });
  } else {
    root.appendChild(UI.block('info', 'About Templates', [
      'A template is a frame with its layout decided: a card\'s title, tabs, body and footer; a pop-up\'s buttons in its footer; a notification\'s steps.',
      'Each is made of components (the Components page), and an app gives it only its own content: a few lines for a whole card.',
      'Each looks and behaves the same in every app built on this one. Template Overlay (Settings) shows which is used where.']));
  }

  // ---------------------------------------------------------------- the templates this app uses
  // Count: each of the app's pages (the top bar's links) opened out of sight, and the templates on it counted
  if (on('templates')) (function () {
    var out = el('div');
    out.appendChild(UI.empty('Not counted yet', 'Count opens each of the app\'s pages out of sight and counts the templates on them.'));
    var card = Cards.basic({ title: 'Used in This App', body: out,
      actions: [UI.button('Count', { size: 'sm', onClick: function () { count(); } })] });
    root.appendChild(card);
    function pages() {
      return Array.prototype.slice.call(document.querySelectorAll('.site-nav a.nav-link[href]'))
        .map(function (a) { return [a.textContent.trim(), a.getAttribute('href')]; })
        .filter(function (p) { return p[1] && p[1].charAt(0) === '/' && !/^\/ui\//.test(p[1]); });
    }
    function look(page) {   // one page, opened out of sight: its templates, once it's built
      return new Promise(function (resolve) {
        var f = el('iframe');
        f.style.cssText = 'position:absolute;left:-10000px;top:0;width:1200px;height:900px;visibility:hidden';
        f.src = page[1];
        var done = function (names) { f.remove(); resolve({ page: page[0], names: names }); };
        f.onload = function () {
          setTimeout(function () {   // (its scripts fill it in)
            try {
              var w = f.contentWindow, I = w.Inspect;
              done(Array.prototype.slice.call(w.document.querySelectorAll('[data-ui]'))
                .filter(function (n) { return I && I.isTemplate(n); }).map(function (n) { return I.nameOf(n); }));
            } catch (e) { done([]); }
          }, 2500);
        };
        document.body.appendChild(f);
      });
    }
    function count() {
      var list = pages();
      card.loading([0, list.length]);
      var found = [], i = 0;
      (function next() {
        if (i >= list.length) return show(found, list.length);
        look(list[i]).then(function (r) { found.push(r); i++; card.loading([i, list.length]); next(); });
      })();
    }
    function show(found, pageCount) {
      card.loading(false);
      var by = {};
      found.forEach(function (r) {
        r.names.forEach(function (n) {
          var x = by[n] || (by[n] = { name: n, times: 0, pages: [] });
          x.times++;
          if (x.pages.indexOf(r.page) < 0) x.pages.push(r.page);
        });
      });
      var rows = Object.keys(by).map(function (k) { by[k].where = by[k].pages.join(', '); return by[k]; });
      out.replaceChildren(rows.length ? UI.table({ sort: ['times', 'desc'], rows: rows, columns: [
          { key: 'name', label: 'Template', render: function (v) { return UI.link(v, Inspect.linkOf(v)); } },
          { key: 'times', label: 'Used', align: 'end' }, { key: 'where', label: 'Pages' }] })
        : UI.empty('None found', 'The pages didn\'t load, or use no templates yet.'));
      card.updatedAt();
      card.querySelector('.ui-title').textContent = 'Used in This App · ' + rows.length + ' templates on ' + pageCount + ' pages';
    }
  })();

  // each row: its name, and the call that makes it (the Visual tab draws it, the Code tab shows it)
  // ---------------------------------------------------------------- components, a section each kind (as Card Inputs' tabs)
  if (on('components')) rowsSection('Toggles', [
    ['Toggle', function () {
      return UI.toggle('galleryPeriod', [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']], 'week', function (v) {});
    }],
    ['Sticky Toggle', function () {
      var shown = UI.el('span', 'text-muted small');
      return UI.inline([UI.multiToggle('galleryShow', [['pre', 'Upcoming'], ['live', 'Live'], ['done', 'Finished']], ['pre', 'live'],
        function (v) { shown.textContent = 'Showing: ' + (v.join(', ') || 'nothing'); }), shown]);
    }],
    ['On | Off', function () { return UI.onOff('galleryOnOff', false, function (on) {}); }]
  ]);
  if (on('components')) rowsSection('Pickers', [
    ['Tick tiles', function () {
      var picked = UI.el('span', 'text-muted small');
      return UI.inline([UI.tiles('galleryExtras', [['a', 'Reminders', 'free'], ['b', 'Weekly summary', '1 call'], ['c', 'Backups']], ['a'],
        function (v) { picked.textContent = 'Picked: ' + (v.join(', ') || 'none'); }), picked]);
    }],
    ['Drop-down', function () { return UI.select([['a', 'Option A'], ['b', 'Option B']], 'a'); }],
    ['Choices', function () {
      return [UI.choice('galleryPlace', 'a', 'Documents (recommended)', 'C:\\Users\\you\\Documents\\App\\app.db', true),
        UI.choice('galleryPlace', 'b', 'OneDrive (synced)', 'C:\\Users\\you\\OneDrive\\Documents\\App\\app.db', false, 'Existing data found: it will be used')];
    }]
  ]);
  if (on('components')) rowsSection('Inputs', [
    ['Text', function () { return UI.text({ placeholder: 'Type something', buttons: [UI.button('Save', { size: 'sm' })] }); }],
    ['Hidden', function () { return UI.text({ value: 'abcd1234secret', mask: true, buttons: [UI.button('Remove', { size: 'sm', kind: 'outline' })] }); }],
    ['Money', function () { return UI.number({ value: 10, prefix: '£', min: 0, step: 1 }); }],
    ['Date', function () { return UI.date('2026-11-30'); }],
    ['Search', function () { return UI.search('Search records', function (text) {}); }],
    ['Folder Picker', function () { return UI.pathPicker({ placeholder: 'Press Browse… to pick a folder' }); }],   // (as Settings › Storage)
  ]);
  if (on('components')) rowsSection('Forms', [
    ['Rows', function () {   // Settings-style rows: a name, the control, a note (what Card Inputs and a Form are made of)
      return UI.rows([['Sounds', UI.onOff('galleryRowsSounds', true, function () {}), 'Plays a sound.'], ['Name', UI.text({ placeholder: 'Its name' })]]);
    }],
    ['Form', function () {   // fields checked on Save, then saved (in a card, or a pop-up: Pop-ups › Form)
      return UI.form({ saveLabel: 'Save', fields: [{ key: 'name', label: 'Name', required: true, placeholder: 'Its name' }],
        onSave: function (v) { return work(400).then(function () { notify('Saved ' + v.name + '.', 'success'); }); } });
    }]
  ]);
  if (on('components')) rowsSection('Buttons', [
    ['Styles', function () {
      return UI.inline([UI.button('Save'), UI.button('Edit', { kind: 'outline' }), UI.button('Cancel', { kind: 'secondary' }),
        UI.button('Delete', { kind: 'danger' })]);
    }],
    ['Small', function () {
      return UI.inline([UI.button('Refresh', { size: 'sm', icon: 'refresh', title: 'Click: busy for a moment',
          onClick: function () { return work(2000).then(function () { notify('Refreshed.', 'success'); }); } }),
        UI.button('Add', { size: 'sm', kind: 'outline', icon: 'plus' }), UI.button('Turned off', { size: 'sm', disabled: true })]);
    }],
    ['Icon Button', function () {
      var title = UI.el('div', 'fw-semibold', 'Usage');
      title.appendChild(UI.iconButton('info', 'What this is', function () {
        UI.modal({ title: 'Usage', body: UI.block('info', null, 'A little more about it: opened from the ⓘ next to its title.') });
      }));
      return title;
    }],
    ['Links', function () {
      return UI.inline([UI.link('Opens Page', '/ui/templates'), UI.link('Opens New Tab', 'https://github.com', { external: true }),
        UI.link('Opens Widget', '#', { onClick: function () { UI.modal({ title: 'Pop-up', body: UI.block('info', null, 'Opened from a link.') }); } })]);
    }]
  ]);
  if (on('components')) rowsSection('Text', [
    ['Sub-headings and Text', function () {   // a Card's parts: a Heading and its Text
      return [UI.heading('Sub-heading'), UI.para('Its content.'), UI.heading('Another Part'), UI.para('More of its content.')];
    }]
  ]);
  if (on('components')) rowsSection('Blocks', [
    ['Blocks', function () {   // coloured boxes with a title and points: what the Info and Danger Zones are made of
      return UI.columns([UI.block('info', 'Info', ['Good to know before changing the settings above.']),
        UI.block('success', 'Success', ['Saved, and backed up.']), UI.block('warning', 'Warning', ['3 records need a look.']),
        UI.block('danger', 'Danger', ['Deletes every record', ['This can\'t be undone!', true]])]);
    }],
    ['Boxes', function () {   // plain boxes side by side (a Confirmation pop-up's: what it does and what it keeps)
      return UI.boxes([UI.box('Archives', ['Records before 2026']), UI.box('Keeps', ['This year\'s records', 'Your settings'])]);
    }]
  ]);
  if (on('components')) rowsSection('Tiles', [
    ['Stat Tiles', function () {
      return UI.grid([UI.stat('Records', '128', 'this month'), UI.stat('Done', '96', 'of 128', 'success'), UI.stat('Overdue', '2', 'need a look', 'danger')], 9);
    }],
    ['Figures', function () {
      return UI.columns([UI.figures('This Month', [['Entries', 12], ['Per week', '3.0', ['Good', 'success']], ['Missed', 1]]),
        UI.figures('This Year', [['Entries', 140], ['Per week', '2.9', ['Good', 'success']]])]);
    }],
    ['Tiles in a Grid', function () {   // what Card Grid's made of
      return UI.grid([UI.tile({ title: 'Records', note: '128 saved' }), UI.tile({ title: 'Sync', note: 'Syncing now', kind: 'info' })], 9);
    }],
    ['Carousel', function () {   // the same tiles, one at a time (Card Grid's other view)
      return UI.carousel([{ title: 'Records', note: '128 saved' }, { title: 'Sync', note: 'Syncing now', kind: 'info' }]);
    }]
  ]);
  if (on('components')) rowsSection('Data', [
    ['Table', function () {   // click a heading to sort; search, totals, pages and a new row's glow too (Card Table)
      return UI.table({ sort: ['count', 'desc'], columns: [{ key: 'name', label: 'Name' }, { key: 'count', label: 'Count', align: 'end' }],
        rows: [{ name: 'Record A', count: 12 }, { name: 'Record B', count: 30 }, { name: 'Record C', count: 8 }] });
    }],
    ['Chart', function () {   // bars, a line or a pie; hover for each value (Card Chart)
      return UI.chart({ type: 'bar', labels: ['Jun', 'Jul', 'Aug', 'Sep'], values: [12, 28, 19, 24], notes: [null, 'The most', null, null] });
    }],
    ['Timeline', function () {   // what's happened, newest first (a Card's Stream tab adds to it live)
      return UI.timeline([{ time: '09:12', text: 'Backup finished', kind: 'theme' }, { time: '09:05', text: 'Record added', detail: 'Record E', initials: 'AM', kind: 'success' }]);
    }],
    ['Usage', function () {   // an API's allowance: green, yellow from 75%, red from 90% (Card Footers › Usage)
      return UI.usage({ api: 'Example API Usage', level: ['Low Usage', 'success', 'About 20 refreshes a day'], costs: [['2 calls per refresh']],
        used: 40, limit: 100, text: '40 of 100 calls used · 60 left', right: ['12 more refreshes today', 'About 20 a day'] });
    }]
  ]);
  if (on('components')) rowsSection('Badges and Chips', [
    ['Badges', function () {
      return UI.inline([UI.badge('Theme', 'theme'), UI.badge('Done', 'success'), UI.badge('Due soon', 'warning'), UI.badge('Overdue', 'danger'),
        UI.badge('New', 'info'), UI.badge('Draft', 'muted')]);
    }],
    ['Chips', function () { return UI.inline([UI.chip('Work', function () {}), UI.chip('Home', function () {}), UI.chip('Can\'t remove')]); }],
    ['Tooltip', function () { return UI.tooltip(UI.badge('Hover me', 'info'), 'A tooltip:\nsays a bit more on hover'); }]
  ]);
  if (on('components')) rowsSection('Progress and Empty', [
    ['Progress Bars', function () {
      return [UI.progressBar(40, 100, '40 of 100 calls used · 60 left', ['About 3 a day', 'At this rate']),
        UI.progressBar(80, 100, '80 of 100 used'), UI.progressBar(95, 100, '95 of 100 used')];
    }],
    ['Empty and Loading', function () {
      return UI.inline([UI.empty('No records yet', 'Add one to get started.', UI.button('Add Record', { size: 'sm', icon: 'plus' })), UI.loading()]);
    }]
  ]);
  if (on('components')) rowsSection('Icons', [
    ['Icons', function () {
      return UI.inline(['info', 'eye', 'eyeOff', 'x', 'plus', 'refresh', 'check', 'warning', 'search', 'copy', 'edit', 'trash', 'play', 'pause'].map(function (n) {
        var name = UI.el('span', 'd-inline-flex align-items-center gap-1 small text-muted');
        name.append(UI.icon(n), document.createTextNode(n));
        return name;
      }));
    }]
  ]);
  // ---------------------------------------------------------------- notification templates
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
  var notifyInfo = function () { notify('3 new records since yesterday.', 'info'); };
  var notifySuccess = function () { notify('Saved.', 'success'); };
  var notifyWarning = function () { notify('Done, but 2 records were skipped.', 'warning'); };
  var notifyDanger = function () { notify('Couldn\'t reach the server. Check your connection and try again.', 'danger'); };
  var kinds = [
    ['info', 'Info', [{ text: 'Use this for:', points: ['something good to know', 'something that takes a while (connecting, importing)'] },
      { text: 'Progress:', points: ['a bar along the bottom', 'sliding while it isn\'t known how long it\'ll take', 'filling up once it\'s known how far it\'s got'] }, { text: 'Notification:', points: ['clears after 5 seconds'] }],
      [UI.button('Try It', { kind: 'info', size: 'sm', onClick: notifyInfo }),
       UI.button('Try Progress', { kind: 'info', size: 'sm', title: 'How long isn\'t known: the bar slides', onClick: connecting }),
       UI.button('Try Steps', { kind: 'info', size: 'sm', title: 'How far it\'s got is known: the bar fills up in steps', onClick: importing })]],
    ['success', 'Success', [{ text: 'Use this for:', points: ['something that worked (saved, refreshed, imported)'] }, { text: 'Notification:', points: ['clears after 5 seconds'] }],
      [UI.button('Try It', { kind: 'success', size: 'sm', onClick: notifySuccess })]],
    ['warning', 'Warning', [{ text: 'Use this for:', points: ['done, but with a problem worth knowing', 'something coming up (an allowance nearly used)'] },
      { text: 'Notification:', points: ['clears after 10 seconds'] }],
      [UI.button('Try It', { kind: 'warning', size: 'sm', onClick: notifyWarning })]],
    ['danger', 'Danger', [{ text: 'Use this for:', points: ['something that failed (say what, and what to do)', 'before something that can\'t be undone'] },
      { text: 'Notification:', points: ['stays until closed'] }],
      [UI.button('Try It', { kind: 'danger-block', size: 'sm', onClick: notifyDanger })]]
  ];
  var blocks = el('div', 'row g-2 mb-2');
  kinds.forEach(function (k) {
    var col = el('div', 'col-md-6');
    col.id = exId(k[1]);   // ex-info, ex-success...
    var buttons = buttonsRow(k[3]);
    // its links, in the block's colour, as the last point
    var points = k[2].concat([{ text: 'Links:', points: [UI.link('Opens Page', '/ui/templates', { inBlock: true }),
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
  if (on('templates')) tabbed('Notifications', [blocks], [
    ['Info', [['Notify', notifyInfo], ['Progress', connecting], ['Steps', importing]]],
    ['Success', notifySuccess], ['Warning', notifyWarning], ['Danger', notifyDanger]]);

  // ---------------------------------------------------------------- pop-up templates
  // each pop-up is one call; Try It runs it, and the Code tab shows it
  var popupExamples = [
    ['Basic', function () {
      UI.modal({ title: 'Basic', body: [UI.block('info', null, ['A block on top, then boxes side by side']),
        UI.boxes([UI.box('Included', ['First thing', 'Second thing']), UI.box('More', ['Another thing'], UI.link('Opens Page', '/ui/templates'))])] });
    }],
    ['Profile', function () {
      UI.profile({ title: 'Example Project', subtitle: 'Created March 2026', badges: [['On Track', 'success'], ['Due June', 'muted']],
        facts: [['Owner', 'You'], ['Items', 50], ['Due', '30 Jun']],
        stats: [['Done', '60%', 'of items', 'success'], ['Open', 20, 'items'], ['Days Left', 42, 'until due']],
        tabs: [['This Month', [{ title: 'Tasks', rows: [['Done', 12], ['Open', 5, ['Due Soon', 'warning']], ['Overdue', 1, ['Late', 'danger']]] },
          { title: 'Time', rows: [['Hours', 36], ['Per Week', 9]] }]],
          ['Overall', [{ title: 'Tasks', rows: [['Done', 30], ['Open', 20, ['On Track', 'success']]] }]]] });
    }],
    ['Details', function () {
      UI.details({ title: 'Order #1042', facts: [['Placed', '28 Nov 2026'], ['Customer', 'Alex Morgan'], ['Items', 3],
        ['Total', '£84.50'], ['Status', UI.badge('Dispatched', 'success')]], note: 'Delivery expected on Wednesday.' });
    }],
    ['Form', function () {
      var m = UI.modal({ title: 'Add Record', buttons: [], body: UI.form({
        fields: [{ key: 'name', label: 'Name', required: true, placeholder: 'Its name' },
          { key: 'count', label: 'Count', type: 'number', required: true, placeholder: '0' }, { key: 'date', label: 'Date', type: 'date' },
          { key: 'type', label: 'Type', type: 'select', options: [['Draft', 'Draft'], ['Done', 'Done'], ['New', 'New']] }],
        values: { date: new Date().toISOString().slice(0, 10) }, saveLabel: 'Add Record',
        onCancel: function () { m.close(); },
        onSave: function (v) { return work(600).then(function () { m.close(); notify('Added ' + v.name + '.', 'success'); }); } }) });
    }],
    ['Folder Picker', function () {   // this computer's folders: pick one, or a .db file (Settings › Storage › Browse…)
      FolderPicker.pick('').then(function (path) { notify(path ? 'Picked ' + path : 'Cancelled.', path ? 'success' : 'info'); });
    }],
    ['Confirmation', function () {
      UI.confirm({ title: 'Archive Records', block: ['Archives last year\'s records', 'Keeps this year\'s'], ok: 'Archive Records',
        boxes: [UI.box('Archives', ['Records before 2026']), UI.box('Keeps', ['This year\'s records', 'Your settings'])] })
        .then(function (yes) { notify(yes ? 'You said yes.' : 'Cancelled.', yes ? 'success' : 'info'); });
    }],
    ['Danger Confirmation', function () {
      UI.confirm({ title: 'Delete All Records', danger: true, block: ['Deletes every record', ['This can\'t be undone!', true]],
        ok: 'Delete All Records', typeToConfirm: 'DELETE' })
        .then(function (yes) { notify(yes ? 'Deleted (not really: it\'s the templates page).' : 'Cancelled.', yes ? 'warning' : 'info'); });
    }]
  ];
  if (on('templates')) tabbed('Pop-ups', { tiles: grid(popupExamples.map(function (x) {
    return [x[0], [UI.button('Try It', { kind: /^Danger/.test(x[0]) ? 'danger-block' : 'outline', size: 'sm', onClick: x[1] })]];
  })) }, popupExamples);

  // ---------------------------------------------------------------- card templates (core/js/cards.js)
  // each card is a template from the parent (Cards.*): an app uses the same one with its own data
  var picture = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 150">' +
    '<rect width="150" height="150" fill="#dfe7ee"/><circle cx="110" cy="40" r="16" fill="#f2c14e"/>' +
    '<path d="M0 150 L50 70 L90 125 L120 90 L150 150 Z" fill="#7a9e7e"/></svg>');   // (a drawing: shows without the internet)
  var night = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 150">' +
    '<rect width="150" height="150" fill="#1f2a44"/><circle cx="108" cy="38" r="14" fill="#f4f1de"/><circle cx="114" cy="34" r="12" fill="#1f2a44"/>' +
    '<circle cx="30" cy="30" r="1.5" fill="#fff"/><circle cx="60" cy="18" r="1.2" fill="#fff"/><circle cx="80" cy="45" r="1" fill="#fff"/>' +
    '<path d="M0 150 L50 70 L90 125 L120 90 L150 150 Z" fill="#3c5a48"/></svg>');   // (the same hills at night)
  /** The example's data, as it changes: day, then night, then day... (each load or refresh gets the other one). */
  var turn = 0;
  function nextView(how) {
    var day = turn++ % 2 === 0;
    return { image: [day ? night : picture, day ? 'Hills at night' : 'Hills and a sun'],
      parts: [[day ? 'Night' : 'Day', (day ? 'The moon is up' : 'The sun is up') + ': ' + how + ' at ' + new Date().toTimeString().slice(0, 8) + '.'],
        ['Another Part', day ? 'Each time, it gets the other one.' : 'More of its content.']] };
  }
  var count = function (v) { return String(Math.round(v)); };
  var months = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'], added = [31, 28, 36, 24, 29, 23];
  var about = function (name) {
    return function () { UI.modal({ title: name, body: UI.block('info', null, ['What it\'s for, its plans, and getting a key.']) }); };
  };
  /** The same settings rows for the three Card Inputs templates (names kept apart, so each is its own). */
  var EVENTS = [
    { text: 'Record added', detail: 'Record F', initials: 'JS', kind: 'success', flash: true },
    { text: 'Reminder sent', detail: 'Weekly summary', kind: 'info' },
    { text: 'Backup finished', kind: 'theme' }, { text: 'Note changed', detail: 'Alex', initials: 'AM' },
    { text: 'Sync is slow', kind: 'warning' }, { text: 'Upload failed', detail: 'photo.jpg', kind: 'danger', flash: true }];
  var cardExamples = [
    function () { return Cards.basic({ title: 'Card', image: [picture, 'Hills and a sun'], tabs: [   // tabs, image: optional
      ['Content', [['Sub-heading', 'Its content, there to start with.'], ['Another Part', 'More of its content.']]],
      // a tab can load when it's opened: once (load) or in steps (steps), refresh on a timer (refresh), or stream (live)
      { label: 'Fetch', steps: 5, step: function () { return work(500); }, again: true,   // again: click it to load it again
        done: function () { return nextView('loaded in 5 steps'); } },   // its parts and a new picture
      { label: 'Refresh', refresh: { every: 10000, load: function () {   // fetched again every 10 seconds, replacing it
        return work(600).then(function () { return nextView('refreshed'); }); } } },
      { label: 'Stream', live: { every: 6000, max: 30, items: [{ time: '09:12', text: 'Backup finished', kind: 'theme' },
        { time: '09:05', text: 'Record added', detail: 'Record E', initials: 'AM', kind: 'success' }],
        next: function (n) {
          var e = EVENTS[n % EVENTS.length];
          return { time: new Date().toTimeString().slice(0, 5), text: e.text, detail: e.detail, initials: e.initials, kind: e.kind, flash: e.flash };
        } } }] }); },
    function () { return Cards.table({ title: 'Card Table', sort: ['name', 'asc'], totals: true,
      columns: [{ key: 'name', label: 'Name' }, { key: 'type', label: 'Type', render: function (v) { return UI.badge(v, 'muted'); } },
        { key: 'count', label: 'Count', align: 'end', total: true }],
      rows: [{ name: 'Record A', type: 'Done', count: 12 }, { name: 'Record B', type: 'Draft', count: 8 },
        { name: 'Record C', type: 'Done', count: 30 }, { name: 'Record D', type: 'Draft', count: 3 }, { name: 'Record E', type: 'New', count: 5 }] }); },
    function () { return Cards.chart({ title: 'Card Chart', views: [
      { label: 'Bars', type: 'bar', title: 'Records per month', labels: months, values: added, format: count },
      { label: 'Trend', type: 'line', title: 'Records per month', labels: months, values: added, format: count },
      { label: 'Pie', type: 'pie', title: 'November by type', labels: ['Done', 'Draft', 'New', 'Other'], values: [120, 65, 30, 15], format: count }] }); },
    function () { return Cards.inputs({ title: 'Card Inputs', tabs: [   // a row each: its name, the input, a note under it
      ['Toggles', { rows: [
        ['Sounds', UI.onOff('cardSounds', true, function () {}), 'On | Off: turn one thing on or off.'],
        ['Refresh', UI.toggle('cardRefresh', [[1, '1 min'], [5, '5 min'], [15, '15 min'], [0, 'Off']], 5, function () {}), 'Toggle: one of a few.'],
        ['Show', UI.multiToggle('cardShow', [['pre', 'Upcoming'], ['live', 'Live'], ['done', 'Finished']], ['pre', 'live']),
          'Sticky Toggle: several, remembered next time.']] }],
      ['Pickers', { rows: [
        ['Extras', UI.tiles('cardExtras', [['a', 'Reminders', 'free'], ['b', 'Weekly summary', '1 call'], ['c', 'Backups']], ['a']),
          'Tick tiles: any of them, each with a note.'],
        ['Category', UI.select([['a', 'Work'], ['b', 'Home'], ['c', 'Other']], 'a'), 'Drop-down: one of a longer list.'],
        ['Saved in', [UI.choice('cardPlace', 'a', 'Documents (recommended)', 'C:\\Users\\you\\Documents\\App', true),
          UI.choice('cardPlace', 'b', 'OneDrive (synced)', 'C:\\Users\\you\\OneDrive\\App', false)], 'Choices: one, with more about each.']] }],
      ['Inputs', { rows: [
        ['Name', UI.text({ placeholder: 'Type a name' }), 'Text.'],
        ['API Key', UI.text({ value: 'abcd1234secret', mask: true }), 'Hidden: shown with its eye button.'],
        ['Budget', UI.number({ value: 10, prefix: '£', min: 0, step: 1 }), 'Money.'],
        ['Starts', UI.date('2026-11-30'), 'Date.'],
        ['Find', UI.search('Search records', function () {}), 'Search.'],
        ['Folder', UI.pathPicker({ placeholder: 'Press Browse… to pick a folder' }), 'Folder Picker.']] }],
      // a Form: its fields checked on Save (a missing one says "Needed."), then saved; Cancel puts it back
      ['Form', { body: UI.form({ saveLabel: 'Add Record', fields: [
        { key: 'name', label: 'Name', required: true, placeholder: 'Its name' },
        { key: 'budget', label: 'Budget', type: 'money', placeholder: '0' },
        { key: 'date', label: 'Date', type: 'date' },
        { key: 'type', label: 'Type', type: 'select', options: [['Draft', 'Draft'], ['Done', 'Done']] }],
        onSave: function (v) { return work(600).then(function () { notify('Added ' + v.name + '.', 'success'); }); } }) }]] }); },
    function () {
      var card = { title: 'Card Grid' }, tiles = [   // any of: a Tile, a Stat Tile (value) or Figures (figures)
        { title: 'Records', value: '128', note: 'saved this month' },
        { title: 'Sync', note: 'Syncing now', kind: 'info' }, { title: 'Backups', note: 'Last one today', kind: 'success' },
        { title: 'This Week', figures: [['Added', 12], ['Per day', '1.7', ['Good', 'success']], ['Missed', 1]] },
        { title: 'Reminders', note: '3 due today', kind: 'warning' }, { title: 'Uploads', note: '1 failed', kind: 'danger' }];
      // two views, a tab each: as many to a row as fit, or one at a time, turning on its own
      card.tabs = [['Grid', { tiles: tiles }], ['Carousel', { tiles: tiles, view: 'carousel' }]];
      return Cards.grid(card);
    }
  ];
  /** Cards two to a row, each its own height (stretching one to its neighbour's leaves a gap inside it). */
  function pairs(list) {
    var row = el('div', 'row g-2 align-items-start');
    list.forEach(function (c) { var col = el('div', 'col-md-6'); c.classList.remove('mb-3'); col.appendChild(c); row.appendChild(col); });
    return row;
  }
  /**
   * An example's code, as it's written here: the function's own text, so it can't drift from what the Visual tab shows
   * (a function that returns something: what it returns; else what it does).
   */
  function codeOf(fn) {
    var text = fn.toString().trim();
    if (/^function\s*\(\)\s*\{\s*return\s/.test(text)) return text.replace(/^function\s*\(\)\s*\{\s*return\s*/, '').replace(/;\s*\}\s*$/, '');
    return text.replace(/^function\s*\([^)]*\)\s*\{/, '').replace(/\}\s*$/, '').trim();
  }
  /**
   * A section with Visual (what it looks like) and Code (a card for each example, in the same order: its title, its
   * code; an example with several ways of using it, [[label, fn]], has a tab for each).
   */
  function tabbed(title, visual, examples) {
    var code = examples.map(function (x) {
      var show = function (fn) { return UI.code(codeOf(fn), { format: true }); };
      return Array.isArray(x[1]) ? Cards.tabs({ title: x[0], tabs: x[1].map(function (t) { return [t[0], [show(t[1])]]; }) })
        : UI.card({ title: x[0], body: [show(x[1])] });
    });
    var id = 'templates' + title.replace(/\W/g, ''), section;
    if (visual.tiles) {   // tiles: a Card Grid (Visual: the tiles; Code: the code)
      section = Cards.grid({ title: title, minRem: 14, tabs: [['Visual', { tiles: visual.tiles }], ['Code', { body: [pairs(code)] }]] });
      section.querySelectorAll('.ui-tile-box').forEach(function (t, i) { t.id = exId(visual.tiles[i].title); });
    } else {
      section = UI.card({ title: title, tabs: [[id + 'Visual', 'Visual', visual], [id + 'Code', 'Code', [pairs(code)]]] });
    }
    section.id = 'section-' + slug(title);
    root.appendChild(section);
  }
  /** A templates section: each example drawn (two to a row) on Visual, its code in the same place on Code. */
  function templates(title, examples) {
    var named = examples.map(function (fn) { return [(codeOf(fn).match(/title: '([^']+)'/) || [0, ''])[1], fn]; });
    tabbed(title, [pairs(examples.map(function (fn, i) { var made = fn(); made.id = exId(named[i][0]); return made; }))], named);
  }
  if (on('templates')) templates('Cards', cardExamples);

  // ---------------------------------------------------------------- footer templates (Footers.* in core/js/cards.js)
  // the footer on its own (an app passes it as a card's footer: footer: Footers.usage([...]) and so on)
  var footerExamples = [
    ['Updated & Source', function () { return Footers.updated('Updated 2 minutes ago', ['Example API', 'https://example.com']); }],
    ['Usage', function () { return Footers.usage([
      { api: 'Example API Usage', info: about('Example API'), level: ['Low Usage', 'success', 'About 20 refreshes a day on your 100 calls'],
        costs: [['2 calls per list refresh'], ['5 calls per live refresh (about 40 a day)', true]],
        used: 40, limit: 100, text: '40 of 100 calls used · 60 left · resets 00:00', right: ['12 more refreshes today', 'About 20 a day'] },
      { api: 'Other API Usage', info: about('Other API'), level: ['High Usage', 'danger', 'About 2 refreshes a month on your 10,000 credits'],
        costs: [['20 credits per list refresh'], ['300 credits per full refresh', true]],
        used: 9400, limit: 10000, text: '9,400 of 10,000 credits used · 600 left · resets on the 1st',
        right: ['2 more refreshes this month', 'About 2 a month'] }]); }],
    ['Pagination', function () { return Footers.pagination(UI.table({ pageSize: 3,   // (Cards.table's pageSize adds it itself)
      columns: [{ key: 'name', label: 'Name' }], rows: [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return { name: 'Record ' + n }; }) })); }],
    ['Info & Danger Zones', function () { return Footers.side([
      Footers.zone('info', 'Info Zone', ['Good to know before changing the settings above.'],
        UI.button('Learn More', { kind: 'info', size: 'sm', onClick: function () {
          UI.modal({ title: 'Learn More', body: UI.block('info', null, ['A little more about these settings, and what they change.']) });
        } })),
      Footers.zone('danger', 'Danger Zone', ['Deletes every record', ['This can\'t be undone!', true]],
        UI.button('Delete All Records', { kind: 'danger-block', size: 'sm', onClick: function () {
          UI.confirm({ title: 'Delete All Records', danger: true, block: ['Deletes every record', ['This can\'t be undone!', true]],
            ok: 'Delete All Records', typeToConfirm: 'DELETE' })
            .then(function (yes) { notify(yes ? 'Deleted (not really: it\'s the templates page).' : 'Cancelled.', yes ? 'warning' : 'info'); });
        } }))]); }]
  ];
  /** A footer as it sits under a card: the card's title and the footer, no content between. */
  function footerOnly(x) {
    var card = Cards.basic({ title: x[0], footer: x[1]() });
    var body = card.querySelector('.card-body');
    if (body) body.remove();
    card.id = exId(x[0]);
    return card;
  }
  if (on('templates')) tabbed('Card Footers', [pairs(footerExamples.map(footerOnly))], footerExamples);

  // ---------------------------------------------------------------- the example a link names (#ex-card-table)
  // brought into view and outlined for a moment (as the Template Overlay's labels open it)
  function show() {
    var hash = location.hash || '';
    var target = hash.length > 1 && document.getElementById(hash.slice(1));
    if (!target) return;
    if (target.scrollIntoView) target.scrollIntoView({ block: 'center' });
    target.classList.add('ui-gallery-target');
    setTimeout(function () { target.classList.remove('ui-gallery-target'); }, 3000);
  }
  show();
  window.addEventListener('hashchange', show);
})();
