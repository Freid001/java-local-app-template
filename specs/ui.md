# UI: pages, slots and the kit

[← Specs](README.md) · How: [ui.md](../docs/ui.md) · Why: D5, D6

**For:** every app looks and behaves the same way, built from shared pieces rather than by hand.

## Requirements

| Id | Requirement | Checked by |
|---|---|---|
| UI-1 | Every page uses the template's head and top bar, with the app's `NavItem`s in order. | PagesTest |
| UI-2 | Every page is readable in every theme, in light and in dark mode. | by hand |
| UI-3 | An app adds to the template's pages only through slots (`UiSlot`): `head`, `navEnd`, `generalRows`, `settingsCards`, `setupSteps`, `keysIntro`, `keysCard`, `clearBoxes`, `resetBoxes`, `deleteBoxes`, `pageEnd`. | PagesTest |
| UI-4 | Every kit piece is shown live, with its code to copy, on the Components or Templates page. | templates.test.js |
| UI-5 | The Template Overlay outlines and names each part of a page as Template (green), Component (blue) or In App (red). Each kind can be shown or hidden. | inspect.test.js |
| UI-6 | Every kit piece names itself (`data-ui`), and `UI.mark` names an app's own piece. | inspect.test.js |
| UI-7 | No kit script is over 600 lines, and every kit part is loaded on every page, core first. | regressions.test.js |
| UI-8 | A GET already on its way isn't sent twice (`App.getJson`). | app.test.js |
| UI-9 | Wording: short labels, Capitalised Button Labels, titles with a capital for every word, a short line above each setting, cost lines with the number first. | review |
| UI-10 | Nothing to install: no npm and no build step. Scripts are tested with `node --test` and a fake DOM. | the tests themselves |
