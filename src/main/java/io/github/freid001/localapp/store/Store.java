package io.github.freid001.localapp.store;

import java.nio.file.Files;
import java.nio.file.Path;
import java.io.IOException;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import io.github.freid001.localapp.AppInfo;

/**
 * Everything the app saves, in one SQLite file (where: chosen in Setup / Settings; in memory until then). The
 * template's tables are {@link #BASE_TABLES}; an app adds its own with an {@link AppSchema} bean, and reads and
 * writes them through the SQL helpers here.
 */
@Component("localAppStore")
public class Store implements AutoCloseable {

    private static final Logger log = LoggerFactory.getLogger(Store.class);

    /**
     * The template's own tables, made after the app's (so an app's migrations may make them first): the settings
     * (one value each, or a list's values in setting_values), when things last finished (refreshes) and each outside
     * API's calls left (api_usage).
     */
    static final String BASE_TABLES = """
        CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT);
        CREATE TABLE IF NOT EXISTS setting_values (setting TEXT NOT NULL, position INTEGER NOT NULL, value TEXT NOT NULL,
            PRIMARY KEY (setting, value));
        CREATE TABLE IF NOT EXISTS refreshes (name TEXT PRIMARY KEY, finished_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS api_usage (api TEXT PRIMARY KEY, call_limit TEXT, remaining TEXT, resets TEXT, checked_at TEXT);
        DROP TABLE IF EXISTS api_map;
        CREATE TABLE IF NOT EXISTS api_map_links (from_node TEXT NOT NULL, to_node TEXT NOT NULL, route TEXT NOT NULL, type TEXT NOT NULL,
            from_type TEXT NOT NULL, to_type TEXT NOT NULL, count INTEGER NOT NULL, errors INTEGER NOT NULL, total_ms INTEGER NOT NULL,
            last_at TEXT, last_status INTEGER, PRIMARY KEY (from_node, to_node, route, type));
        """;

    /** What Clear Data always keeps: the settings (API keys too), today's API call counts and the API Map. */
    static final List<String> KEPT_ON_CLEAR = List.of("settings", "setting_values", "api_usage", "api_map_links");

    /** The app's schema version the code expects: 1 + its migrations. */
    public int currentVersion() {
        return 1 + schema.migrations().size();
    }

    private final AppSchema schema;

    private Path file;
    private Connection db;
    private int depth;   // nested transaction() calls

    /**
     * {@code file}: the database file. Blank (the app): the location chosen in Setup / Settings; with none chosen
     * yet, everything is kept in memory (no file at all) until it's saved where you choose.
     */
    @org.springframework.beans.factory.annotation.Autowired
    public Store(AppInfo app, org.springframework.beans.factory.ObjectProvider<AppSchema> schema,
            @Value("${store.file:}") String file) {
        this(file == null || file.isBlank() ? chosen(app) : Path.of(file), schema.getIfAvailable(() -> AppSchema.NONE));
    }

    /** {@code file}: the database file, or null to keep everything in memory (until switchTo a file); no app tables. */
    public Store(Path file) {
        this(file, AppSchema.NONE);
    }

    /** {@code file}: the database file, or null for one in memory; {@code schema}: the app's tables. */
    public Store(Path file, AppSchema schema) {
        this.schema = schema;
        this.file = file;
        this.db = open(file, schema);
    }

    private static Path chosen(AppInfo app) {
        String s = StorageLocation.forUser(app).saved();
        return s == null ? null : Path.of(s);
    }

    /** Opens (or creates) a database file and brings its tables up to date; null: a database in memory. */
    /** Runs each statement of a script, skipping pieces that are only comments (a ';' in a comment splits it too). */
    private static void run(Statement s, String script) throws SQLException {
        for (String sql : script.split(";")) {
            String code = sql.lines().filter(l -> !l.strip().startsWith("--")).reduce("", (a, b) -> a + b + "\n");
            if (!code.isBlank()) {
                s.execute(sql);
            }
        }
    }

    private static Connection open(Path file, AppSchema schema) {
        try {
            if (file != null && file.toAbsolutePath().getParent() != null) {
                Files.createDirectories(file.toAbsolutePath().getParent());
            }
            Connection db = DriverManager.getConnection(file == null ? "jdbc:sqlite::memory:" : "jdbc:sqlite:" + file);
            try (Statement s = db.createStatement()) {
                prepare(db, s, file, schema);
            } catch (SQLException | RuntimeException e) {
                db.close();   // (not left open: the file stays free for another try)
                throw e;
            }
            return db;
        } catch (SQLException | IOException e) {
            throw new IllegalStateException("Couldn't open the database " + (file == null ? "in memory" : file) + ": "
                    + e.getMessage(), e);
        }
    }

    /** Brings a just-opened database up to date: WAL, the app's version-1 tables, its migrations, then the template's. */
    private static void prepare(Connection db, Statement s, Path file, AppSchema schema) throws SQLException {
        s.executeQuery("PRAGMA journal_mode=WAL").close();     // readers don't block the writer
        s.executeQuery("PRAGMA busy_timeout=5000").close();
        List<AppSchema.Migration> migrations = schema.migrations();
        int version = version(s);
        // worth a backup before migrating: anything but a new file (databases from before schema versions are at 0)
        boolean hadData = version >= 1 || hasTable(s, "settings");
        if (hadData && file != null && version < 1 + migrations.size()) {
            // a copy as it is now, before anything changes (first thing: nothing else is open on the connection yet)
            backupBefore(s, file, Math.max(version, 1) + 1);
        }
        if (version <= 1) {   // version 1: the app's tables (made, or brought up to date: each step is harmless twice)
            run(s, schema.tables());
            for (String sql : schema.newColumns()) {
                try {
                    s.execute(sql);
                } catch (SQLException alreadyThere) {
                    // a database made after the column was added already has it
                }
            }
            run(s, schema.cleanup());
            if (version == 0) {
                setVersion(s, 1);
                version = 1;
            }
        }
        migrate(db, s, hadData ? file : null, version, migrations);
        run(s, BASE_TABLES);
    }

    // ---------------------------------------------------------------- Clear Data (Settings, Storage)

    /** What Clear Data keeps: the template's KEPT_ON_CLEAR and the app's (AppSchema.keptOnClear). */
    public List<String> keptOnClear() {
        List<String> kept = new ArrayList<>(KEPT_ON_CLEAR);
        kept.addAll(schema.keptOnClear());
        return kept;
    }

    /**
     * Clear Data: every table but keptOnClear() is emptied, at once (no backup copy: it's the user's choice). Whatever
     * keeps data in memory hears of it (DataCleared, from StorageService) and forgets it.
     */
    public synchronized void clearData() {
        if (file == null) {
            throw new IllegalStateException("Nothing is saved to a file yet.");
        }
        if (depth > 0) {
            throw new IllegalStateException("Can't clear the data in the middle of saving.");
        }
        List<String> tables = new ArrayList<>();
        List<String> kept = keptOnClear();
        try (Statement s = db.createStatement()) {
            try (ResultSet rs = s.executeQuery("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")) {
                while (rs.next()) {
                    tables.add(rs.getString(1));
                }
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Couldn't read the tables, so nothing was cleared: " + e.getMessage(), e);
        }
        transaction(() -> {
            schema.beforeClear(this, tables);
            for (String t : tables) {
                if (!kept.contains(t)) {
                    update("DELETE FROM \"" + t.replace("\"", "\"\"") + "\"");
                }
            }
        });
        log.info("Cleared the data (kept: {})", kept);
    }

    /** Published once Clear Data has emptied the tables: whatever keeps data in memory forgets it. */
    public record DataCleared(Path backup) {
    }

    private static boolean hasTable(Statement s, String name) throws SQLException {
        try (ResultSet rs = s.executeQuery("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = '" + name + "'")) {
            return rs.next();
        }
    }

    private static int version(Statement s) throws SQLException {
        try (ResultSet rs = s.executeQuery("PRAGMA user_version")) {
            return rs.next() ? rs.getInt(1) : 0;
        }
    }

    private static void setVersion(Statement s, int version) throws SQLException {
        s.execute("PRAGMA user_version = " + version);
    }

    /** Runs the migrations this database hasn't had yet, after backing it up (file: null for none, e.g. a new file). */
    private static void migrate(Connection db, Statement s, Path file, int version, List<AppSchema.Migration> migrations)
            throws SQLException {
        int latest = 1 + migrations.size();
        if (version > latest) {
            throw new SQLException("This database is from a newer version of the app (schema " + version + ").");
        }
        if (version == latest) {
            return;
        }
        for (int v = version + 1; v <= latest; v++) {
            AppSchema.Migration m = migrations.get(v - 2);
            boolean auto = db.getAutoCommit();
            db.setAutoCommit(false);
            try {
                run(s, m.sql());
                m.after(s);
                setVersion(s, v);
                db.commit();
            } catch (SQLException | RuntimeException e) {
                db.rollback();
                throw new SQLException("Couldn't update the database to schema " + v + ": " + e.getMessage(), e);
            } finally {
                db.setAutoCommit(auto);
            }
            log.info("Database updated to schema {}", v);
        }
    }

    /**
     * Before changing a database file's tables: a copy of it as it was, next to it ("…/my-app.before-schema-2.db"). Kept if there already is one (a first attempt's copy is the one worth keeping).
     */
    static Path backupBefore(Statement s, Path file, int toVersion) throws SQLException {
        if (file == null) {
            return null;
        }
        String name = file.getFileName().toString().replaceFirst("\\.db$", "");
        Path copy = file.resolveSibling(name + ".before-schema-" + toVersion + ".db");
        if (!Files.exists(copy)) {
            // its own statement: VACUUM can't run while another statement on the connection is still open
            try (Statement vacuum = s.getConnection().createStatement()) {
                vacuum.execute("VACUUM INTO '" + copy.toString().replace("'", "''") + "'");
            }
            log.info("Backed up the database to {} before updating it", copy);
        }
        return copy;
    }

    /**
     * Carries on in another database file (the Storage card copies the data there first, or it is an existing one):
     * the new file is opened before the old one is closed, so a failure leaves things as they were.
     */
    public synchronized void switchTo(Path newFile) {
        if (depth > 0) {
            throw new IllegalStateException("Can't switch database files in the middle of saving.");
        }
        Connection next = open(newFile, schema);
        Connection old = db;
        db = next;
        file = newFile;
        try {
            old.close();
        } catch (SQLException e) {
            log.warn("Couldn't close the old database: {}", e.getMessage());
        }
        log.info("Now using the database {}", newFile.toAbsolutePath());
    }

    /**
     * Deletes everything: the database file (and its -wal / -shm files) is removed, and the app carries on with an
     * empty database in memory, as a new install does until a location is chosen. Can't be undone.
     */
    public synchronized void wipe() {
        if (file == null) {
            throw new IllegalStateException("Nothing is saved to a file yet.");
        }
        if (depth > 0) {
            throw new IllegalStateException("Can't delete the database in the middle of saving.");
        }
        try {
            db.close();
        } catch (SQLException e) {
            log.warn("Couldn't close {}: {}", file, e.getMessage());
        }
        try {
            for (String end : new String[] {"", "-wal", "-shm", "-journal"}) {
                Files.deleteIfExists(Path.of(file + end));
            }
        } catch (IOException e) {
            db = open(file, schema);   // keep working with what's there
            throw new IllegalStateException("Couldn't delete " + file + ": " + e.getMessage(), e);
        }
        log.info("Deleted all data: {} is gone", file.toAbsolutePath());
        file = null;
        db = open(null, schema);   // in memory, like a new install
    }

    /** The database file, or null while everything is in memory (no location chosen yet). */
    public synchronized Path file() {
        return file;
    }

    // ---------------------------------------------------------------- SQL

    /** Reads one row of a query result. */
    public interface Row<T> {
        T read(ResultSet rs) throws SQLException;
    }

    /** INSERT / UPDATE / DELETE with ? parameters; returns the rows changed. */
    public synchronized int update(String sql, Object... args) {
        io.github.freid001.localapp.debug.ApiCalls.db(sql, true);   // the API Map: which tables, by whom
        try (PreparedStatement ps = prepare(sql, args)) {
            return ps.executeUpdate();
        } catch (SQLException e) {
            throw failed(e);
        }
    }

    /** SELECT with ? parameters. */
    public synchronized <T> List<T> query(String sql, Row<T> row, Object... args) {
        io.github.freid001.localapp.debug.ApiCalls.db(sql, false);   // the API Map: which tables, by whom
        List<T> out = new ArrayList<>();
        try (PreparedStatement ps = prepare(sql, args); ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                out.add(row.read(rs));
            }
        } catch (SQLException e) {
            throw failed(e);
        }
        return out;
    }

    /** The first row of a SELECT, if any (a null value counts as none). */
    public <T> Optional<T> first(String sql, Row<T> row, Object... args) {
        List<T> rows = query(sql, row, args);
        return rows.isEmpty() ? Optional.empty() : Optional.ofNullable(rows.get(0));
    }

    /** Runs {@code work} as one transaction: all of it is saved, or none of it if it fails. Can be nested. */
    public synchronized void transaction(Runnable work) {
        try {
            if (depth++ == 0) {
                db.setAutoCommit(false);
            }
            boolean ok = false;
            try {
                work.run();
                ok = true;
            } finally {
                if (--depth == 0) {
                    if (ok) {
                        db.commit();
                    } else {
                        db.rollback();
                    }
                    db.setAutoCommit(true);
                }
            }
        } catch (SQLException e) {
            throw failed(e);
        }
    }

    private PreparedStatement prepare(String sql, Object... args) throws SQLException {
        PreparedStatement ps = db.prepareStatement(sql);
        for (int i = 0; i < args.length; i++) {
            Object a = args[i];
            ps.setObject(i + 1, a instanceof Boolean b ? (b ? 1 : 0) : a instanceof Instant t ? t.toString() : a);   // times: ISO-8601 UTC
        }
        return ps;
    }

    /** A column as a whole number, or null. */
    public static Long longOrNull(ResultSet rs, String column) throws SQLException {
        long v = rs.getLong(column);
        return rs.wasNull() ? null : v;
    }

    /** A column as a decimal number, or null. */
    public static Double doubleOrNull(ResultSet rs, String column) throws SQLException {
        double v = rs.getDouble(column);
        return rs.wasNull() ? null : v;
    }

    // ---------------------------------------------------------------- refresh times and calls left

    /** Records when something finished. */
    public void markRefreshed(String name, Instant when) {
        update("INSERT INTO refreshes (name, finished_at) VALUES (?, ?) "
                + "ON CONFLICT(name) DO UPDATE SET finished_at = excluded.finished_at", name, when);
    }

    /** A time column's value: ISO-8601 text (or epoch milliseconds, from a database before schema 7). */
    public static Instant instant(String v) {
        if (v == null || v.isBlank()) {
            return null;
        }
        return v.chars().allMatch(Character::isDigit) ? Instant.ofEpochMilli(Long.parseLong(v)) : Instant.parse(v);
    }

    public Optional<Instant> refreshedAt(String name) {
        return first("SELECT finished_at FROM refreshes WHERE name = ?", rs -> instant(rs.getString(1)), name);
    }

    /** Saves an API's calls-left numbers (limit, remaining, reset, checkedAt). */
    public void saveUsage(String api, Map<String, Object> usage) {
        update("INSERT INTO api_usage (api, call_limit, remaining, resets, checked_at) VALUES (?, ?, ?, ?, ?) "
                + "ON CONFLICT(api) DO UPDATE SET call_limit = excluded.call_limit, remaining = excluded.remaining, "
                + "resets = excluded.resets, checked_at = excluded.checked_at",
                api, text(usage.get("limit")), text(usage.get("remaining")), text(usage.get("reset")), text(usage.get("checkedAt")));
    }

    public Optional<Map<String, Object>> usage(String api) {
        return first("SELECT call_limit, remaining, resets, checked_at FROM api_usage WHERE api = ?", rs -> {
            Map<String, Object> u = new LinkedHashMap<>();
            u.put("limit", rs.getString(1));
            u.put("remaining", rs.getString(2));
            u.put("reset", rs.getString(3));
            u.put("checkedAt", rs.getString(4));
            return u;
        }, api);
    }

    private static String text(Object o) {
        return o == null ? null : String.valueOf(o);
    }

    // ---------------------------------------------------------------- housekeeping

    /**
     * Gives back unused space once the app has started (SQLite keeps freed space inside the file),
     * when more than a quarter of the file is unused.
     */
    @EventListener(ApplicationReadyEvent.class)
    public synchronized void compact() {
        long free = first("PRAGMA freelist_count", rs -> rs.getLong(1)).orElse(0L);
        long total = first("PRAGMA page_count", rs -> rs.getLong(1)).orElse(0L);
        if (total > 0 && free * 4 > total) {
            try (Statement s = db.createStatement()) {
                s.execute("VACUUM");
                s.execute("PRAGMA wal_checkpoint(TRUNCATE)");
                log.info("Compacted {}: {} of {} pages were unused", file, free, total);
            } catch (SQLException e) {
                log.warn("Couldn't compact {}: {}", file, e.getMessage());
            }
        }
    }

    @Override
    public synchronized void close() {
        try {
            db.close();
        } catch (SQLException e) {
            log.warn("Couldn't close {}: {}", file, e.getMessage());
        }
    }

    private IllegalStateException failed(SQLException e) {
        return new IllegalStateException("Database error (" + file + "): " + e.getMessage(), e);
    }
}
