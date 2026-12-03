# Extending: the app's own pieces

[← Contents](../README.md)

An app adds to the template by declaring **beans**. The template finds them by type, so the app never edits the
template's code. Put them in a `@Configuration` class in the app's `config` package (the betting app keeps its UI
beans in `BettingUi` and its API keys in `BettingApis`).

| What | Bean |
|---|---|
| A page in the top bar | [`NavItem`](#a-page-in-the-top-bar-navitem) |
| A setting in one line | [`AppSetting`](#a-setting-in-one-line-appsetting) |
| An API it needs a key for | [`ApiKey`](#an-api-the-app-needs-a-key-for) |
| Other settings, with defaults | [`SettingsDefaults`](#other-settings-settingsdefaults-and-settingsvalues) |
| Extra values in `GET /api/settings` | [`SettingsValues`](#other-settings-settingsdefaults-and-settingsvalues) |
| Something needed before it's set up | [`ReadyCheck`](#something-needed-before-its-set-up-readycheck) |
| Its own pieces on the template's pages | [`UiSlot`](ui.md#slots-the-apps-pieces-on-the-templates-pages) |
| Its tables | Flyway files: see [Storage](storage.md) |

## A page in the top bar: `NavItem`

```java
@Bean
NavItem notesNav() {
    return new NavItem("Notes", "/notes", 10);   // label, link, order (smaller is further left)
}
```

## A setting in one line: `AppSetting`

The template saves it, includes it in `GET /api/settings`, saves changes (`POST /api/settings/app/{key}`), resets it,
and draws its control in Settings → General and in Setup's first step.

```java
@Bean
AppSetting sounds() {
    return AppSetting.onOff("sounds", "Sounds", true, "Plays a sound when something happens.");
}

@Bean
AppSetting refresh() {
    return AppSetting.choice("refresh", "Refresh", "5", "How often it updates.",
            "1", "1 min", "5", "5 min", "0", "Off");          // [value, label] pairs
}

@Bean
AppSetting days() {
    return AppSetting.many("days", "Days", List.of("mon"), "Which days it runs.",
            "mon", "Mon", "tue", "Tue", "wed", "Wed");
}
```

Read them with `AppSettings`:

```java
@Service
public class Reminders {
    private final AppSettings settings;

    public Reminders(AppSettings settings) {
        this.settings = settings;
    }

    public boolean shouldPlaySound() {
        return settings.isOn("sounds");
    }

    public int refreshMinutes() {
        return Integer.parseInt(settings.choice("refresh"));
    }

    public List<String> days() {
        return settings.many("days");
    }
}
```

To react when one changes (for example, to reschedule a job):

```java
@EventListener
void changed(AppSettings.Changed e) {
    if (e.key().equals("refresh")) {
        reschedule();
    }
}
```

Options:

- `.order(n)` sets its place in the General card, after Theme and Mode.
- `.placed()` takes it out of the General card and draws it wherever the app's own page has
  `<div id="setting-refresh"></div>` (and its note in `setting-refresh-note`).

## An API the app needs a key for

Declare an `ApiKey`. Setup gets an API Keys step and Settings an API Keys card. The app counts as set up once every
key is saved.

```java
@Bean
ApiKey weatherKey(RestClient.Builder http, ApiKeys keys) {
    return new ApiKey() {
        public String name() { return "weather-api"; }            // saved as the setting key/weather-api
        public String label() { return "Weather API"; }
        public String getKeyUrl() { return "https://weather.example.com/account"; }
        public List<String> uses() { return List.of("Today's forecast", "The 7-day outlook"); }
        public List<String> plans() { return List.of("Free: 1,000 calls a day", "Pro: 100,000 calls a day"); }
        public String checkCost() { return "1 call"; }

        public Check check() {                                     // Save tries the key before keeping it
            try {
                http.build().get().uri("https://weather.example.com/v1/ping?key={k}", keys.key(name()))
                        .retrieve().toBodilessEntity();
                return Check.works(null);
            } catch (RuntimeException e) {
                return Check.fails("That key didn't work: " + e.getMessage());
            }
        }
    };
}
```

Read the key where it's used. Don't copy it into fields or logs:

```java
String key = apiKeys.key("weather-api");
```

Keys are kept in the local database only. They never go in `application.yaml`, a `.env` file or git.

## Other settings: `SettingsDefaults` and `SettingsValues`

For settings that need more than a toggle or a choice, the app saves and reads them with `Settings`, and declares
their defaults:

```java
@Bean
SettingsDefaults notesDefaults() {
    return () -> Map.of("page-size", "25", "sort", "newest");
}
```

```java
settings.get("page-size");             // "25" until changed
settings.save("sort", "oldest");
settings.values("pinned");             // a list setting, in order
settings.saveValues("pinned", List.of("a", "b"));
```

To include them in `GET /api/settings`, so the app's script on Setup and Settings can show them:

```java
@Bean
SettingsValues notesValues(Settings settings) {
    return out -> out.put("pageSize", settings.get("page-size"));
}
```

## Something needed before it's set up: `ReadyCheck`

Until every check passes, the app's pages go to Setup:

```java
@Bean
ReadyCheck profileChosen(Settings settings) {
    return () -> settings.saved("profile").isPresent();
}
```

Pair it with a Setup step (a `UiSlot` in `setupSteps`) where the user does what's missing. See [UI](ui.md).
