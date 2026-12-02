package io.github.freid001.localapp.settings;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;

import io.github.freid001.localapp.json.Json;

/**
 * The app's declared settings (its AppSetting beans): read them (isOn, choice, many), and the template's part of the
 * Settings page for them: in GET /api/settings ({@code appSettings}: each with its value), and
 * {@code POST /api/settings/app/{key}?value=...} (MANY: comma-separated, or empty for none) to change one.
 * The page templates list the General card's with {@code @appSettings.general()}.
 */
@Tag(name = "Settings")
@Controller("appSettings")
public class AppSettings implements SettingsValues {

    private final Settings settings;
    private final Map<String, AppSetting> declared = new LinkedHashMap<>();

    @Autowired
    public AppSettings(Settings settings, ObjectProvider<AppSetting> declared) {
        this(settings, declared.orderedStream().toList());
    }

    /** For tests: these settings. */
    public AppSettings(Settings settings, List<AppSetting> declared) {
        this.settings = settings;
        declared.forEach(a -> this.declared.put(a.key(), a));
    }

    private org.springframework.context.ApplicationEventPublisher events;

    @Autowired(required = false)
    public void setEvents(org.springframework.context.ApplicationEventPublisher events) {
        this.events = events;
    }

    /** Published when a setting is changed on the page (POST /api/settings/app/{key}). */
    public record Changed(String key) {
    }

    /** Their defaults, as the template's (so a new database and Reset Default Settings save them). */
    @Component
    public static class Defaults implements SettingsDefaults {
        private final List<AppSetting> declared;

        @Autowired
        public Defaults(ObjectProvider<AppSetting> declared) {
            this.declared = declared.orderedStream().toList();
        }

        /** For tests. */
        public Defaults(List<AppSetting> declared) {
            this.declared = declared;
        }

        @Override
        public Map<String, String> values() {
            Map<String, String> out = new LinkedHashMap<>();
            declared.stream().filter(a -> a.kind() != AppSetting.Kind.MANY).forEach(a -> out.put(a.key(), a.defaults().get(0)));
            return out;
        }

        @Override
        public Map<String, List<String>> lists() {
            Map<String, List<String>> out = new LinkedHashMap<>();
            declared.stream().filter(a -> a.kind() == AppSetting.Kind.MANY).forEach(a -> out.put(a.key(), a.defaults()));
            return out;
        }
    }

    /** The General card's, in order (Settings and Setup draw a row for each). */
    public List<AppSetting> general() {
        return declared.values().stream().filter(AppSetting::general)
                .sorted(Comparator.comparingInt(AppSetting::order)).toList();
    }

    public List<AppSetting> all() {
        return List.copyOf(declared.values());
    }

    // ---------------------------------------------------------------- reading them

    /** An On | Off setting. */
    public boolean isOn(String key) {
        return settings.isOn(of(key).key());
    }

    /** A one-of-a-few setting's value (its default if what's saved isn't one of its options). */
    public String choice(String key) {
        AppSetting a = of(key);
        String v = settings.get(key);
        return v != null && a.allows(v) ? v : a.defaults().get(0);
    }

    /** An any-of-a-few setting's values, in the options' order. */
    public List<String> many(String key) {
        AppSetting a = of(key);
        List<String> saved = settings.saved(key + "-picked").isPresent() || !settings.values(key).isEmpty()
                ? settings.values(key) : a.defaults();
        return a.options().stream().map(o -> o.get(0)).filter(saved::contains).toList();
    }

    // ---------------------------------------------------------------- changing one

    /** Saves a value: ON_OFF "on" / "off" (or true / false), CHOICE one option, MANY any (comma-separated, or empty). */
    public void set(String key, String value) {
        AppSetting a = of(key);
        switch (a.kind()) {
            case ON_OFF -> {
                String v = "true".equals(value) ? "on" : "false".equals(value) ? "off" : value;
                if (!a.allows(v)) {
                    throw new IllegalArgumentException(a.label() + " is On or Off");
                }
                settings.setOn(key, "on".equals(v));
            }
            case CHOICE -> {
                if (!a.allows(value)) {
                    throw new IllegalArgumentException(a.label() + " can't be " + value);
                }
                settings.save(key, value);
            }
            case MANY -> {
                List<String> picked = value == null || value.isBlank() ? List.of() : List.of(value.split(","));
                for (String v : picked) {
                    if (!a.allows(v)) {
                        throw new IllegalArgumentException(a.label() + " can't include " + v);
                    }
                }
                settings.transaction(() -> {
                    settings.saveValues(key, a.options().stream().map(o -> o.get(0)).filter(picked::contains).toList());
                    settings.save(key + "-picked", "on");   // (none picked is a choice too)
                });
            }
        }
    }

    @Operation(summary = "Change one of the app's own settings", description = "A setting the app declares (listed in GET /api/settings appSettings). Answers {key, value}.", parameters = {@Parameter(name = "key", description = "The setting's key", example = "live-refresh"), @Parameter(name = "value", description = "on / off, or one of its options (several: comma-separated)", example = "2")})
    @PostMapping("/api/settings/app/{key}")
    @ResponseBody
    public ResponseEntity<String> change(@PathVariable String key, @RequestParam(defaultValue = "") String value) {
        set(key, value);
        if (events != null) {
            events.publishEvent(new Changed(key));   // whatever keeps it in memory reads it again
        }
        return Json.ok(Map.of("key", key, "value", valueOf(of(key))));
    }

    /** In GET /api/settings: appSettings, each {key, label, kind, options, value, note, general}. */
    @Override
    public void addTo(Map<String, Object> out) {
        List<Map<String, Object>> list = new ArrayList<>();
        declared.values().forEach(a -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("key", a.key());
            m.put("label", a.label());
            m.put("kind", a.kind().name());
            m.put("options", a.options());
            m.put("value", valueOf(a));
            m.put("note", a.note());
            m.put("general", a.general());
            list.add(m);
        });
        out.put("appSettings", list);
    }

    private Object valueOf(AppSetting a) {
        return switch (a.kind()) {
            case ON_OFF -> isOn(a.key());
            case CHOICE -> choice(a.key());
            case MANY -> many(a.key());
        };
    }

    private AppSetting of(String key) {
        AppSetting a = declared.get(key);
        if (a == null) {
            throw new IllegalArgumentException("No setting " + key);
        }
        return a;
    }
}
