# ui-kit Specification

## Purpose
How every app looks and behaves the same: the template's head and top bar, slots for the app's pieces, and a kit of
components and templates shown live with their code.

## Requirements

### Requirement: Shared head and slots
Every page SHALL use the template's head and top bar with the app's `NavItem`s in order. An app SHALL add to the template's pages only through slots (`head`, `navEnd`, `generalRows`, `settingsCards`, `setupSteps`, `keysIntro`, `keysCard`, `clearBoxes`, `resetBoxes`, `deleteBoxes`, `pageEnd`).

Checked by: `PagesTest`

#### Scenario: General row
- **WHEN** an app declares a `generalRows` slot with a Sync row
- **THEN** Settings → General shows Sync after Theme and Mode

### Requirement: Readable everywhere
Every page SHALL be readable in every theme, in light and dark mode.

Checked by: by hand

#### Scenario: Black theme, dark mode
- **WHEN** the Black theme is used in dark mode
- **THEN** headers and buttons turn light and text stays readable

### Requirement: The kit, shown live
Every kit piece SHALL be shown live with its code on the Components or Templates page, and SHALL name itself (`data-ui`), so the Template Overlay can outline it as Template (green), Component (blue) or In App (red).

Checked by: `templates.test.js`, `inspect.test.js`

#### Scenario: Overlay
- **WHEN** the overlay is on and a page has a Card Table and a hand-made div
- **THEN** the card is outlined green "Card Table" and the div red "In App"

### Requirement: Loading and failing look the same
A part waiting for data SHALL show the kit's Loading. A part that couldn't load SHALL say so in its own place, with the kit's Empty and how to try again, never a blank space. An empty list SHALL say it's empty. A failed action SHALL show a red message that stays until closed.

Checked by: `cards.test.js`, `ui.test.js`; the red message by hand

#### Scenario: A tab that fails, then works
- **WHEN** a card's tab fails to load, then its tab is clicked again and the load works
- **THEN** it first shows the kit's Empty where the content goes, then the content, with the message gone

### Requirement: Kit hygiene
No kit script SHALL be over 600 lines, every kit part SHALL load on every page with the core first, and a GET already on its way SHALL NOT be sent twice.

Checked by: `regressions.test.js`, `app.test.js`

#### Scenario: Same GET
- **WHEN** two cards ask for `/api/settings` at once
- **THEN** one request is made

### Requirement: Nothing to install
There SHALL be no npm install or front-end build. Scripts SHALL be tested with `node --test` and a fake DOM.

Checked by: the tests themselves

#### Scenario: Fresh checkout
- **WHEN** a developer has only Java, Maven and Node
- **THEN** `node --test "src/test/js/*.test.js"` runs every script test

### Requirement: Wording
Labels SHALL be short, button labels Capitalised, titles with a capital for every word, a short line above each setting, and cost lines with the number first.

Checked by: review

#### Scenario: Cost line
- **WHEN** a refresh costs 12 credits
- **THEN** it reads "12 credits per refresh", not "up to 12 credits"
