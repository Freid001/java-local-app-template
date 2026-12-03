# Java Local App Template

The base of Java apps that run **locally on your own computer**: a Spring Boot app that only this computer can
open (127.0.0.1), with a browser UI (Thymeleaf, Bootstrap), keeping everything in **one SQLite file you choose**.

An app built on it gets these, ready made and kept up to date in one place:

- **Setup**: a new install's steps (General, Storage, API Keys, then the app's own).
- **Settings**: General (theme, plus the app's rows), Storage (where the data's kept, Clear Data, Delete Local
  Storage), API Keys, then the app's own cards. Reset Default Settings.
- **Storage**: one `.db` file in a place you pick (Documents, OneDrive or anywhere, with the app's own folder
  browser). Its location is remembered in the system registry (Java's per-user preferences). Moving it copies the
  data. The database is backed up before each upgrade.
- **API keys**: a masked box with Show, Save (tries the key first) and Remove, an ⓘ pop-up (what the API's for,
  its plans, where to get a key), and API usage counts. Keys are kept in the local database, never in a file.
- **The look**: the top bar, cards, pop-ups, toasts (`notify`, `progress`), seven colour themes, and the UI kit
  (blocks, boxes, toggles, choices).
- **Desktop mode**: double-click the jar and it opens the browser. It puts an icon by the clock, writes its log to a
  file, and a second start just opens the browser. It can also be packaged as a Windows .exe.

## Try it on its own

```
mvn spring-boot:run
```

Then open http://localhost:8600. It's a blank app: Setup, Settings, **Components** (`/ui/components`: the small pieces:
inputs, buttons, badges…) and **Templates** (`/ui/templates`: what's built from them: notifications, pop-ups, cards,
card footers), each live with its code to copy, and the themes to switch between at the top. Those two pages are the
template's own, so every app built on it has them too (not in its menu: linked from Settings → Template Overlay).

## Build an app on it

### 1. Get the jar

**On this computer:**

```
mvn install
```

That puts it in your local Maven repository (`~/.m2`), where your apps find it. Run it again after changing the template.

**From GitHub:** use JitPack (public repos) or GitHub Packages.

### 2. Make it the app's parent (pom.xml)

```xml
<parent>
  <groupId>io.github.freid001</groupId>
  <artifactId>java-local-app-parent</artifactId>
  <version>0.1.0-SNAPSHOT</version>
  <relativePath />
</parent>
<artifactId>my-app</artifactId>
<name>My App</name>
<properties>
  <app.version>1.0.0</app.version>
  <app.upgradeUuid>a UUID of its own, made once</app.upgradeUuid>
</properties>
```

The parent (`parent/pom.xml`, installed by the template's `mvn install`) brings the template, Spring Boot web,
Thymeleaf and SQLite, compiles it, and builds it, with the app's icon from `packaging/icon.ico`:

| | |
|---|---|
| `mvn package` | `target/My App.jar`: double-click it to run (needs Java) |
| `mvn package -Pwindows` | `target/dist/My App/My App.exe`: a folder to zip and give to anyone (has its own Java) |
| `mvn package -Pinstaller` | `target/dist/My App-1.0.0.msi`: installs with a desktop shortcut and a Start menu entry (needs the [WiX Toolset](https://wixtoolset.org)) |

Made with the JDK's own `jpackage` (run by Apache's antrun plugin), so build the Windows ones on Windows. Started any
of these ways it's a desktop app: the browser opens at it, and its icon sits by the clock.

(Or just add `java-local-app-template` as a dependency and build it yourself.)

### 3. Start the app with it

```java
@SpringBootApplication
public class NotesApplication {
    public static void main(String[] args) {
        LocalApp.run(NotesApplication.class, args);
    }
}
```

### 4. Say who the app is (application.yaml)

```yaml
local-app:
  name: Notes                     # title, top bar, messages; the data goes in Documents/Notes/notes.db
  publisher: yourname             # registry node yourname/notes; log in ~/.yourname/notes/app.log
  home: /notes                    # where the app opens once set up
  about: https://github.com/you/notes     # Setup's "Read more" (optional)
  description: Notes keeps your notes on your computer...   # Setup's welcome (optional)
  text:                           # what Clear Data / Delete / Reset say (optional)
    clear: [Clears your notes, Keeps your settings and API keys]
server:
  port: 8601
settings:
  defaults:                       # change any setting's default (see SettingsDefaults)
    theme: blue
```

### 5. Add the app's own pieces: beans

| What | How |
|---|---|
| Its pages in the top bar | `@Bean NavItem notes() { return new NavItem("Notes", "/notes", 10); }` |
| Its tables | an `AppSchema` bean: `tables()`, `migrations()` (versioned, backed up first), `keptOnClear()` |
| An API it needs a key for | an `ApiKey` bean: name, label, where to get a key, uses, plans, `check()`. Read the key with `apiKeys.key("name")` |
| A setting, in one line | an `AppSetting` bean (`AppSetting.onOff / choice / many`): saved, reset, sent in `GET /api/settings` and drawn in Settings → General (or `.placed()`: wherever the page has `setting-{key}`); read it with `AppSettings.isOn / choice / many` |
| Its other settings and their defaults | a `SettingsDefaults` bean, then `settings.get / isOn / values / save` |
| Its settings on the page | a `SettingsValues` bean adds them to `GET /api/settings` |
| Something else needed before it's set up | a `ReadyCheck` bean |
| Pieces of its own on the template's pages | `UiSlot` beans (below) |

Its own pages use the template's head and top bar:

```html
<head th:replace="~{core/fragments :: pageHead}"></head>
<body>
<nav th:replace="~{core/fragments :: navbar}"></nav>
```

Until the app is set up, its pages go to Setup.

### Slots: the app's pieces in the template's pages

A `UiSlot` puts a Thymeleaf fragment of the app's into a named place:

```java
@Bean UiSlot generalRows() { return new UiSlot("generalRows", "notes/settings", "generalRows", 10); }
@Bean UiSlot profileStep() { return new UiSlot("setupSteps", "notes/setup", "profile", 10, "Profile"); }
```

| Slot | Where |
|---|---|
| `head` | every page's head (the app's own styles, scripts) |
| `navEnd` | the right of the top bar |
| `generalRows` | Settings' General card and Setup's first step: table rows (`<tr>`) after Theme |
| `settingsCards` | Settings: cards after Storage and API Keys |
| `setupSteps` | Setup: a step each (its title, and its fragment as the card's body) |
| `keysIntro` | Setup's API Keys step: what the keys are for |
| `keysCard` | Settings: in place of the API Keys card (it must have an element with `id="keys"`) |
| `clearBoxes`, `resetBoxes`, `deleteBoxes` | the Clear Data, Reset and Delete pop-ups: boxes under their block |
| `pageEnd` | Setup and Settings: the app's scripts and pop-ups |

The app's script on Setup and Settings (in `pageEnd`) uses `window.Settings`. For example:
`Settings.onLoad(s => Settings.onOff('sounds', s.sounds, on => App.sendJson('/api/notes/sounds?on=' + on)))`.

## How the UI is built

- **Page head and top bar:** `templates/core/fragments.html`. Styles are in `static/core/css/app.css` (an app adds
  its own stylesheet in the `head` slot).
- **Shared pieces:** `templates/core/parts.html` holds the General rows, the pop-ups and the scripts of Setup and Settings.
- **Helpers:** `static/core/js/app.js`:
  - `App.el`, `App.getJson`, `App.sendJson`
  - `notify(text, type)`, `progress(id, text)`
- **Card and footer templates:** `static/core/js/cards.js`: `Cards.basic`, `tabs`, `table`, `chart`, `inputs`,
  `loading`, `grid`, and `Footers.updated`, `usage`, `zone` (Danger / Info Zone), `pagination`. Use one with your own
  data (and any card takes a footer); they're on every page, and the Templates page shows each with its code.
- **Template Overlay:** Settings → General (in any app built on this): an overlay on every page that outlines each part
  made from the parent and names it: templates in green (e.g. Card Table), components on their own in blue, and
  what's made in the app itself in red ("In App"); the button in the corner counts them, and shows or hides each kind.
  Click a name to open its example on the Templates or Components page (a new tab,
  unless you're on it), outlined. Every kit piece names itself (`data-ui`);
  `UI.mark(node, name)` names an app's own piece. `static/core/js/inspect.js`.
- **UI kit:** `static/core/js/ui.js` (every piece listed at the top of the file). Run the template and open
  **Components** and **Templates** to see each one live, with its code:
  - **Cards:** `UI.card` with tabs, a search box, a picture, icons next to the title (`UI.headButton`), a loading bar,
    and "Updated … ago" / source in the footer; `UI.heading` for parts inside a card
  - **Tables:** `UI.table` (sort, search, totals, new rows highlighted, rows that open, Edit / Delete icons);
    `UI.rows` for Settings-style rows
  - **Inputs:** `UI.toggle`, `UI.multiToggle` (several on, remembered), `UI.onOff`, `UI.tiles`, `UI.choice`, `UI.text`,
    `UI.number`, `UI.select`, `UI.search`, `UI.date`; `UI.form` for a whole record (checks before saving)
  - **Buttons and links:** `UI.button` (main, outline, cancel, delete; small; busy while it works), `UI.iconButton`,
    `UI.link`
  - **Pop-ups:** `UI.modal` (Basic), `UI.details` (Detailed), `UI.confirm` (Confirmation, Danger Confirmation)
  - **Notifications and blocks:** `notify`, `progress` (app.js), `UI.block`, `UI.box`
  - **Live updates:** `UI.timeline` (newest on top, NEW, +N on the tab), `card.nextRefresh`, `card.updatedAt`
  - **Charts and usage:** `UI.chart` (bar, line, pie), `UI.usage` / `UI.usages` (an API's allowance)
  - **Bits:** `UI.badge`, `UI.chip`, `UI.progressBar`, `UI.stat`, `UI.figures`, `UI.empty`, `UI.loading`,
    `UI.tooltip`, `UI.icon`, `UI.plural`
- **Folder picker:** `static/core/js/folder-picker.js` (`FolderPicker.pick(start)`).

Wording conventions:
- Keep labels short and consistent.
- Capitalise button labels ("Clear Data").
- Pop-ups repeat the page's block, without its title.
- Cost lines read with the number first ("12 credits per refresh", "(max)" rather than "up to").
- Titles have a capital for every word ("Card Table", "A Card With Search"); the kit does this for its titles.
- A short line above each setting or choice says what it's for.

## Tests

```
mvn test                       # Java, including PagesTest: a whole app with pieces of its own
node --test src/test/js/       # the scripts, in a small fake browser (no npm install needed); an app's tests
                              # use the same loader (src/test/js/load-scripts.js: dir, kit) from this folder
```

## Layout

```
src/main/java/io/github/freid001/localapp/
  LocalApp, AppInfo            starting the app; who it is (application.yaml's local-app)
  config/                      DebugProperties (local-app.debug: tools, tracing)
  controller/                  Home, Gallery, Settings, AppSettings, AppStatus: the pages and /api endpoints
  service/                     Settings, ApiKeys, StorageService, SetupState, AppSettings
  repository/                  Store (the SQLite file, Flyway), SettingsRepository, AppSchema, StorageLocation
  model/                       SettingsApi (JSON answers), Theme, ApiKey, AppSetting, NavItem, UiSlot
  web/                         PageModel (every page's model), SetupGate, ApiErrors, UiSlots
  debug/                       Tracing, ServerTiming, ApiCalls, ApiDocs (only when local-app.debug.tools is on)
  desktop/, json/              DesktopMode (browser, icon by the clock, log file); JSON helpers
src/main/java/io/github/freid001/localappdemo/   the template on its own (mvn spring-boot:run)
src/main/resources/templates/core/, static/core/  its pages, styles, scripts and Bootstrap
```
