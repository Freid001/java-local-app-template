package io.github.clockworkcastle.quartermaster.repository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.prefs.Preferences;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.jdbc.core.simple.JdbcClient;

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
            assertThat(tables(s)).filteredOn(n -> !n.startsWith("flyway_"))
                    .containsExactlyInAnyOrder("settings", "setting_values", "refreshes", "api_usage", "steward_allowance", "steward_run");
            assertThat(tables(s)).as("the template's migrations' history").contains("flyway_local_app_history");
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
            s.saveUsage("some-api", Map.of("remaining", "5"));
            s.markRefreshed("notes", Instant.now());

            s.clearData();

            assertThat(s.query("SELECT text FROM notes", rs -> rs.getString(1))).isEmpty();
            assertThat(s.query("SELECT 1 FROM refreshes", rs -> 1)).isEmpty();
            assertThat(s.query("SELECT tag FROM tags", rs -> rs.getString(1))).containsExactly("kept");
            assertThat(s.first("SELECT value FROM settings WHERE name = 'theme'", rs -> rs.getString(1))).contains("green");
            assertThat(s.usage("some-api")).isPresent();
            assertThat(seen).contains("notes", "tags");
            assertThat(s.keptOnClear()).containsExactly("settings", "setting_values", "api_usage", "steward_allowance", "steward_run",
                    "flyway_local_app_history", "flyway_app_history", "tags");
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
        Preferences root = Preferences.userRoot().node("local-app-tests/" + UUID.randomUUID());
        try {
            root.node("com/oldapp").put("store.file", "C:/old/place.db");
            Preferences now = root.node("freid001/newapp");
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

    // ---------------------------------------------------------------- Flyway (the app's migrations: numbered SQL files)

    @Test
    void anAppsFlywayMigrationsRunOnceEachThenTheNewOnesWithABackupFirst() {
        Path db = tmp.resolve("f.db");
        try (Store s = new Store(db, AppSchema.NONE, "classpath:db/test-app-v1")) {
            assertThat(tables(s)).contains("settings", "notes", "flyway_local_app_history", "flyway_app_history");
            s.update("INSERT INTO notes (text) VALUES (?)", "kept");
            assertThat(s.query("SELECT version FROM flyway_app_history WHERE success = 1 AND type = 'SQL' ORDER BY installed_rank",
                    rs -> rs.getString(1))).containsExactly("1");
        }
        assertThat(Files.exists(tmp.resolve("f.before-update.db"))).as("nothing to copy: it was new").isFalse();
        try (Store s = new Store(db, AppSchema.NONE, "classpath:db/test-app-v1")) {   // nothing new: nothing runs
            assertThat(s.query("SELECT text FROM notes", rs -> rs.getString(1))).containsExactly("kept");
        }
        assertThat(Files.exists(tmp.resolve("f.before-update.db"))).isFalse();
        try (Store s = new Store(db, AppSchema.NONE, "classpath:db/test-app-v2")) {   // V2 added: runs, after a copy
            assertThat(s.query("SELECT text, done FROM notes", rs -> rs.getString(1) + ":" + rs.getInt(2))).containsExactly("kept:0");
        }
        assertThat(Files.exists(tmp.resolve("f.before-update.db"))).as("a copy before it changed").isTrue();
    }

    @Test
    void aDatabaseFromBeforeFlywayCarriesOnWithItsDataAfterACopy() throws Exception {
        Path db = tmp.resolve("old.db");
        // as the template made them before Flyway: the tables there, no migration history
        try (var c = DriverManager.getConnection("jdbc:sqlite:" + db); var st = c.createStatement()) {
            st.execute("CREATE TABLE settings (name TEXT PRIMARY KEY, value TEXT)");
            st.execute("CREATE TABLE setting_values (setting TEXT NOT NULL, position INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY (setting, value))");
            st.execute("INSERT INTO settings (name, value) VALUES ('theme', 'red')");
        }
        try (Store s = new Store(db)) {
            assertThat(s.first("SELECT value FROM settings WHERE name = 'theme'", rs -> rs.getString(1))).contains("red");
            assertThat(tables(s)).contains("refreshes", "api_usage", "flyway_local_app_history");   // the rest made
        }
        assertThat(Files.exists(tmp.resolve("old.before-update.db"))).as("a copy before it changed").isTrue();
    }

    @Test
    void theAppsJdbcClientSeesTheSameDatabaseAndFollowsItToAnotherFile() {
        try (Store s = new Store((Path) null)) {
            var jdbc = JdbcClient.create(s.dataSource());
            jdbc.sql("INSERT INTO settings (name, value) VALUES ('a', '1')").update();
            assertThat(s.first("SELECT value FROM settings WHERE name = 'a'", rs -> rs.getString(1))).contains("1");
            Path to = tmp.resolve("moved.db");
            s.copyTo(to);
            s.switchTo(to);
            assertThat(jdbc.sql("SELECT value FROM settings WHERE name = 'a'").query(String.class).single()).isEqualTo("1");
            jdbc.sql("INSERT INTO settings (name, value) VALUES ('b', '2')").update();
            assertThat(s.first("SELECT value FROM settings WHERE name = 'b'", rs -> rs.getString(1))).contains("2");
        }
    }

    @Test
    void aTransactionIncludesTheAppsJdbcClientAndARepositoryCallInsideOneDoesntWaitOnItself() {
        try (Store s = new Store((Path) null)) {
            var jdbc = JdbcClient.create(s.dataSource());
            try {
                s.transaction(() -> {
                    jdbc.sql("INSERT INTO settings (name, value) VALUES ('t', '1')").update();
                    // (one connection: a second call inside must use the same one, not wait for it)
                    assertThat(s.connected(() -> jdbc.sql("SELECT value FROM settings WHERE name = 't'").query(String.class).single()))
                            .isEqualTo("1");
                    throw new IllegalStateException("undo");
                });
            } catch (IllegalStateException expected) {
                // rolled back
            }
            assertThat(s.first("SELECT value FROM settings WHERE name = 't'", rs -> rs.getString(1))).isEmpty();
        }
    }
}
