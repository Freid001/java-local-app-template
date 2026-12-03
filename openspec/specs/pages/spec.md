# pages Specification

## Purpose
The template's own pages and where they lead: the start address, Home, Settings and the gallery. Light on purpose:
what each page offers, not its layout or wording (those follow the ui-kit spec).

## Requirements

### Requirement: The start address
`/` SHALL lead to Setup until the app is set up, and then to the app's home page (`local-app.home`).

Checked by: `PagesTest`

#### Scenario: Before and after setup
- **WHEN** `local-app.home` is `/notes` and nothing is set up yet
- **THEN** `/` redirects to `/setup`, and once set up it redirects to `/notes`

### Requirement: The template's home page
`/home` SHALL show the template's own home page, for an app that hasn't made one yet.

Checked by: `PagesTest`

#### Scenario: Template on its own
- **WHEN** the app is set up and `/home` is opened
- **THEN** the page opens (200)

### Requirement: Settings
Settings SHALL offer General (with a Debugging tab only when debug tools are on), Storage with Clear Data and Delete Local Storage, API Keys when the app has any, Reset Default Settings, and the app's own `settingsCards`.

Checked by: `PagesTest`

#### Scenario: An app with a key and a card
- **WHEN** the app declares one API key and a `settingsCards` slot
- **THEN** Settings shows API Keys, the app's card, Clear Data, Delete Local Storage and Reset Default Settings

### Requirement: The gallery stays out of the menu
The Components and Templates pages SHALL open at `/ui/components` and `/ui/templates` while debug tools are on, and SHALL NOT be in the top bar.

Checked by: `PagesTest`, `DebugToolsOffTest`

#### Scenario: Debug tools on
- **WHEN** debug tools are on and the app's page is open
- **THEN** `/ui/templates` opens, and the top bar has no link to it
