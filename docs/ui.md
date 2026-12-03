# UI: pages, slots and the kit

[← Contents](../README.md)

Pages are drawn on the server with Thymeleaf and styled with Bootstrap. A small JavaScript kit, served with every
page, builds the interactive parts. There's no build step and no npm.

To see every piece live, with its code to copy, run the template (`mvn spring-boot:run`) and open
**Components** (`/ui/components`) and **Templates** (`/ui/templates`). Like the Template Overlay, they're debug
tools: with `local-app.debug.tools: false` they aren't there.

## An app's page

```html
<!DOCTYPE html>
<html xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{core/fragments :: pageHead}"></head>
<body>
<nav th:replace="~{core/fragments :: navbar}"></nav>
<main class="container py-4">
  <div id="notes"></div>
</main>
<script th:src="@{/js/pages/notes.js}"></script>
</body>
</html>
```

```js
// static/js/pages/notes.js
App.getJson('/api/notes?limit=20').then(list => {
  const table = UI.table({
    columns: [{ key: 'title', label: 'Title' }, { key: 'savedAt', label: 'Saved', align: 'end' }],
    rows: list,
  });
  document.getElementById('notes').append(UI.card({ title: 'Recent Notes', body: [table] }));
}).catch(e => notify(e.message, 'danger'));
```

Where things go in an app:

| | |
|---|---|
| Its templates | `src/main/resources/templates/<app>/` (the betting app: `templates/betting/`), returned as `"<app>/notes"` |
| Its scripts | `static/js/shared`, `static/js/pages`, then one folder per feature |
| Its styles | its own stylesheet, added in the `head` slot |

The template's own files live in `templates/core/` and `static/core/`, so the names never clash.

## Slots: the app's pieces on the template's pages

A `UiSlot` bean puts a Thymeleaf fragment of the app's into a named place on one of the template's pages:

```java
@Bean UiSlot generalRows() { return new UiSlot("generalRows", "notes/settings", "generalRows", 10); }
@Bean UiSlot profileStep() { return new UiSlot("setupSteps", "notes/setup", "profile", 10, "Profile"); }
```

The arguments are: slot, template, fragment, order, and an optional title (Setup steps only).

```html
<!-- templates/notes/settings.html -->
<tr th:fragment="generalRows">
  <th>Sync</th>
  <td><div id="setting-sync"></div></td>
</tr>
```

| Slot | Where |
|---|---|
| `head` | Every page's head (the app's own styles and scripts) |
| `navEnd` | The right of the top bar |
| `generalRows` | Settings' General card and Setup's first step: table rows (`<tr>`) after Theme |
| `settingsCards` | Settings: cards after Storage and API Keys |
| `setupSteps` | Setup: one step each (its title, with its fragment as the card's body) |
| `keysIntro` | Setup's API Keys step: what the keys are for |
| `keysCard` | Settings: in place of the API Keys card (it must have an element with `id="keys"`) |
| `clearBoxes`, `resetBoxes`, `deleteBoxes` | The Clear Data, Reset and Delete pop-ups: boxes under their block |
| `pageEnd` | Setup and Settings: the app's scripts and pop-ups |

The app's script on Setup and Settings (in `pageEnd`) uses `window.Settings`:

```js
Settings.onLoad(s => Settings.onOff('sync', s.sync, on => App.sendJson('/api/notes/sync?on=' + on)));
```

## The JavaScript kit

| File | What's in it |
|---|---|
| `static/core/js/app.js` | `App.el`, `App.getJson`, `App.sendJson`; `notify(text, type)`, `progress(id, text)` |
| `static/core/js/ui.js` | The UI kit (each piece is listed at the top of the file) |
| `static/core/js/cards.js` | Card and footer templates: `Cards.basic`, `tabs`, `table`, `chart`, `inputs`, `loading`, `grid`; `Footers.updated`, `usage`, `zone`, `pagination` |
| `static/core/js/folder-picker.js` | `FolderPicker.pick(start)` |
| `static/core/js/inspect.js` | The Template Overlay |

The kit by kind:

- **Cards:** `UI.card` with tabs, a search box, a picture, icons beside the title (`UI.headButton`), a loading bar,
  and "Updated … ago" or a source in the footer. `UI.heading` for parts inside a card.
- **Tables:** `UI.table` (sort, search, totals, new rows highlighted, rows that open, Edit and Delete icons).
  `UI.rows` for Settings-style rows.
- **Inputs:** `UI.toggle`, `UI.multiToggle` (several on, remembered), `UI.onOff`, `UI.tiles`, `UI.choice`, `UI.text`,
  `UI.number`, `UI.select`, `UI.search`, `UI.date`. `UI.form` for a whole record (checks before saving).
- **Buttons and links:** `UI.button` (main, outline, cancel, delete; small; busy while it works), `UI.iconButton`,
  `UI.link`.
- **Pop-ups:** `UI.modal` (Basic), `UI.details` (Detailed), `UI.confirm` (Confirmation, Danger Confirmation).
- **Notifications and blocks:** `notify` and `progress` (app.js), `UI.block`, `UI.box`.
- **Live updates:** `UI.timeline` (newest on top, NEW, +N on the tab), `card.nextRefresh`, `card.updatedAt`.
- **Charts and usage:** `UI.chart` (bar, line, pie), and `UI.usage` / `UI.usages` (an API's allowance).
- **Bits:** `UI.badge`, `UI.chip`, `UI.progressBar`, `UI.stat`, `UI.figures`, `UI.empty`, `UI.loading`,
  `UI.tooltip`, `UI.icon`, `UI.plural`.

## Themes and modes

There are seven colour themes, each with light, dark and auto (auto follows the computer). The user picks in
Settings → General, and an app can change the default (`settings.defaults.theme`). Styles use the theme's CSS
variables, so an app's own styles should too, rather than fixed colours.

## Template Overlay

Settings → Debugging → Template Overlay outlines each part of the page and names it:

- what's built from a template, in green (e.g. Card Table);
- components on their own, in blue;
- what the app built itself, in red ("In App").

Click a name to open its example on the Templates or Components page. Every kit piece names itself (`data-ui`), and
`UI.mark(node, name)` names an app's own piece.

## Wording conventions

- Keep labels short and consistent.
- Capitalise button labels ("Clear Data").
- Pop-ups repeat the page's block, without its title.
- Cost lines put the number first ("12 credits per refresh"), and say "(max)" rather than "up to".
- Titles have a capital for every word ("Card Table", "A Card With Search"). The kit does this for its own titles.
- A short line above each setting or choice says what it's for.
