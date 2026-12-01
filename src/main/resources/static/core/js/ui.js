// The UI kit: the building blocks every page is made of, so each looks the same wherever it's used (and in every app
// built on the template). The demo app's Templates page (/templates) shows each one live, in the theme picked.
//
// Rule        titles (page, card, pop-up, block, box, figures, empty state) show a capital for every word: "A Card With
//               Search". The kit does it (class ui-title), so write them that way too.
//
// Layout      UI.page(title, buttons)              the page's title, its buttons on the right (a toolbar)
//             UI.card({title, tabs, body, footer, updated, source})  a card: theme header (tabs on its right), body,
//               footer: when it was updated on the left, where it's from on the right (source: [name, url]), muted;
//               search: [placeholder, onInput] puts a search box in the header (card.search is its input);
//               card.loading() shows a sliding bar under the header, card.loading(0.4 | [2, 5]) fills it, (false) hides it
//               tabs: [[id, label, body, onOpen]]: onOpen(pane) runs each time a tab is clicked (e.g. to load it);
//               remember: a key: the tab picked last opens again next time
//               image: url or [url, description] shows a square picture, in a border, on the right of the content
//               actions: [UI.headButton(icon, title, onClick)] small icons next to the title (e.g. Pause / Play);
//               live: card.bump(tabId) +N on a tab; card.updatedAt(date) "Updated 12 seconds ago", counting;
//               card.nextRefresh(ms) fills the bar under the header until the next refresh
//             UI.timeline(items, {live})           one thin line per thing that happened, newest on top (the betting app's
//               commentary): {time, text, detail, initials, kind, flash}; .add(item): slides in, glows, NEW; .live(false)
//               when paused (no blinking dot)
//             UI.inline([pieces])                  pieces side by side on a line (e.g. buttons, badges)
//             UI.heading(text)                     a sub-heading inside a card, splitting it into parts (no space above the first)
// Buttons     UI.button(label, {kind, size, icon, title, onClick})   kind: theme | outline | secondary | danger | info |
//               success | warning | danger-block (the last four: filled with their block's colour, for inside a block).
//               An onClick that returns a promise makes the button busy (a spinner, turned off) until it's done.
//             UI.busy(button, promise)             the same for any button
//             UI.iconButton(icon, title, onClick)   a small button that's just an icon (ⓘ, eye...)
//             UI.icon(name)                        an icon: info, eye, eyeOff, x, plus, refresh, check, warning, search
// Links       UI.link(text, href, {external, inBlock, onClick})   grey and underlined; in a block, its colour
// Messages    UI.block(kind, title, points, button) a coloured block (info | success | warning | danger): bold title, short
//               bullets ([text, true]: bold; {text, points}: with bullets, or links, under it) or a sentence, a button inside
//             notify(text, kind), progress(id, text)   pop-up messages, top right (app.js)
// Pop-ups     UI.modal({title, body, buttons})   a pop-up made on the spot (a long body scrolls inside); the wide size is
//               only for UI.profile
//             UI.confirm({title, block, boxes, ok, danger, typeToConfirm})   asks first: resolves true (OK) or false
//             UI.details({title, facts: [[label, value]], note, body})   a details pop-up: one record's facts, as rows
//             UI.profile({title, subtitle, initials, image, facts, badges, stats, sections, tabs})   a profile pop-up:
//               a picture (or initials), name and a line under it, badges, stat tiles, then boxes of figures or tabs
//               (a player, a team, an account, a workout...)
//             UI.box(title, items, link)           a bordered box (pop-ups put them side by side): bold name, muted bullets
//             UI.figures(title, rows)              a box of figures: [[label, value, badge]] (badge: [text, kind])
// Tables      UI.table({columns, rows, search, totals, empty, sort, onRow, actions, pageSize})   (.add(row): a new row on top,
//               highlighted; onRow(row): the whole row opens it; actions: [[icon, title, onClick(row)]] e.g. edit, trash;
//               .remove(row), .redraw())
// Grids       UI.grid([UI.tile({title, note, kind, buttons}) or the same as an object], minRem)   tiles as many to a row
//               as fit, the same height, their buttons at the bottom
// Forms       UI.form({fields, values, onSave, onCancel, saveLabel})   a record's fields as rows, Save (checks first) and
//               Cancel; .values(), .fill(values), .reset()
// Charts      UI.chart({type: 'bar' | 'line', labels, values, format, title})   one series, in the theme's colour;
//               type 'pie': one whole in up to 6 parts (a donut, the total in the middle), a legend with each share   a data table: click a heading to sort, a search box,
//               a totals row, an empty state; table.find(text) narrows it (e.g. from a card's search box), .refresh(rows)
//             UI.rows([[label, control, note]])    Settings-style rows: a bold label, its control, a muted note under it
// Inputs      UI.toggle(name, options, current, onPick)   theme-coloured buttons, one picked ([[value, label], ...])
//             UI.multiToggle(name, options, picked, onChange)   the same, several on, remembered next time (sticky)
//             UI.pathPicker({value, placeholder, start, buttons, onPick})   a path box with Browse… (the folder browser)
//             UI.onOff(name, on, onPick)           the On | Off toggle
//             UI.tiles(name, options, picked, onChange)   tick tiles: several picked ([[value, label, note], ...])
//             UI.choice(name, value, title, note, checked, badge)   a bordered radio choice: title (+ a green badge), note
//             UI.text({placeholder, value, mask, buttons}), UI.number({value, prefix, min, step}), UI.select(options,
//               value), UI.search(placeholder, onInput), UI.date(value)
// Bits        UI.badge(text, kind), UI.chip(text, onRemove), UI.progressBar(used, limit, text, right), UI.stat(label,
//             value, note, kind), UI.empty(title, text, button), UI.loading(text), UI.tooltip(element, text),
//             UI.code(text, {format})   a block of code, coloured, laid out neatly (format), copied with one click
//             UI.plural(3, 'call') "3 calls"
//             UI.usage({api, info, level, costs, used, limit, text, right}) an API's usage box (as Settings › APIs):
//               name ⓘ, Low / Medium / High badge, what things cost, its usage bar; UI.usages([...]) two side by side
// Files: this one is the kit's core (UI.el, UI.plural, UI.icon, UI.mark, UI.define); each part adds its pieces:
//   ui-layout.js (page, card, timeline, tiles, grid, carousel, form, heading, text) · ui-buttons.js (buttons, links,
//   blocks) · ui-popups.js (modal, details, profile, confirm, boxes, figures) · ui-tables.js (table, compare, rows) ·
//   ui-inputs.js (toggles, tiles, choice, text, number, select, search, date, path picker) · ui-charts.js (chart) ·
//   ui-bits.js (badge, chip, progress, usage, stat, empty, loading, tooltip, code)
// Loaded on every page (core/fragments.html's page head), after app.js and before the page's own scripts. Every part after this one.
window.UI = (function () {
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  /** Something to put in an element: an element as it is, text as text, a list of either. */
  function fill(parent, content) {
    if (content == null) return parent;
    (Array.isArray(content) ? content : [content]).forEach(function (c) {
      if (c == null) return;
      parent.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
    return parent;
  }

  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  // ---------------------------------------------------------------- icons

  // Bootstrap Icons, drawn inline (their colour follows the text's)
  var ICONS = {
    'chevron-left': ['M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0'],
    'chevron-right': ['M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708'],
    info: ['M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16',
           'm8.93 6.588-2.29.287-.082.38.45.083c.294.07.352.176.288.469l-.738 3.468c-.194.897.105 1.319.808 1.319.545 0 1.178-.252 1.465-.598l.088-.416c-.2.176-.492.246-.686.246-.275 0-.375-.193-.304-.533zM9 4.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0'],
    eye: ['M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8M1.173 8a13 13 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5s3.879 1.168 5.168 2.457A13 13 0 0 1 14.828 8q-.086.13-.195.288c-.335.48-.83 1.12-1.465 1.755C11.879 11.332 10.119 12.5 8 12.5s-3.879-1.168-5.168-2.457A13 13 0 0 1 1.172 8z',
          'M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M4.5 8a3.5 3.5 0 1 1 7 0 3.5 3.5 0 0 1-7 0'],
    eyeOff: ['M13.359 11.238C15.06 9.72 16 8 16 8s-3-5.5-8-5.5a7 7 0 0 0-2.79.588l.77.771A6 6 0 0 1 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13 13 0 0 1 14.828 8q-.086.13-.195.288c-.335.48-.83 1.12-1.465 1.755q-.247.248-.517.486z',
             'M11.297 9.176a3.5 3.5 0 0 0-4.474-4.474l.823.823a2.5 2.5 0 0 1 2.829 2.829zm-2.943 1.299.822.822a3.5 3.5 0 0 1-4.474-4.474l.823.823a2.5 2.5 0 0 0 2.829 2.829',
             'M3.35 5.47q-.27.24-.518.487A13 13 0 0 0 1.172 8l.195.288c.335.48.83 1.12 1.465 1.755C4.121 11.332 5.881 12.5 8 12.5c.716 0 1.39-.133 2.02-.36l.77.772A7 7 0 0 1 8 13.5C3 13.5 0 8 0 8s.939-1.721 2.641-3.238l.708.709zm10.296 8.884-12-12 .708-.708 12 12z'],
    x: ['M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708'],
    plus: ['M8 4a.5.5 0 0 1 .5.5v3h3a.5.5 0 0 1 0 1h-3v3a.5.5 0 0 1-1 0v-3h-3a.5.5 0 0 1 0-1h3v-3A.5.5 0 0 1 8 4'],
    refresh: ['M11.534 7h3.932a.25.25 0 0 1 .192.41l-1.966 2.36a.25.25 0 0 1-.384 0l-1.966-2.36a.25.25 0 0 1 .192-.41m-11 2h3.932a.25.25 0 0 0 .192-.41L2.692 6.23a.25.25 0 0 0-.384 0L.342 8.59A.25.25 0 0 0 .534 9',
              'M8 3c-1.552 0-2.94.707-3.857 1.818a.5.5 0 1 1-.771-.636A6.002 6.002 0 0 1 13.917 7H12.9A5 5 0 0 0 8 3M3.1 9a5.002 5.002 0 0 0 8.757 2.182.5.5 0 1 1 .771.636A6.002 6.002 0 0 1 2.083 9z'],
    check: ['M10.97 4.97a.75.75 0 0 1 1.07 1.05l-3.99 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425z'],
    warning: ['M7.938 2.016A.13.13 0 0 1 8.002 2a.13.13 0 0 1 .063.016.15.15 0 0 1 .054.057l6.857 11.667c.036.06.035.124.002.183a.2.2 0 0 1-.054.06.1.1 0 0 1-.066.017H1.146a.1.1 0 0 1-.066-.017.2.2 0 0 1-.054-.06.18.18 0 0 1 .002-.183L7.884 2.073a.15.15 0 0 1 .054-.057m1.044-.45a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767z',
              'M7.002 12a1 1 0 1 1 2 0 1 1 0 0 1-2 0M7.1 5.995a.905.905 0 1 1 1.8 0l-.35 3.507a.552.552 0 0 1-1.1 0z'],
    edit: ['M12.146.146a.5.5 0 0 1 .708 0l3 3a.5.5 0 0 1 0 .708l-10 10a.5.5 0 0 1-.168.11l-5 2a.5.5 0 0 1-.65-.65l2-5a.5.5 0 0 1 .11-.168zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207zm1.586 3L10.5 3.207 4 9.707V10h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293zm-9.761 5.175-.106.106-1.528 3.821 3.821-1.528.106-.106A.5.5 0 0 1 5 12.5V12h-.5a.5.5 0 0 1-.5-.5V11h-.5a.5.5 0 0 1-.468-.325'],
    trash: ['M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0z',
      'M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4zM2.5 3h11V2h-11z'],
    copy: ['M4 2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V2a1 1 0 0 0-1-1zM2 5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-1h1v1a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1v1z'],
    pause: ['M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5m5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5'],
    play: ['m11.596 8.697-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393'],
    search: ['M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001q.044.06.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1 1 0 0 0-.115-.1zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0']
  };
  function icon(name) {
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', '16'); svg.setAttribute('height', '16'); svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'currentColor'); svg.setAttribute('aria-hidden', 'true');
    (ICONS[name] || ICONS.info).forEach(function (d) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.appendChild(p); });
    return svg;
  }


  /**
   * Template Overlay (inspect.js): each piece made from the kit says which template it is (data-ui) and the options it
   * was made with (data-ui-opts), so the overlay can name it. mark(node, name, opts): an app can name its own pieces.
   */
  function mark(made, name, opts) {
    var node = made && (made.nodeType === 1 ? made : made.el);
    if (!node || !node.setAttribute) return made;
    node.setAttribute('data-ui', name);
    if (opts && typeof opts === 'object' && !Array.isArray(opts) && !opts.nodeType) {
      var keys = Object.keys(opts).filter(function (k) { return opts[k] !== undefined && opts[k] !== null && opts[k] !== false; });
      if (keys.length) node.setAttribute('data-ui-opts', keys.join(', '));
    }
    return made;
  }
  /** The kit's pieces as the overlay names them (buttons, badges, links and the like are left out: too many to label). */
  var NAMES = { page: 'Page Title', card: 'Card', table: 'Table', rows: 'Rows', compare: 'Compare', usage: 'Usage',
    usages: 'Usages', timeline: 'Timeline', chart: 'Chart', grid: 'Grid', tiles: 'Tiles', tile: 'Tile', carousel: 'Carousel', form: 'Form',
    pathPicker: 'Path Picker', toggle: 'Toggle', multiToggle: 'Sticky Toggle', onOff: 'On / Off', choice: 'Choice',
    select: 'Select', search: 'Search', text: 'Text Input', number: 'Number Input', date: 'Date Input', block: 'Block',
    box: 'Box', boxes: 'Boxes', figures: 'Figures', code: 'Code', progressBar: 'Progress Bar', stat: 'Stat', empty: 'Empty',
    inline: 'Inline', heading: 'Heading', para: 'Text', loading: 'Loading', button: 'Button', iconButton: 'Icon Button', link: 'Link',
    badge: 'Badge', chip: 'Chip', avatar: 'Avatar', columns: 'Columns', headButton: 'Head Button' };
  /**
   * define({name: fn}): a part of the kit adds its pieces (ui-layout.js, ui-tables.js...): each named one (NAMES) marks
   * what it makes for the overlay; the plain one is kept too (UI._raw), for the kit's own use where it isn't named.
   */
  var raw = {};
  function define(fns) {
    Object.keys(fns).forEach(function (k) {
      var make = fns[k];
      raw[k] = make;
      api[k] = NAMES[k] ? function (first) { return mark(make.apply(this, arguments), NAMES[k], first); } : make;
    });
  }
  var api = { el: el, plural: plural, icon: icon, mark: mark, define: define, _raw: raw,
    _core: { el: el, fill: fill, plural: plural, icon: icon, mark: mark, NAMES: NAMES } };
  return api;
})();
