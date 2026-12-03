package io.github.clockworkcastle.quartermaster.support;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.prefs.Preferences;

import io.github.clockworkcastle.quartermaster.AppInfo;
import io.github.clockworkcastle.quartermaster.model.ApiKey;
import io.github.clockworkcastle.quartermaster.service.ApiKeys;
import io.github.clockworkcastle.quartermaster.service.Settings;
import io.github.clockworkcastle.quartermaster.model.SettingsDefaults;
import io.github.clockworkcastle.quartermaster.repository.StorageLocation;
import io.github.clockworkcastle.quartermaster.repository.Store;

/** Test helpers: an app, a database in a temporary folder, settings, a throwaway place for the location. */
public final class TestApp {

    private TestApp() {
    }

    public static final AppInfo APP = AppInfo.of(Map.of("local-app.name", "Test App", "local-app.publisher", "local-app-tests"));

    /** A fresh database in a test's temporary folder (close it after the test so the folder can be deleted). */
    public static Store store(Path dir) {
        return new Store(dir.resolve("test.db"));
    }

    public static Settings settings(Store store, SettingsDefaults... apps) {
        return new Settings(store, List.of(apps), null);
    }

    /** A throwaway preferences node (remove it after the test). */
    public static Preferences prefs() {
        return Preferences.userRoot().node("local-app-tests/test-" + UUID.randomUUID());
    }

    public static StorageLocation location(Preferences prefs) {
        return new StorageLocation(prefs);
    }

    /** An API key whose check works only for {@code good}. */
    public static ApiKey key(String name, String good, ApiKeys[] keys) {
        return new ApiKey() {
            public String name() { return name; }
            public String label() { return name.toUpperCase(); }
            public String getKeyUrl() { return "https://example.com/" + name; }
            public List<String> uses() { return List.of("Testing"); }
            public Check check() {
                return good.equals(keys[0].key(name)) ? Check.works("99") : Check.fails("401: invalid key");
            }
        };
    }
}
