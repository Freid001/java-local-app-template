# local-running Specification

## Purpose
How an app built on the template runs: locally on the user's own computer, reachable only from it, and as a desktop
program when started from its jar or installer.

## Requirements

### Requirement: Only this computer can open it
The app SHALL listen on 127.0.0.1 unless the app's own configuration says otherwise, and SHALL expose only `/actuator/health` from Actuator.

Checked by: `LocalAppTest`

#### Scenario: Started with defaults
- **WHEN** an app starts without `server.address` set
- **THEN** it listens on 127.0.0.1 and `/actuator/health` is the only Actuator URL

### Requirement: One line to start an app
An app's `main` SHALL be `LocalApp.run(App.class, args)`, and the template's jar on the classpath SHALL switch the template on through auto-configuration.

Checked by: `PagesTest`

#### Scenario: A minimal app
- **WHEN** an app has only `LocalApp.run` and its own beans
- **THEN** Setup, Settings and the template's pages are there

### Requirement: Who the app is
The app's name, publisher, id, host, home and texts SHALL come from `local-app.*`, each with a default, and the port SHALL default to 8600.

Checked by: `AppInfoTest`

#### Scenario: Name only
- **WHEN** `local-app.name: Notes` is the only setting
- **THEN** the slug is `notes`, the publisher `local-apps`, the port 8600 and the home `/home`

### Requirement: Desktop start
Started from its jar or `.exe`, the app SHALL open the browser at `http://<host>.localhost:<port>/` (`localhost` on a Mac), show an icon by the clock with Open and Quit, and log to `~/.<publisher>/<app>/app.log`. Run with `mvn spring-boot:run`, it SHALL do none of these, unless `-Dlocal-app.desktop` says otherwise.

Checked by: `DesktopModeTest`; the icon by hand

#### Scenario: Double-clicked
- **WHEN** the Notes jar (publisher yourname, port 8601) is double-clicked on Windows
- **THEN** the browser opens `http://notes.localhost:8601/` and the log goes to `~/.yourname/notes/app.log`

#### Scenario: From Maven
- **WHEN** it's started with `mvn spring-boot:run`
- **THEN** no browser opens and it logs to the console

### Requirement: A second start opens the browser
Started again while it's running, the app SHALL only open the browser, and SHALL NOT start a second copy.

Checked by: `DesktopModeTest` (it finds the app already running by its name)

#### Scenario: Already running
- **WHEN** the jar is double-clicked while the app runs
- **THEN** the browser opens at the running app and no second server starts

### Requirement: Packaging
`mvn package` SHALL make a runnable jar, `-Pwindows` a folder with its own Java and an `.exe`, and `-Pinstaller` an `.msi` that replaces the previous version (same `app.upgradeUuid`).

Checked by: by hand

#### Scenario: Installer upgrade
- **WHEN** version 1.1.0's `.msi` is installed over 1.0.0
- **THEN** 1.0.0 is replaced and the data, kept where the user chose, is untouched

### Requirement: Restart needed
While developing, pages SHALL show "Restart needed" once Java code, `application.yaml` or `pom.xml` has changed since the start. Template and static file changes SHALL NOT count.

Checked by: `AppStatusControllerTest`

#### Scenario: Java changed
- **WHEN** a `.java` file is saved after the app started
- **THEN** `GET /api/app/status` reports it and the page shows Restart needed
