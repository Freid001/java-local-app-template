// The template's two pages of what it gives every app (hidden: reached from Settings → Template Overlay; the demo app
// has them in its menu), live in the theme picked, each section with a Code tab showing the call that makes each one:
//   Components (/ui/components, templates/core/components.html): the small pieces: inputs, buttons, badges, chips, bars…
//   Templates (/ui/templates, templates/core/templates.html): what's built from them: notifications, pop-ups, cards and
//   card footers.
// Every section and example has an id (section-cards, ex-card-table...): the overlay's labels open the page at
// the example they name, which is brought into view and outlined for a moment.
// The examples are plain placeholders, as Bootstrap's own (Title, Subtitle, Text content, Button, Item 1, Option 1...):
// the template knows nothing about any one app.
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
    'Basic': 'For most things.', 'Form': 'Add or edit a record.', 'Profile': 'Everything about one person or thing.', 'Folder Picker': 'Pick a folder or a .db file on this computer.', 'Details': 'One thing\'s facts: as a list, or a grid.', 'Loading': 'Its content once it\'s loaded: the bar under the title until then.', 'Confirmation': 'Asks before doing something.', 'Danger Confirmation': 'Asks before something that can\'t be undone.', 'Tooltip': 'A bit more, on hover.', 'Icons': 'The icons in the kit.'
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
  /** Something that takes a while (a refresh, a save...): done after ms. */
  function work(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms || 1500); }); }

  // the title, and on its right Theme: a pop-up with the theme and the mode, as in Settings (saved), to see every piece
  // in each
  var settings = null;
  App.getJson('/api/settings').then(function (x) { settings = x; }).catch(function () { themeButton.classList.add('d-none'); });
  var themeButton = UI.button('Theme', { kind: 'outline', size: 'sm', onClick: function () { if (settings) themePopUp(settings); } });
  // (and on Templates, Usage: a pop-up with the templates each of the app's pages uses)
  var usageButton = on('templates') ? UI.button('Usage', { kind: 'outline', size: 'sm', onClick: function () { usagePopUp(); } }) : null;
  root.appendChild(UI.page(on('components') ? 'Components' : 'Templates', usageButton ? [usageButton, themeButton] : [themeButton]));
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
      ['Mode', mode, 'Light or dark pages. Auto follows your computer\'s setting.']]) });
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

  // ---------------------------------------------------------------- Usage: the templates this app uses
  // each of the app's pages (the top bar's links) opened out of sight, and the templates on it counted
  function usagePopUp() {
    var out = el('div');
    var m = UI.modal({ ui: 'Pop-up: Basic', title: 'Usage', size: 'lg', body: out });
    var list = usagePages(), found = [], i = 0;
    if (!list.length) return out.replaceChildren(UI.empty('No pages', 'This app has no pages of its own in the top bar yet.'));
    (function next() {   // the bar under the title fills a page at a time (as a card's)
      m.loading([i, list.length]);
      if (i >= list.length) { m.loading(false); return usageShow(out, found, list.length); }
      out.replaceChildren(UI.para('Looking at ' + list[i][0] + '… (' + (i + 1) + ' of ' + list.length + ')'));
      usageLook(list[i]).then(function (r) { found.push(r); i++; next(); });
    })();
  }
  function usagePages() {
    return Array.prototype.slice.call(document.querySelectorAll('.site-nav a.nav-link[href]'))
      .map(function (a) { return [a.textContent.trim(), a.getAttribute('href')]; })
      .filter(function (p) { return p[1] && p[1].charAt(0) === '/' && !/^\/ui\//.test(p[1]); });
  }
  function usageLook(page) {   // one page, opened out of sight: its templates, once it's built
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
  function usageShow(out, found, pageCount) {
    var by = {};
    found.forEach(function (r) {
      r.names.forEach(function (n) {
        var x = by[n] || (by[n] = { name: n, times: 0, pages: [] });
        x.times++;
        if (x.pages.indexOf(r.page) < 0) x.pages.push(r.page);
      });
    });
    var rows = Object.keys(by).map(function (k) { by[k].where = by[k].pages.join(', '); return by[k]; });
    out.replaceChildren.apply(out, rows.length ? [
      UI.para(rows.length + ' templates on ' + pageCount + ' pages.'),
      UI.table({ sort: ['times', 'desc'], rows: rows, columns: [
        { key: 'name', label: 'Template', render: function (v) { return UI.link(v, Inspect.linkOf(v)); } },
        { key: 'times', label: 'Used', align: 'end' }, { key: 'where', label: 'Pages' }] })]
      : [UI.empty('None found', 'The pages didn\'t load, or use no templates yet.')]);
  }

  // each row: its name, and the call that makes it (the Visual tab draws it, the Code tab shows it)
  // ---------------------------------------------------------------- components, a section each kind (as Card Inputs' tabs)
  if (on('components')) rowsSection('Toggles', [
    ['Toggle', function () {
      return UI.toggle('galleryToggle', [['1', 'Option 1'], ['2', 'Option 2'], ['3', 'Option 3']], '1', function (v) {});
    }],
    ['Sticky Toggle', function () {
      return UI.multiToggle('galleryMulti', [['1', 'Option 1'], ['2', 'Option 2'], ['3', 'Option 3']], ['1', '2'], function (v) {});
    }],
    ['On | Off', function () { return UI.onOff('galleryOnOff', false, function (on) {}); }]
  ]);
  if (on('components')) rowsSection('Pickers', [
    ['Tick tiles', function () {
      return UI.tiles('galleryTiles', [['1', 'Option 1', 'Note'], ['2', 'Option 2', 'Note'], ['3', 'Option 3']], ['1'], function (v) {});
    }],
    ['Drop-down', function () { return UI.select([['1', 'Option 1'], ['2', 'Option 2'], ['3', 'Option 3']], '1'); }],
    ['Choices', function () {
      return [UI.choice('galleryChoice', '1', 'Option 1', 'Its description.', true),
        UI.choice('galleryChoice', '2', 'Option 2', 'Its description.', false, 'A note about it.')];
    }]
  ]);
  if (on('components')) rowsSection('Inputs', [
    ['Text', function () { return UI.text({ placeholder: 'Text', buttons: [UI.button('Button', { size: 'sm' })] }); }],
    ['Hidden', function () { return UI.text({ value: 'secret', mask: true, buttons: [UI.button('Button', { size: 'sm', kind: 'outline' })] }); }],
    ['Money', function () { return UI.number({ value: 10, prefix: '£', min: 0, step: 1 }); }],
    ['Date', function () { return UI.date('2026-01-01'); }],
    ['Search', function () { return UI.search('Search', function (text) {}); }],
    ['Folder Picker', function () { return UI.pathPicker({ placeholder: 'Folder' }); }]
  ]);
  if (on('components')) rowsSection('Forms', [
    ['Rows', function () {
      return UI.rows([['Label', UI.onOff('galleryRowsOnOff', true, function () {}), 'Note.'], ['Label', UI.text({ placeholder: 'Text' }), 'Note.']]);
    }],
    ['Form', function () {
      return UI.form({ saveLabel: 'Save', fields: [{ key: 'text', label: 'Label', required: true, placeholder: 'Text' }],
        onSave: function (v) { return work(400).then(function () { notify('Saved.', 'success'); }); } });
    }]
  ]);
  if (on('components')) rowsSection('Buttons', [
    ['Styles', function () {
      return UI.inline([UI.button('Primary'), UI.button('Outline', { kind: 'outline' }), UI.button('Secondary', { kind: 'secondary' }),
        UI.button('Danger', { kind: 'danger' })]);
    }],
    ['Small', function () {
      return UI.inline([UI.button('Button', { size: 'sm', icon: 'refresh', onClick: function () { return work(2000); } }),
        UI.button('Button', { size: 'sm', kind: 'outline', icon: 'plus' }), UI.button('Disabled', { size: 'sm', disabled: true })]);
    }],
    ['Icon Button', function () {
      var title = UI.el('div', 'fw-semibold', 'Title');
      title.appendChild(UI.iconButton('info', 'More', function () { UI.modal({ title: 'Title', body: UI.para('Text content.') }); }));
      return title;
    }],
    ['Links', function () {
      return UI.inline([UI.link('Page Link', '/ui/templates'), UI.link('New Tab Link', 'https://getbootstrap.com', { external: true }),
        UI.link('Pop-up Link', '#', { onClick: function () { UI.modal({ title: 'Title', body: UI.para('Text content.') }); } })]);
    }]
  ]);
  if (on('components')) rowsSection('Text', [
    ['Sub-headings and Text', function () {
      return [UI.heading('Subtitle'), UI.para('Text content.'), UI.heading('Subtitle'), UI.para('Text content.')];
    }]
  ]);
  if (on('components')) rowsSection('Blocks', [
    ['Blocks', function () {
      return UI.columns([UI.block('info', 'Info', ['Text content.']), UI.block('success', 'Success', ['Text content.']),
        UI.block('warning', 'Warning', ['Text content.']), UI.block('danger', 'Danger', ['Text content.', ['Bold text.', true]])]);
    }],
    ['Boxes', function () {
      return UI.boxes([UI.box('Title', ['Item 1', 'Item 2']), UI.box('Title', ['Item 1', 'Item 2'])]);
    }]
  ]);
  if (on('components')) rowsSection('Tiles', [
    ['Stat Tiles', function () {
      return UI.grid([UI.stat('Title', '10', 'Subtitle'), UI.stat('Title', '20', 'Subtitle', 'success'), UI.stat('Title', '30', 'Subtitle', 'danger')], 9);
    }],
    ['Figures', function () {
      return UI.columns([UI.figures('Title', [['Label', 1], ['Label', 2, ['Badge', 'success']], ['Label', 3]]),
        UI.figures('Title', [['Label', 1], ['Label', 2]])]);
    }],
    ['Tiles in a Grid', function () {
      return UI.grid([UI.tile({ title: 'Title', note: 'Text content.' }), UI.tile({ title: 'Title', note: 'Text content.', kind: 'info' })], 9);
    }],
    ['Carousel', function () {
      return UI.carousel([{ title: 'Title', note: 'Text content.' }, { title: 'Title', note: 'Text content.', kind: 'info' }]);
    }]
  ]);
  if (on('components')) rowsSection('Data', [
    ['Table', function () {
      return UI.table({ columns: [{ key: 'name', label: 'Name' }, { key: 'value', label: 'Value', align: 'end' }],
        rows: [{ name: 'Item 1', value: 10 }, { name: 'Item 2', value: 20 }, { name: 'Item 3', value: 30 }] });
    }],
    ['Chart', function () {
      return UI.chart({ type: 'bar', labels: ['A', 'B', 'C', 'D'], values: [10, 30, 20, 25] });
    }],
    ['Timeline', function () {
      return UI.timeline([{ time: '09:10', text: 'Title', kind: 'theme' }, { time: '09:00', text: 'Title', detail: 'Subtitle', initials: 'AB', kind: 'success' }]);
    }],
    ['Usage', function () {
      return UI.usage({ api: 'Title', level: ['Low', 'success', 'Text content.'], costs: [['Text content.']],
        used: 40, limit: 100, text: '40 of 100 used · 60 left', right: ['Text content.', 'Subtitle'] });
    }]
  ]);
  if (on('components')) rowsSection('Badges and Chips', [
    ['Badges', function () {
      return UI.inline([UI.badge('Theme', 'theme'), UI.badge('Success', 'success'), UI.badge('Warning', 'warning'), UI.badge('Danger', 'danger'),
        UI.badge('Info', 'info'), UI.badge('Muted', 'muted')]);
    }],
    ['Chips', function () { return UI.inline([UI.chip('Chip', function () {}), UI.chip('Chip', function () {}), UI.chip('Chip')]); }],
    ['Tooltip', function () { return UI.tooltip(UI.badge('Hover me', 'info'), 'Tooltip text.'); }]
  ]);
  if (on('components')) rowsSection('Progress and Empty', [
    ['Progress Bars', function () {
      return [UI.progressBar(40, 100, '40 of 100'), UI.progressBar(80, 100, '80 of 100'), UI.progressBar(95, 100, '95 of 100')];
    }],
    ['Empty and Loading', function () {
      return UI.inline([UI.empty('Title', 'Text content.', UI.button('Button', { size: 'sm' })), UI.loading()]);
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
  // ---------------------------------------------------------------- notification templates: a Card Grid, a tile each kind
  var notifyInfo = function () { notify('Info notification.', 'info'); };
  var notifySuccess = function () { notify('Success notification.', 'success'); };
  var notifyWarning = function () { notify('Warning notification.', 'warning'); };
  var notifyDanger = function () { notify('Danger notification.', 'danger'); };
  var notifyProgress = function () {   // how long isn't known: the bar slides
    progress('galleryProgress', 'Loading…');
    return work(2500).then(function () { progress('galleryProgress', null); notify('Done.', 'success'); });
  };
  var notifySteps = function () {   // how far it's got is known: the bar fills up
    var n = 0;
    progress('gallerySteps', 'Step 0 of 5', [0, 5]);
    return new Promise(function (resolve) {
      var timer = setInterval(function () {
        progress('gallerySteps', 'Step ' + (++n) + ' of 5', [n, 5]);
        if (n === 5) { clearInterval(timer); setTimeout(resolve, 400); }
      }, 700);
    }).then(function () { progress('gallerySteps', null); notify('Done.', 'success'); });
  };
  var notifications = [
    ['Info', 'info', 'Clears after 5 seconds.', [['Try It', notifyInfo], ['Progress', notifyProgress], ['Steps', notifySteps]]],
    ['Success', 'success', 'Clears after 5 seconds.', [['Try It', notifySuccess]]],
    ['Warning', 'warning', 'Clears after 10 seconds.', [['Try It', notifyWarning]]],
    ['Danger', 'danger', 'Stays until closed.', [['Try It', notifyDanger]]]
  ];
  if (on('templates')) tabbed('Notifications', { tiles: notifications.map(function (n) {
    return { title: n[0], note: n[2], kind: n[1], buttons: n[3].map(function (b) {
      return UI.button(b[0], { kind: n[1] === 'danger' ? 'danger-block' : n[1], size: 'sm', onClick: b[1] });
    }) };
  }) }, [['Info', [['Notify', notifyInfo], ['Progress', notifyProgress], ['Steps', notifySteps]]],
    ['Success', notifySuccess], ['Warning', notifyWarning], ['Danger', notifyDanger]]);

  // ---------------------------------------------------------------- pop-up templates
  // each pop-up is one call; Try It runs it, and the Code tab shows it
  var popupExamples = [
    ['Basic', function () {
      UI.modal({ title: 'Title', body: UI.para('Text content.') });
    }],
    ['Details', [['List', function () {
      UI.details({ title: 'Title', facts: [['Label', 'Value'], ['Label', 'Value'], ['Label', UI.badge('Badge', 'success')]], note: 'Text content.' });
    }], ['Grid', function () {
      UI.details({ title: 'Title', view: 'grid', facts: [['Label', '10'], ['Label', '20'], ['Label', UI.badge('Badge', 'success')]], note: 'Text content.' });
    }]]],
    ['Loading', function () {   // its body when it's there: the bar under the title until then (as a card's)
      UI.modal({ title: 'Title', load: function () { return work(1500).then(function () { return UI.para('Text content.'); }); } });
    }],
    ['Profile', function () {
      UI.profile({ title: 'Title', subtitle: 'Subtitle', badges: [['Badge', 'success'], ['Badge', 'muted']],
        facts: [['Label', 'Value'], ['Label', 'Value']],
        stats: [['Title', '10', 'Subtitle', 'success'], ['Title', '20', 'Subtitle'], ['Title', '30', 'Subtitle']],
        tabs: [['Tab 1', [{ title: 'Title', rows: [['Label', 1], ['Label', 2, ['Badge', 'warning']]] }, { title: 'Title', rows: [['Label', 3]] }]],
          ['Tab 2', [{ title: 'Title', rows: [['Label', 4], ['Label', 5]] }]]] });
    }],
    ['Form', function () {
      var m = UI.modal({ title: 'Title', buttons: [], body: UI.form({
        fields: [{ key: 'text', label: 'Label', required: true, placeholder: 'Text' }, { key: 'number', label: 'Label', type: 'number', placeholder: '0' },
          { key: 'date', label: 'Label', type: 'date' }, { key: 'option', label: 'Label', type: 'select', options: [['1', 'Option 1'], ['2', 'Option 2']] }],
        saveLabel: 'Save', onCancel: function () { m.close(); },
        onSave: function (v) { return work(600).then(function () { m.close(); notify('Saved.', 'success'); }); } }) });
    }],
    ['Folder Picker', function () {
      FolderPicker.pick('').then(function (path) { notify(path ? 'Picked ' + path : 'Cancelled.', path ? 'success' : 'info'); });
    }],
    ['Confirmation', function () {
      UI.confirm({ title: 'Title', block: ['Text content.'], ok: 'Confirm', boxes: [UI.box('Title', ['Item 1']), UI.box('Title', ['Item 2'])] })
        .then(function (yes) { notify(yes ? 'Confirmed.' : 'Cancelled.', yes ? 'success' : 'info'); });
    }],
    ['Danger Confirmation', function () {
      UI.confirm({ title: 'Title', danger: true, block: ['Text content.', ['Bold text.', true]], ok: 'Delete', typeToConfirm: 'DELETE' })
        .then(function (yes) { notify(yes ? 'Deleted.' : 'Cancelled.', yes ? 'warning' : 'info'); });
    }]
  ];
  if (on('templates')) tabbed('Pop-ups', { tiles: grid(popupExamples.map(function (x) {
    var kind = /^Danger/.test(x[0]) ? 'danger-block' : 'outline';
    return [x[0], Array.isArray(x[1]) ? x[1].map(function (w) { return UI.button(w[0], { kind: kind, size: 'sm', onClick: w[1] }); })   // (several ways: a button each)
      : [UI.button('Try It', { kind: kind, size: 'sm', onClick: x[1] })]];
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
  /** What a Fetch or Refresh gets: the other picture (day, night...), and when. */
  var turn = 0;
  function nextView(how) {
    var day = turn++ % 2 === 0;
    return { image: [day ? night : picture, 'Image'],
      parts: [['Subtitle', how + ' at ' + new Date().toTimeString().slice(0, 8) + '.'], ['Subtitle', 'Text content.']] };
  }
  var KINDS = ['success', 'info', 'theme', null, 'warning', 'danger'];
  var cardExamples = [
    function () { return Cards.basic({ title: 'Card', image: [picture, 'Image'], tabs: [
      ['Content', [['Subtitle', 'Text content.'], ['Subtitle', 'Text content.']]],
      { label: 'Fetch', steps: 5, step: function () { return work(500); }, again: true, done: function () { return nextView('Loaded'); } },
      { label: 'Refresh', refresh: { every: 10000, load: function () { return work(600).then(function () { return nextView('Refreshed'); }); } } },
      { label: 'Stream', live: { every: 6000, max: 30, items: [{ time: '09:10', text: 'Title', kind: 'theme' }, { time: '09:00', text: 'Title', detail: 'Subtitle', kind: 'success' }],
        next: function (n) { return { time: new Date().toTimeString().slice(0, 5), text: 'Title', detail: 'Subtitle', kind: KINDS[n % KINDS.length] }; } } }] }); },
    function () { return Cards.table({ title: 'Card Table', totals: true,
      columns: [{ key: 'name', label: 'Name' }, { key: 'type', label: 'Type', render: function (v) { return UI.badge(v, 'muted'); } },
        { key: 'value', label: 'Value', align: 'end', total: true }],
      rows: [{ name: 'Item 1', type: 'Badge', value: 10 }, { name: 'Item 2', type: 'Badge', value: 20 }, { name: 'Item 3', type: 'Badge', value: 30 },
        { name: 'Item 4', type: 'Badge', value: 40 }, { name: 'Item 5', type: 'Badge', value: 50 }] }); },
    function () { return Cards.chart({ title: 'Card Chart', views: [
      { label: 'Bars', type: 'bar', title: 'Title', labels: ['A', 'B', 'C', 'D', 'E', 'F'], values: [10, 30, 20, 25, 15, 35] },
      { label: 'Line', type: 'line', title: 'Title', labels: ['A', 'B', 'C', 'D', 'E', 'F'], values: [10, 30, 20, 25, 15, 35] },
      { label: 'Pie', type: 'pie', title: 'Title', labels: ['A', 'B', 'C', 'D'], values: [40, 30, 20, 10] }] }); },
    function () { return Cards.inputs({ title: 'Card Inputs', tabs: [
      ['Toggles', { rows: [
        ['Label', UI.onOff('cardOnOff', true, function () {}), 'On | Off.'],
        ['Label', UI.toggle('cardToggle', [['1', 'Option 1'], ['2', 'Option 2'], ['3', 'Option 3']], '1', function () {}), 'Toggle.'],
        ['Label', UI.multiToggle('cardMulti', [['1', 'Option 1'], ['2', 'Option 2'], ['3', 'Option 3']], ['1', '2']), 'Sticky Toggle.']] }],
      ['Pickers', { rows: [
        ['Label', UI.tiles('cardTiles', [['1', 'Option 1', 'Note'], ['2', 'Option 2', 'Note'], ['3', 'Option 3']], ['1']), 'Tick tiles.'],
        ['Label', UI.select([['1', 'Option 1'], ['2', 'Option 2'], ['3', 'Option 3']], '1'), 'Drop-down.'],
        ['Label', [UI.choice('cardChoice', '1', 'Option 1', 'Its description.', true), UI.choice('cardChoice', '2', 'Option 2', 'Its description.', false)], 'Choices.']] }],
      ['Inputs', { rows: [
        ['Label', UI.text({ placeholder: 'Text' }), 'Text.'],
        ['Label', UI.text({ value: 'secret', mask: true }), 'Hidden.'],
        ['Label', UI.number({ value: 10, prefix: '£', min: 0, step: 1 }), 'Money.'],
        ['Label', UI.date('2026-01-01'), 'Date.'],
        ['Label', UI.search('Search', function () {}), 'Search.'],
        ['Label', UI.pathPicker({ placeholder: 'Folder' }), 'Folder Picker.']] }],
      ['Form', { body: UI.form({ saveLabel: 'Save', fields: [
        { key: 'text', label: 'Label', required: true, placeholder: 'Text' }, { key: 'money', label: 'Label', type: 'money', placeholder: '0' },
        { key: 'date', label: 'Label', type: 'date' }, { key: 'option', label: 'Label', type: 'select', options: [['1', 'Option 1'], ['2', 'Option 2']] }],
        onSave: function (v) { return work(600).then(function () { notify('Saved.', 'success'); }); } }) }]] }); },
    function () {
      var card = { title: 'Card Grid' }, tiles = [   // any of: a Tile, a Stat Tile (value) or Figures (figures)
        { title: 'Title', value: '10', note: 'Subtitle' }, { title: 'Title', note: 'Text content.', kind: 'info' },
        { title: 'Title', note: 'Text content.', kind: 'success' }, { title: 'Title', figures: [['Label', 1], ['Label', 2], ['Label', 3]] },
        { title: 'Title', note: 'Text content.', kind: 'warning' }, { title: 'Title', note: 'Text content.', kind: 'danger' }];
      card.tabs = [['Grid', { tiles: tiles }], ['Carousel', { tiles: tiles, view: 'carousel' }]];   // as many to a row as fit, or one at a time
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
  var about = function () { UI.modal({ title: 'Title', body: UI.para('Text content.') }); };
  var footerExamples = [
    ['Updated & Source', function () { return Footers.updated('Updated 2 minutes ago', ['Source', 'https://getbootstrap.com']); }],
    ['Usage', function () { return Footers.usage([
      { api: 'Title', info: about, level: ['Low', 'success', 'Text content.'], costs: [['Text content.']],
        used: 40, limit: 100, text: '40 of 100 used · 60 left', right: ['Text content.', 'Subtitle'] },
      { api: 'Title', info: about, level: ['High', 'danger', 'Text content.'], costs: [['Text content.']],
        used: 94, limit: 100, text: '94 of 100 used · 6 left', right: ['Text content.', 'Subtitle'] }]); }],
    ['Pagination', function () { return Footers.pagination(UI.table({ pageSize: 3,
      columns: [{ key: 'name', label: 'Name' }], rows: [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return { name: 'Item ' + n }; }) })); }],
    ['Info & Danger Zones', function () { return Footers.side([
      Footers.zone('info', 'Info Zone', ['Text content.'], UI.button('Button', { kind: 'info', size: 'sm', onClick: about })),
      Footers.zone('danger', 'Danger Zone', ['Text content.', ['Bold text.', true]], UI.button('Delete', { kind: 'danger-block', size: 'sm', onClick: function () {
        UI.confirm({ title: 'Title', danger: true, block: ['Text content.', ['Bold text.', true]], ok: 'Delete', typeToConfirm: 'DELETE' });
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
