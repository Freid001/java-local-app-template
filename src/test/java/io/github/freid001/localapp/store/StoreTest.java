package io.github.freid001.localapp.store;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class StoreTest {

    @TempDir
    Path tmp;

    /** An app's schema: a notes table, then a migration adding a column. */
    static AppSchema notes(AppSchema.Migration... migrations) {
        return new AppSchema() {
            public String tables() {
                return "CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, text TEXT);"
                        + "CREATE TABLE IF NOT EXISTS tags (note_id INTEGER, tag TEXT)";
            }

            public List<AppSchema.Migration> migrations() {
                return List.of(migrations);
            }

            public List<String> keptOnClear() {
                return List.of("tags");
            }
        };
    }

    static int version(Store s) {
        return s.first("PRAGMA user_version", rs -> rs.getInt(1)).orElse(0);
    }

    static List<String> tables(Store s) {
        return s.query("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name", rs -> rs.getString(1));
    }

    @Test
    void aNewDatabaseHasTheTemplatesTablesAndTheApps() {
        try (Store s = new Store(tmp.resolve("data/a.db"), notes())) {
            assertThat(tables(s)).contains("settings", "setting_values", "refreshes", "api_usage", "notes", "tags");
            assertThat(version(s)).isEqualTo(1);
            assertThat(s.currentVersion()).isEqualTo(1);
        }
        try (Store s = new Store(tmp.resolve("b.db"))) {   // an app with no tables of its own
            assertThat(tables(s)).containsExactlyInAnyOrder("settings", "setting_values", "refreshes", "api_usage", "api_map_links");
        }
    }

    @Test
    void theAppsMigrationsRunOnceEachWithABackupFirst() {
        Path db = tmp.resolve("m.db");
        try (Store s = new Store(db, notes())) {
            s.update("INSERT INTO notes (text) VALUES ('hello')");
        }
        AppSchema.Migration addDone = () -> "ALTER TABLE notes ADD COLUMN done INTEGER";
        try (Store s = new Store(db, notes(addDone))) {
            assertThat(version(s)).isEqualTo(2);
            assertThat(s.first("SELECT text FROM notes WHERE done IS NULL", rs -> rs.getString(1))).contains("hello");
        }
        assertThat(Files.exists(tmp.resolve("m.before-schema-2.db"))).as("a copy before it changed").isTrue();
        try (Store s = new Store(db, notes(addDone))) {   // again: nothing runs twice
            assertThat(version(s)).isEqualTo(2);
        }
    }

    @Test
    void aMigrationThatFailsChangesNothing() {
        Path db = tmp.resolve("f.db");
        new Store(db, notes()).close();
        AppSchema.Migration bad = () -> "ALTER TABLE notes ADD COLUMN x INTEGER; THIS IS NOT SQL";
        assertThatThrownBy(() -> new Store(db, notes(bad))).hasMessageContaining("schema 2");
        try (Store s = new Store(db, notes())) {
            assertThat(version(s)).isEqualTo(1);
        }
    }

    @Test
    void aDatabaseFromANewerAppIsntOpened() {
        Path db = tmp.resolve("n.db");
        new Store(db, notes(() -> "SELECT 1")).close();
        assertThatThrownBy(() -> new Store(db, notes())).hasMessageContaining("newer version");
    }

    @Test
    void clearDataEmptiesAllButTheSettingsAndWhatTheAppKeeps() {
        List<String> seen = new ArrayList<>();
        AppSchema schema = new AppSchema() {
            public String tables() {
                return notes().tables();
            }

            public List<String> keptOnClear() {
                return List.of("tags");
            }

            public void beforeClear(Store store, List<String> tables) {
                seen.addAll(tables);
            }
        };
        try (Store s = new Store(tmp.resolve("c.db"), schema)) {
            s.update("INSERT INTO notes (text) VALUES ('x')");
            s.update("INSERT INTO tags VALUES (1, 'kept')");
            s.update("INSERT INTO settings VALUES ('theme', 'green')");
            s.saveUsage("some-api", java.util.Map.of("remaining", "5"));
            s.markRefreshed("notes", java.time.Instant.now());

            s.clearData();

            assertThat(s.query("SELECT text FROM notes", rs -> rs.getString(1))).isEmpty();
            assertThat(s.query("SELECT 1 FROM refreshes", rs -> 1)).isEmpty();
            assertThat(s.query("SELECT tag FROM tags", rs -> rs.getString(1))).containsExactly("kept");
            assertThat(s.first("SELECT value FROM settings WHERE name = 'theme'", rs -> rs.getString(1))).contains("green");
            assertThat(s.usage("some-api")).isPresent();
            assertThat(seen).contains("notes", "tags");
            assertThat(s.keptOnClear()).containsExactly("settings", "setting_values", "api_usage", "api_map_links", "tags");
        }
    }

    @Test
    void wipeDeletesTheFileAndCarriesOnInMemory() {
        Path db = tmp.resolve("w.db");
        try (Store s = new Store(db)) {
            s.update("INSERT INTO settings VALUES ('theme', 'green')");
            s.wipe();
            assertThat(Files.exists(db)).isFalse();
            assertThat(s.file()).isNull();
            assertThat(s.query("SELECT 1 FROM settings", rs -> 1)).isEmpty();
            s.update("INSERT INTO settings VALUES ('theme', 'blue')");   // still works
            assertThatThrownBy(s::wipe).hasMessageContaining("Nothing is saved");
        }
    }

    @Test
    void inMemoryUntilAFileIsChosenThenItCarriesOnThere() {
        try (Store s = new Store((Path) null)) {
            assertThat(s.file()).isNull();
            assertThatThrownBy(s::clearData).hasMessageContaining("Nothing is saved");
            s.update("INSERT INTO settings VALUES ('theme', 'green')");
            Path to = tmp.resolve("later.db");
            s.update("VACUUM INTO ?", to.toString());
            s.switchTo(to);
            assertThat(s.file()).isEqualTo(to);
            assertThat(s.first("SELECT value FROM settings", rs -> rs.getString(1))).contains("green");
        }
    }

    @Test
    void transactionsSaveAllOrNothing() {
        try (Store s = new Store(tmp.resolve("t.db"))) {
            assertThatThrownBy(() -> s.transaction(() -> {
                s.update("INSERT INTO settings VALUES ('a', '1')");
                throw new IllegalStateException("boom");
            })).hasMessage("boom");
            assertThat(s.query("SELECT 1 FROM settings", rs -> 1)).isEmpty();
            s.transaction(() -> s.transaction(() -> s.update("INSERT INTO settings VALUES ('b', '2')")));
            assertThat(s.query("SELECT 1 FROM settings", rs -> 1)).hasSize(1);
        }
    }

    @Test
    void theLocationIsRememberedUnderTheAppsNodeAndAnOldOneMovedAcrossOnce() throws Exception {
        java.util.prefs.Preferences root = java.util.prefs.Preferences.userRoot().node("local-app-tests/" + java.util.UUID.randomUUID());
        try {
            root.node("com/oldapp").put("store.file", "C:/old/place.db");
            java.util.prefs.Preferences now = root.node("freid001/newapp");
            StorageLocation.moveFrom(root, "com/oldapp", now);
            StorageLocation loc = new StorageLocation(now);
            assertThat(loc.saved()).isEqualTo("C:/old/place.db");
            assertThat(root.nodeExists("com/oldapp")).isFalse();
            StorageLocation.moveFrom(root, "com/oldapp", now);   // again: nothing changes
            assertThat(loc.saved()).isEqualTo("C:/old/place.db");
            assertThat(loc.rememberedIn().get(0)).isEqualTo("System Registry");
            assertThat(loc.rememberedIn().get(1).replace('\\', '/')).contains("freid001/newapp");
            loc.forget();
            assertThat(loc.saved()).isNull();
        } finally {
            root.removeNode();
        }
    }
}
