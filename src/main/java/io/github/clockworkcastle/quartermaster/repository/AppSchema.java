package io.github.clockworkcastle.quartermaster.repository;

import java.sql.Statement;
import java.sql.SQLException;
import java.util.List;

/**
 * The older way (before Flyway): new tables and changes go in Flyway files instead (src/main/resources/db/migration:
 * V1__tables.sql, V2__..., see Store). An app's own tables (a bean of the app's): made when a database is opened, then brought up to date by its
 * migrations. The template's tables (settings, setting_values, refreshes, api_usage) are made after the app's, so an
 * app's migrations can make or change them too.
 * <p>
 * The app's schema version is SQLite's user_version: version 1 is {@link #tables()} (with {@link #newColumns()} and
 * {@link #cleanup()}), and each migration takes it one version up.
 */
public interface AppSchema {

    /** The app's tables at version 1 (CREATE TABLE IF NOT EXISTS ..., separated by ';'). */
    String tables();

    /** Columns added to version 1's tables later (ALTER TABLE ... ADD COLUMN: ignored if already there). */
    default List<String> newColumns() {
        return List.of();
    }

    /** Clean-ups of older versions' data, run after version 1's tables (each harmless twice). */
    default String cleanup() {
        return "";
    }

    /** The schema changes from version 2 on, in order. */
    default List<Migration> migrations() {
        return List.of();
    }

    /**
     * Whether a new database gets these tables. False once the app's tables are in Flyway files
     * (db/migration/V1__tables.sql...): then this only brings a database from before that up to its last version,
     * and Flyway carries on from there.
     */
    default boolean newDatabases() {
        return true;
    }

    /** What Clear Data keeps besides the template's settings, setting_values and api_usage (e.g. favourites). */
    default List<String> keptOnClear() {
        return List.of();
    }

    /** Run by Clear Data just before it empties the tables (e.g. to keep a kept table's links by name). */
    default void beforeClear(Store store, List<String> tables) {
    }

    /** One schema change: its SQL (statements separated by ';'), and Java for anything SQL can't do. */
    interface Migration {
        String sql();

        default void after(Statement s) throws SQLException {
        }
    }

    /** No tables of its own (the template's demo). */
    AppSchema NONE = () -> "";
}
