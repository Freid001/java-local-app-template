package io.github.clockworkcastle.quartermaster.service;

import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import io.github.clockworkcastle.quartermaster.model.SettingsDefaults;
import io.github.clockworkcastle.quartermaster.model.Theme;
import io.github.clockworkcastle.quartermaster.repository.SettingsRepository;
import io.github.clockworkcastle.quartermaster.repository.Store;

/**
 * The app's settings, saved in the database's settings table (one value each) and setting_values (a list's values,
 * in order). Every setting has a default: the template's (the theme) and the app's (SettingsDefaults beans), which
 * the app's application.yaml can change under settings.defaults. They're saved into a new database, and again by
 * Reset Default Settings; a setting not saved falls back to its default.
 * <p>
 * API keys are settings too (key/name, see ApiKeys): Reset Default Settings keeps them.
 */
@Service("localAppSettings")
public class Settings {

    private final Store store;
    private final SettingsRepository repository;
    private final Map<String, String> defaults = new LinkedHashMap<>();
    private final Map<String, List<String>> defaultLists = new LinkedHashMap<>();
    private final List<SettingsDefaults> apps;
    private volatile Theme theme;   // read on every page, so kept in memory

    @Autowired
    public Settings(Store store, SettingsRepository repository, ObjectProvider<SettingsDefaults> apps, Environment env) {
        this(store, repository, apps.orderedStream().toList(), env);
    }

    /** {@code env}: application.yaml's settings.defaults (null: the built-in defaults). Tests: on this Store. */
    public Settings(Store store, List<SettingsDefaults> apps, Environment env) {
        this(store, new SettingsRepository(JdbcClient.create(store.dataSource())), apps, env);
    }

    private Settings(Store store, SettingsRepository repository, List<SettingsDefaults> apps, Environment env) {
        this.store = store;
        this.repository = repository;
        this.apps = apps;
        defaults.put("theme", "black");
        defaults.put("mode", "auto");   // light, dark, or auto: as the computer is set
        apps.forEach(a -> {
            defaults.putAll(a.values());
            defaultLists.putAll(a.lists());
        });
        if (env != null) {
            Binder b = Binder.get(env);
            for (String k : List.copyOf(defaults.keySet())) {
                String v = env.getProperty("settings.defaults." + k);
                if (v != null) {
                    defaults.put(k, "true".equals(v) ? "on" : "false".equals(v) ? "off" : v);   // (YAML's on / off: true / false)
                }
            }
            for (String k : List.copyOf(defaultLists.keySet())) {
                b.bind("settings.defaults." + k, Bindable.listOf(String.class)).ifBound(v -> defaultLists.put(k, List.copyOf(v)));
            }
        }
        saveDefaultsIfNew();
    }

    // ---------------------------------------------------------------- reading and saving

    /** A setting's saved value (blank counts as none). */
    public Optional<String> saved(String name) {
        return repository.value(name);
    }

    /** A setting's value: saved, else its default (null if it has none). */
    public String get(String name) {
        return saved(name).orElse(defaults.get(name));
    }

    /** Saves one setting (replacing what was there). */
    public void save(String name, String value) {
        repository.save(name, value);
    }

    /** Runs {@code work} as one transaction: all of its settings are saved, or none (e.g. a few that go together). */
    public void transaction(Runnable work) {
        store.transaction(work);
    }

    /** Removes a saved setting (its default applies again). */
    public void remove(String name) {
        repository.remove(name);
    }

    /** An On | Off setting: on unless it's been switched off (or its default is "off"). */
    public boolean isOn(String name) {
        return !"off".equals(saved(name).orElse(defaults.getOrDefault(name, "on")));
    }

    public void setOn(String name, boolean on) {
        save(name, on ? "on" : "off");
    }

    /** A list setting's values in order (its defaults are saved into a new database, so they're there too). */
    public List<String> values(String setting) {
        return repository.values(setting);
    }

    /** Saves a list setting. */
    public void saveValues(String setting, List<String> values) {
        store.transaction(() -> repository.saveValues(setting, List.copyOf(new LinkedHashSet<>(values))));
    }

    private boolean hasValues(String setting) {
        return repository.hasValues(setting);
    }

    // ---------------------------------------------------------------- defaults

    /** The defaults in use (the app's, application.yaml's), lists included. */
    public Map<String, Object> defaults() {
        Map<String, Object> out = new LinkedHashMap<>(defaults);
        out.putAll(defaultLists);
        return out;
    }

    /** A setting's default (null if it has none). */
    public String defaultOf(String name) {
        return defaults.get(name);
    }

    /** A list setting's default (empty if it has none). */
    public List<String> defaultListOf(String name) {
        return defaultLists.getOrDefault(name, List.of());
    }

    /**
     * Once per database (a new one, or one from before this): each default not already saved is saved into it, so the
     * settings table has every setting; any already saved (the user's own) are left as they are.
     */
    public void saveDefaultsIfNew() {
        if (saved("defaults-saved").isPresent()) {
            return;
        }
        store.transaction(() -> {
            defaults.forEach((k, v) -> {
                if (saved(k).isEmpty()) {
                    save(k, v);
                }
            });
            defaultLists.forEach((k, v) -> {
                if (!hasValues(k)) {
                    saveValues(k, v);
                }
            });
            apps.forEach(a -> a.afterSaved(this));
            save("defaults-saved", "on");
        });
        theme = null;
    }

    /**
     * Reset Default Settings: every setting back to its default, saved into the database. Keeps the API keys (key/...);
     * the data and the database's location aren't settings, so stay.
     */
    public void resetToDefaults() {
        store.transaction(() -> {
            repository.removeAllButKeys();
            defaults.forEach(this::save);
            defaultLists.forEach(this::saveValues);
            apps.forEach(a -> a.afterSaved(this));
            save("defaults-saved", "on");
        });
        theme = null;   // (kept in memory: the default theme again straight away)
    }

    /** Another database opened (Storage: an existing one picked): what's kept in memory is read from it again. */
    public void reread() {
        theme = null;
    }

    // ---------------------------------------------------------------- theme

    public Theme theme() {
        Theme t = theme;
        if (t == null) {
            t = Theme.of(get("theme"));
            theme = t;
        }
        return t;
    }

    public void setTheme(String key) {
        if (!Theme.exists(key)) {
            throw new IllegalArgumentException("Unknown theme: " + key);
        }
        save("theme", key);
        theme = null;
    }

    // ---------------------------------------------------------------- mode

    /** Light or dark pages, or auto (as the computer is set). */
    public static final List<String> MODES = List.of("light", "dark", "auto");

    public String mode() {
        String m = get("mode");
        return MODES.contains(m) ? m : "auto";
    }

    public void setMode(String key) {
        if (!MODES.contains(key)) {
            throw new IllegalArgumentException("Unknown mode: " + key);
        }
        save("mode", key);
    }
}
