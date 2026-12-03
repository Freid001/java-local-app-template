# Configuration

[← Contents](../README.md)

Everything is set in the app's `src/main/resources/application.yaml`. Every setting has a default, so an app only
writes what it changes. Values on the command line (`--server.port=9000`) win over the file.

## Who the app is: `local-app`

```yaml
local-app:
  name: Notes                 # title, top bar, messages (default "Local App")
  slug: notes                 # file and folder names (default: from the name)
  publisher: yourname         # registry node and log folder (default "local-apps")
  id: notes                   # registry key (default: the slug without dashes)
  host: notes                 # the browser opens http://notes.localhost:<port>/ (default: the id)
  home: /notes                # where the app opens once set up (default /home)
  about: https://github.com/you/notes                 # Setup's "Read more" link (optional)
  description: Notes keeps your notes on your computer...   # Setup's welcome text (optional)
  text:                       # what the Clear Data / Delete / Reset pop-ups say (optional)
    clear: [Clears your notes, Keeps your settings and API keys]
    delete: [Deletes the database file]
    reset: [Puts every setting back to its default]
```

Where things end up, for `name: Notes` and `publisher: yourname`:

| | |
|---|---|
| Data | the place chosen in Setup, e.g. `Documents/Notes/notes.db` |
| Its location | the registry: `HKEY_CURRENT_USER\Software\JavaSoft\Prefs\yourname\notes` (Windows) |
| Log file (desktop mode) | `~/.yourname/notes/app.log` |

## The server

```yaml
server:
  port: 8601                  # default 8600
```

`server.address` defaults to `127.0.0.1`, so only this computer can open the app. Leave it as it is unless you
really mean to open the app to others.

## Setting defaults: `settings.defaults`

Any setting's default, whether the template's or one the app declares, can be changed here:

```yaml
settings:
  defaults:
    theme: blue               # one of the seven themes
    mode: dark                # light, dark or auto
    sounds: "off"             # an app's AppSetting, by its key: on / off, or an option's value
```

These apply to a new database and to Reset Default Settings. Values someone has already saved stay as they are.

## Debug tools: `local-app.debug`

```yaml
local-app:
  debug:
    tools: true               # false: the trace and the API docs are left out altogether (a deployed app)
    tracing: true             # false: nothing is traced (no Server-Timing header, no "Trace:" log lines)
```

| `tools` | `tracing` | What you get |
|---|---|---|
| true | true | Developing: the trace in DevTools and the log, plus Swagger UI |
| true | false | Swagger UI only |
| false | (ignored) | Deployed: no trace, no `/v3/api-docs` or `/swagger-ui.html`, no Components / Templates pages, no Template Overlay |

With the tools on, Settings → Debugging shows whether Request Tracing is on (read-only, because the config decides
it) and links to the API docs. See
[Debugging and tracing](debugging.md).

## Storage: `store.file`

```yaml
store:
  file: C:/data/notes.db      # use this file and skip the choice in Setup (tests, a fixed install)
```

Usually left out, so the user picks the place in Setup.

## Spring settings the template sets for you

`LocalApp.run` sets these unless the app's own config says otherwise:

| Setting | Value | Why |
|---|---|---|
| `server.address` | `127.0.0.1` | Only this computer can open it |
| `server.port` | `8600` | |
| `spring.main.banner-mode` | `off` | |
| `management.endpoints.web.exposure.include` | `health` | Actuator: only `/actuator/health` |
| `springdoc.api-docs.enabled`, `springdoc.swagger-ui.enabled` | follow `local-app.debug.tools` | No API docs when deployed |

Worth setting in an app:

```yaml
spring:
  threads:
    virtual:
      enabled: true           # background jobs and requests on virtual threads
```

## An app's own settings

Put them in a `@ConfigurationProperties` record in the app's `config` package:

```java
@ConfigurationProperties("notes")
public record NotesProperties(@DefaultValue("50") int pageSize,
                              @DefaultValue("https://api.example.com") String apiUrl) {
}
```

```yaml
notes:
  page-size: 25
```

Then add `@ConfigurationPropertiesScan` to the application class, or `@EnableConfigurationProperties(NotesProperties.class)`
to a configuration class, and inject the record wherever it's needed.

API keys never go in `application.yaml`. Declare an `ApiKey` bean, and the user enters the key in Setup (see
[Extending](extending.md#an-api-the-app-needs-a-key-for)).
