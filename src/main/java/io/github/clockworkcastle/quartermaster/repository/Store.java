package io.github.clockworkcastle.quartermaster.repository;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.Callable;

import javax.sql.DataSource;

import org.flywaydb.core.Flyway;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DelegatingDataSource;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionException;
import org.springframework.transaction.support.TransactionTemplate;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;

import io.github.clockworkcastle.quartermaster.AppInfo;
import io.github.clockworkcastle.quartermaster.debug.ApiCalls;

/**
 * Everything the app saves, in one SQLite file (where: chosen in Setup / Settings; in memory until then), the Spring
 * way: a {@link DataSource} (the app's {@code JdbcClient} and transactions use it), with the tables made and updated
 * by Flyway migrations: the template's in {@code db/local-app}, an app's in {@code db/migration} (numbered SQL files:
 * V1__tables.sql, V2__..., each with its own history table, so their numbers don't clash).
 * <p>
 * Its file can change while the app runs (Settings → Storage), so the DataSource is one that switches to the new
 * file. SQLite has one writer at a time: there's one connection, and whatever has it (a transaction, a repository
 * call) keeps it until done; the rest wait their turn. An app's own SQL goes in its @Repository classes (JdbcClient);
 * the helpers here (update, query, transaction) are the older way, still there for the apps that use them.
 * <p>
 * Apps from before Flyway may still have an {@link AppSchema} bean: its tables and migrations (SQLite's user_version)
 * run first, then Flyway carries on from there.
 */
@Component("localAppStore")
public class Store implements AutoCloseable {

    private static final Logger log = LoggerFactory.getLogger(Store.class);

    /** Where the template's migrations are, and the app's (Flyway's usual place), each with its own history table. */
    static final String TEMPLATE_MIGRATIONS = "classpath:db/local-app";
    static final String APP_MIGRATIONS = "classpath:db/migration";
    static final String TEMPLATE_HISTORY = "flyway_local_app_history";
    static final String APP_HISTORY = "flyway_app_history";

    /** What Clear Data always keeps: the settings (API keys too), today's API call counts, and the migrations' history. */
    static final List<String> KEPT_ON_CLEAR = List.of("settings", "setting_values", "api_usage", TEMPLATE_HISTORY, APP_HISTORY);

    private final AppSchema schema;
    private final String appMigrations;
    private final Switching dataSource = new Switching();
    private final JdbcTemplate jdbc = new JdbcTemplate(dataSource);
    private final TransactionTemplate transactions;
    private final TransactionTemplate connected;   // no transaction: just the connection kept for the work's own calls

    private Path file;
    private HikariDataSource pool;

    /**
     * {@code file}: the database file. Blank (the app): the location chosen in Setup / Settings; with none chosen
     * yet, everything is kept in memory (no file at all) until it's saved where you choose.
     */
    @Autowired
    public Store(AppInfo app, ObjectProvider<AppSchema> schema,
            @Value("${store.file:}") String file) {
        this(file == null || file.isBlank() ? chosen(app) : Path.of(file), schema.getIfAvailable(() -> AppSchema.NONE));
    }

    /** {@code file}: the database file, or null to keep everything in memory (until switchTo a file); no app tables. */
    public Store(Path file) {
        this(file, AppSchema.NONE);
    }

    /** {@code file}: the database file, or null for one in memory; {@code schema}: an app's tables from before Flyway. */
    public Store(Path file, AppSchema schema) {
        this(file, schema, APP_MIGRATIONS);
    }

    /** Tests: the app's migrations from another place (e.g. "classpath:db/test-app"), or none (null: its AppSchema only). */
    public Store(Path file, AppSchema schema, String appMigrations) {
        this.schema = schema;
        this.appMigrations = appMigrations;
        DataSourceTransactionManager tm = new DataSourceTransactionManager(dataSource);
        this.transactions = new TransactionTemplate(tm);
        this.connected = new TransactionTemplate(tm);
        this.connected.setPropagationBehavior(TransactionDefinition.PROPAGATION_SUPPORTS);
        this.file = file;
        this.pool = open(file, schema, appMigrations);
        dataSource.setTargetDataSource(pool);
    }

    private static Path chosen(AppInfo app) {
        String s = StorageLocation.forUser(app).saved();
        return s == null ? null : Path.of(s);
    }

    /** The database, for the app's JdbcClient, repositories and transactions (it follows Settings → Storage). */
    public DataSource dataSource() {
        return dataSource;
    }

    /** The app's schema version from before Flyway (AppSchema): 1 + its migrations. */
    public int currentVersion() {
        return 1 + schema.migrations().size();
    }

    // ---------------------------------------------------------------- opening a file

    /** A DataSource whose database can be swapped for another (Settings → Storage) while the app runs. */
    static final class Switching extends DelegatingDataSource {
        @Override
        public void setTargetDataSource(DataSource target) {
            super.setTargetDataSource(target);
        }
    }

    /**
     * Opens (or creates) a database file, or one in memory (null), and brings its tables up to date: the app's old
     * AppSchema (if it has one), then the template's migrations, then the app's. One connection, kept open (a
     * database in memory lives as long as its connection).
     */
    private static HikariDataSource open(Path file, AppSchema schema, String appMigrations) {
        try {
            if (file != null && file.toAbsolutePath().getParent() != null) {
                Files.createDirectories(file.toAbsolutePath().getParent());
            }
        } catch (IOException e) {
            throw new IllegalStateException("Couldn't make the folder for " + file + ": " + e.getMessage(), e);
        }
        HikariConfig c = new HikariConfig();
        c.setJdbcUrl(file == null ? "jdbc:sqlite::memory:" : "jdbc:sqlite:" + file);
        c.setPoolName("local-app-database");
        c.setMaximumPoolSize(1);              // SQLite: one writer; whoever has the connection finishes first
        c.setMinimumIdle(1);
        c.setMaxLifetime(0);                  // kept open (in memory: closing it would lose the data)
        c.setIdleTimeout(0);
        c.setKeepaliveTime(0);
        c.setConnectionTimeout(300_000);      // waits its turn (a long refresh can hold it a while)
        c.setConnectionInitSql("PRAGMA busy_timeout=5000");
        HikariDataSource pool;
        try {
            pool = new HikariDataSource(c);
        } catch (RuntimeException e) {
            throw new IllegalStateException("Couldn't open the database " + (file == null ? "in memory" : file) + ": "
                    + e.getMessage(), e);
        }
        try (Connection db = pool.getConnection()) {
            try (Statement s = db.createStatement()) {
                s.executeQuery("PRAGMA journal_mode=WAL").close();   // readers don't block the writer
                legacy(db, s, file, schema);
            }
            migrate(db, file, appMigrations);
        } catch (SQLException | RuntimeException e) {
            pool.close();   // (not left open: the file stays free for another try)
            throw new IllegalStateException("Couldn't open the database " + (file == null ? "in memory" : file) + ": "
                    + e.getMessage(), e);
        }
        return pool;
    }

    /** The template's migrations, then the app's (Flyway), with a copy of the file first if there's anything to change. */
    private static void migrate(Connection db, Path file, String appMigrations) throws SQLException {
        // Flyway on this connection (the pool's only one: a database in memory has no other)
        SingleConnectionDataSource one = new SingleConnectionDataSource(db, true);
        Flyway template = flyway(one, TEMPLATE_MIGRATIONS, TEMPLATE_HISTORY);
        Flyway app = appMigrations == null ? null : flyway(one, appMigrations, APP_HISTORY);
        int pending = template.info().pending().length + (app == null ? 0 : app.info().pending().length);
        boolean hadData;
        try (Statement s = db.createStatement()) {
            hadData = hasTable(s, "settings");
            if (pending > 0 && hadData && file != null) {
                backupBefore(s, file, "update");
            }
        }
        template.migrate();
        if (app != null) {
            app.migrate();
        }
    }

    static Flyway flyway(DataSource ds, String location, String history) {
        return Flyway.configure()
                .dataSource(ds)
                .locations(location)
                .table(history)
                .baselineOnMigrate(true)          // a database from before Flyway: its tables are there already
                .baselineVersion("0")             // (so every migration still runs: each is written to be harmless twice)
                .placeholderReplacement(false)    // (SQL as written: no ${...} replaced)
                .load();
    }

    /** An app's AppSchema from before Flyway: its version-1 tables and migrations (SQLite's user_version). */
    private static void legacy(Connection db, Statement s, Path file, AppSchema schema) throws SQLException {
        if (schema == null || schema.tables().isBlank() && schema.migrations().isEmpty()) {
            return;
        }
        List<AppSchema.Migration> migrations = schema.migrations();
        int version = version(s);
        boolean hadData = version >= 1 || hasTable(s, "settings");
        if (version == 0 && (!hadData && !schema.newDatabases() || hasTable(s, APP_HISTORY))) {
            return;   // made by Flyway (or new, with the app's tables in Flyway files): the old way doesn't apply
        }
        if (hadData && file != null && version < 1 + migrations.size()) {
            backupBefore(s, file, "schema-" + (Math.max(version, 1) + 1));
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
        int latest = 1 + migrations.size();
        if (version > latest) {
            throw new SQLException("This database is from a newer version of the app (schema " + version + ").");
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

    /** Runs each statement of a script, skipping pieces that are only comments (a ';' in a comment splits it too). */
    private static void run(Statement s, String script) throws SQLException {
        for (String sql : script.split(";")) {
            String code = sql.lines().filter(l -> !l.strip().startsWith("--")).reduce("", (a, b) -> a + b + "\n");
            if (!code.isBlank()) {
                s.execute(sql);
            }
        }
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

    /**
     * Before changing a database file's tables: a copy of it as it was, next to it ("…/my-app.before-update.db").
     * Kept if there already is one (a first attempt's copy is the one worth keeping).
     */
    static Path backupBefore(Statement s, Path file, String what) throws SQLException {
        if (file == null) {
            return null;
        }
        String name = file.getFileName().toString().replaceFirst("\\.db$", "");
        Path copy = file.resolveSibling(name + ".before-" + what + ".db");
        if (!Files.exists(copy)) {
            // its own statement: VACUUM can't run while another statement on the connection is still open
            try (Statement vacuum = s.getConnection().createStatement()) {
                vacuum.execute("VACUUM INTO '" + copy.toString().replace("'", "''") + "'");
            }
            log.info("Backed up the database to {} before updating it", copy);
        }
        return copy;
    }

    // ---------------------------------------------------------------- Clear Data, switching, deleting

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
        List<String> kept = keptOnClear();
        List<String> tables = query("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
                rs -> rs.getString(1));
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

    /** A consistent copy of the database as it is now, into a new file (Settings → Storage, before switching to it). */
    public void copyTo(Path target) {
        connected(() -> {
            jdbc.execute("VACUUM INTO '" + target.toString().replace("'", "''") + "'");
            return null;
        });
    }

    /**
     * Carries on in another database file (the Storage card copies the data there first, or it is an existing one):
     * the new file is opened before the old one is closed, so a failure leaves things as they were.
     */
    public synchronized void switchTo(Path newFile) {
        HikariDataSource next = open(newFile, schema, appMigrations);
        HikariDataSource old = pool;
        pool = next;
        file = newFile;
        dataSource.setTargetDataSource(next);
        closeWhenFree(old);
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
        HikariDataSource memory = open(null, schema, appMigrations);   // in memory, like a new install
        HikariDataSource old = pool;
        dataSource.setTargetDataSource(memory);
        pool = memory;
        closeWhenFree(old);
        Path gone = file;
        file = null;
        try {
            for (String end : new String[] {"", "-wal", "-shm", "-journal"}) {
                Files.deleteIfExists(Path.of(gone + end));
            }
        } catch (IOException e) {
            throw new IllegalStateException("Couldn't delete " + gone + ": " + e.getMessage(), e);
        }
        log.info("Deleted all data: {} is gone", gone.toAbsolutePath());
    }

    /** Closes a database no longer in use, once whatever's using it has finished (it waits for the connection). */
    private static void closeWhenFree(HikariDataSource old) {
        try (Connection waited = old.getConnection()) {
            // (had it: nothing else is in the middle of using it)
        } catch (SQLException e) {
            log.warn("Couldn't wait for the old database: {}", e.getMessage());
        }
        old.close();
    }

    /** The database file, or null while everything is in memory (no location chosen yet). */
    public synchronized Path file() {
        return file;
    }

    // ---------------------------------------------------------------- SQL (the older way: an app's repositories use JdbcClient)

    /**
     * Reads one row of a query result.
     *
     * @deprecated Use the app's {@code JdbcClient} in a repository instead (see {@code SettingsRepository} and
     * docs/storage.md). Kept so existing apps still build; it will be removed in a future major version.
     */
    @Deprecated(since = "0.1.0")
    public interface Row<T> {
        T read(ResultSet rs) throws SQLException;
    }

    /**
     * INSERT / UPDATE / DELETE with ? parameters; returns the rows changed.
     *
     * @deprecated Use the app's {@code JdbcClient} in a repository instead (see {@code SettingsRepository} and
     * docs/storage.md). Kept so existing apps still build; it will be removed in a future major version.
     */
    @Deprecated(since = "0.1.0")
    public int update(String sql, Object... args) {
        long t0 = System.nanoTime();
        try {
            return connected(() -> jdbc.update(sql, values(args)));
        } finally {
            ApiCalls.db(sql, true, System.nanoTime() - t0);   // the trace: which tables, how long (names only: Tracing)
        }
    }

    /**
     * SELECT with ? parameters.
     *
     * @deprecated Use the app's {@code JdbcClient} in a repository instead (see {@code SettingsRepository} and
     * docs/storage.md). Kept so existing apps still build; it will be removed in a future major version.
     */
    @Deprecated(since = "0.1.0")
    public <T> List<T> query(String sql, Row<T> row, Object... args) {
        long t0 = System.nanoTime();
        try {
            return connected(() -> jdbc.query(sql, (rs, i) -> row.read(rs), values(args)));
        } finally {
            ApiCalls.db(sql, false, System.nanoTime() - t0);   // the trace: which tables, how long (names only: Tracing)
        }
    }

    /**
     * The first row of a SELECT, if any (a null value counts as none).
     *
     * @deprecated Use the app's {@code JdbcClient} in a repository instead (see {@code SettingsRepository} and
     * docs/storage.md). Kept so existing apps still build; it will be removed in a future major version.
     */
    @Deprecated(since = "0.1.0")
    public <T> Optional<T> first(String sql, Row<T> row, Object... args) {
        List<T> rows = query(sql, row, args);
        return rows.isEmpty() ? Optional.empty() : Optional.ofNullable(rows.get(0));
    }

    /** Runs {@code work} as one transaction: all of it is saved, or none of it if it fails. Can be nested. */
    public void transaction(Runnable work) {
        try {
            transactions.executeWithoutResult(status -> work.run());
        } catch (TransactionException e) {
            throw failed(e);
        }
    }

    /**
     * Runs {@code work} with the database's connection kept for it (its own calls, and any repository it calls, use
     * the same one: no waiting on itself), in the transaction there is, if any. The repositories run in this.
     */
    public <T> T connected(Callable<T> work) {
        Object[] thrown = new Object[1];
        T out;
        try {
            out = connected.execute(status -> {
                try {
                    return work.call();
                } catch (RuntimeException e) {
                    throw e;
                } catch (Exception e) {
                    thrown[0] = e;
                    return null;
                }
            });
        } catch (DataAccessException | TransactionException e) {
            throw failed(e);
        }
        if (thrown[0] != null) {
            Exception e = (Exception) thrown[0];
            throw e instanceof SQLException q ? failed(q) : new IllegalStateException(e.getMessage(), e);
        }
        return out;
    }

    private static Object[] values(Object... args) {
        Object[] out = new Object[args.length];
        for (int i = 0; i < args.length; i++) {
            Object a = args[i];
            out[i] = a instanceof Boolean b ? (b ? 1 : 0) : a instanceof Instant t ? t.toString() : a;   // times: ISO-8601 UTC
        }
        return out;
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
    public void compact() {
        long free = first("PRAGMA freelist_count", rs -> rs.getLong(1)).orElse(0L);
        long total = first("PRAGMA page_count", rs -> rs.getLong(1)).orElse(0L);
        if (total > 0 && free * 4 > total) {
            try {
                connected(() -> {
                    jdbc.execute("VACUUM");
                    jdbc.execute("PRAGMA wal_checkpoint(TRUNCATE)");
                    return null;
                });
                log.info("Compacted {}: {} of {} pages were unused", file, free, total);
            } catch (RuntimeException e) {
                log.warn("Couldn't compact {}: {}", file, e.getMessage());
            }
        }
    }

    @Override
    public synchronized void close() {
        pool.close();
    }

    private IllegalStateException failed(Exception e) {
        Throwable cause = e;
        while (cause.getCause() != null && cause.getCause() != cause) {
            cause = cause.getCause();
        }
        return new IllegalStateException("Database error (" + file + "): " + cause.getMessage(), e);
    }
}
