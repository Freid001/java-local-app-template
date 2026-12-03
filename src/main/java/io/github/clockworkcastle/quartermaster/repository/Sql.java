package io.github.clockworkcastle.quartermaster.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.RowMapper;

/**
 * Small helpers for SQL run with Spring's {@code JdbcClient}, so values are stored the way SQLite apps here keep them
 * (and the way {@link Store} keeps its own): true / false as 1 / 0, times ({@link Instant}) as ISO-8601 text in UTC.
 * SQLite has no boolean or time types, so without this each repository would pick its own.
 * <pre>
 * db.sql("UPDATE notes SET pinned = ?, saved_at = ? WHERE id = ?").params(Sql.values(true, Instant.now(), id)).update();
 * Optional&lt;String&gt; title = Sql.first(db.sql("SELECT title FROM notes WHERE id = ?").params(Sql.values(id))
 *         .query(Sql.map(rs -&gt; rs.getString(1))).list());
 * </pre>
 * Outgrown (another database, typed columns)? Spring's own {@code JdbcClient.param} with your database's types.
 */
public final class Sql {

    private Sql() {
    }

    /** Reads one row of a query result (a ResultSet at that row). */
    @FunctionalInterface
    public interface Row<T> {
        T read(ResultSet rs) throws SQLException;
    }

    /** The values for a statement's ? parameters, as they're stored: booleans as 1 / 0, Instants as ISO-8601 text. */
    public static Object[] values(Object... args) {
        Object[] out = new Object[args.length];
        for (int i = 0; i < args.length; i++) {
            Object a = args[i];
            out[i] = a instanceof Boolean b ? (b ? 1 : 0) : a instanceof Instant t ? t.toString() : a;
        }
        return out;
    }

    /** A row reader as Spring's RowMapper. */
    public static <T> RowMapper<T> map(Row<T> row) {
        return (rs, rowNum) -> row.read(rs);
    }

    /** The first row, if there is one and it isn't null. */
    public static <T> Optional<T> first(List<T> rows) {
        return rows.isEmpty() ? Optional.empty() : Optional.ofNullable(rows.get(0));
    }
}
