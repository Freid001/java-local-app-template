# Running locally and as a desktop app

[← Specs](README.md) · How: [desktop.md](../docs/desktop.md), [getting-started.md](../docs/getting-started.md) · Why: D1, D3

**For:** someone with no technical background downloads one file, runs it, and uses the app in their browser, on
their own computer only.

## Requirements

| Id | Requirement | Checked by |
|---|---|---|
| RUN-1 | An app's whole `main` is `LocalApp.run(App.class, args)`. The template's jar on the classpath switches it on (auto-configuration). | PagesTest |
| RUN-2 | It listens on 127.0.0.1 only, unless the app's config says otherwise. | LocalAppTest |
| RUN-3 | Default port 8600. An app sets its own with `server.port`. | AppInfoTest |
| RUN-4 | Who the app is (name, publisher, home, about, description) comes from `local-app.*` in `application.yaml`, with defaults for each. | AppInfoTest |
| RUN-5 | Started from its jar or `.exe`, it opens the browser at `http://<host>.localhost:<port>/` (`localhost` on a Mac). | DesktopModeTest |
| RUN-6 | In desktop mode it shows an icon by the clock (Open, Quit) and logs to `~/.<publisher>/<app>/app.log`. | DesktopModeTest (log path); the icon by hand |
| RUN-7 | Started again while it's running, it only opens the browser. | **no test yet** |
| RUN-8 | Run with `mvn spring-boot:run`, it's an ordinary Spring Boot app (no browser, icon or log file). `-Dlocal-app.desktop` overrides the guess. | DesktopModeTest |
| RUN-9 | `mvn package` makes a runnable jar, `-Pwindows` a folder with its own Java and an `.exe`, and `-Pinstaller` an `.msi` that upgrades the previous one. | by hand |
| RUN-10 | While developing, pages show "Restart needed" once Java code, `application.yaml` or `pom.xml` changes since the start. Templates and static files don't count. | AppStatusController (by hand) |
| RUN-11 | Actuator exposes `/actuator/health` only. | LocalAppTest |

## Not yet

- Server mode (D16): Postgres, keys in a secrets store, sign-in, config in place of Setup's Storage step, Docker or Helm.
