package io.github.freid001.localapp.debug;

import java.io.IOException;
import java.net.URI;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.client.ClientHttpRequestInterceptor;
import org.springframework.http.client.ClientHttpResponse;

/**
 * The Request Overlay (Settings › Debugging): while it's on, each request to the app (a page, or one of its
 * /api/... URLs) and each background job is traced: which page asked, how long it took, the database tables it read
 * or wrote, and the external API endpoints it called (with their times). The last 100 are kept in memory for the
 * overlay (GET /api/debug/requests) and each is logged as one line. Off (the default): nothing is noted at all.
 *
 * <p>Only names and times, never values: table names (not SQL or its values), paths with ids as {id} (no query, no
 * body, no headers, no keys). The app only listens on this computer (127.0.0.1); a deployed app must not run this.
 *
 * <p>An app switches it on for its external APIs: a RestClient's {@code .requestInterceptor(ApiCalls.recording("GOAL
 * API"))} (or {@link #restClient}), or {@link #record} round another HTTP client; and may name its background work:
 * {@link #job} (a {@code @Scheduled} method is named after itself without it).
 */
public final class ApiCalls {

    private static final Logger log = LoggerFactory.getLogger(ApiCalls.class);
    private static final int KEPT = 100;

    private ApiCalls() {
    }

    private static volatile boolean on;
    private static volatile boolean internal = true, external = true, database = true, tableNames = true;

    /**
     * How much of the database is traced (config local-app.debug.trace-database): "tables" (the default: the tables
     * read or written, with their times), "time" (just "database" and how long it took: no names at all) or "off".
     * Never the SQL or any values, whichever.
     */
    static void traceDatabase(String how) {
        String h = how == null ? "tables" : how.trim().toLowerCase(Locale.ROOT);
        database = !h.equals("off") && !h.equals("false");
        tableNames = !h.equals("time");
    }

    /** Whether the app's own pages and URLs are traced (config local-app.debug.trace-internal-api; false: jobs only). */
    static void traceInternal(boolean value) {
        internal = value;
    }

    static boolean tracesInternal() {
        return internal;
    }

    /** Whether external API calls are traced (config local-app.debug.trace-external-api; false: left out). */
    static void traceExternal(boolean value) {
        external = value;
    }

    /** Whether requests are traced now (Settings › Debugging › Request Overlay). */
    public static boolean on() {
        return on;
    }

    /** Turns tracing on or off; off forgets what was kept. */
    public static void setOn(boolean value) {
        on = value;
        if (!value) {
            clear();
        }
    }

    // ---------------------------------------------------------------- a trace

    /** One request or job: what it was, the page that asked, its time and status, its tables and external calls. */
    static final class Trace {
        final String kind, page;   // kind: page (drawn), request (one of our URLs), job (background work)
        String name;
        final Instant at = Instant.now();
        final long t0 = System.nanoTime();
        long seq, ms;
        int status;
        final Map<String, long[]> tables = new LinkedHashMap<>();   // table → [reads, writes, nanoseconds]
        final List<Map<String, Object>> calls = new ArrayList<>();

        Trace(String kind, String name, String page) {
            this.kind = kind;
            this.name = name;
            this.page = page;
        }

        synchronized void table(String table, boolean write, long nanos) {
            long[] t = tables.computeIfAbsent(table, k -> new long[3]);
            t[write ? 1 : 0]++;
            t[2] += nanos;
        }

        /** Milliseconds to one decimal place (a database statement often takes well under 1 ms). */
        static double ms(long nanos) {
            return Math.round(nanos / 100_000.0) / 10.0;
        }

        synchronized void call(String service, String route, int status, long ms) {
            Map<String, Object> c = new LinkedHashMap<>();
            c.put("service", service);
            c.put("route", route);
            c.put("status", status);
            c.put("ms", ms);
            c.put("startMs", Math.max(0, (System.nanoTime() - t0) / 1_000_000 - ms));   // when it started, in the trace
            calls.add(c);
        }

        synchronized Map<String, Object> json() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("seq", seq);
            m.put("kind", kind);
            m.put("name", name);
            if (page != null) {
                m.put("page", page);
            }
            m.put("at", at.toString());
            m.put("ms", ms);
            m.put("status", status);
            List<Map<String, Object>> t = new ArrayList<>();
            long[] db = {0};
            tables.forEach((table, rw) -> {
                Map<String, Object> x = new LinkedHashMap<>();
                x.put("table", table);
                x.put("reads", rw[0]);
                x.put("writes", rw[1]);
                x.put("ms", ms(rw[2]));
                db[0] += rw[2];
                t.add(x);
            });
            m.put("tables", t);
            m.put("dbMs", ms(db[0]));   // all its database statements together
            m.put("calls", new ArrayList<>(calls));
            return m;
        }

        /** "GET /api/football/live from /football · 4 ms · 200 · tables: live_fixtures (read) · external: none". */
        synchronized String line() {
            StringBuilder b = new StringBuilder(kind.equals("job") ? "[" + name + "]" : name);
            if (page != null) {
                b.append(" from ").append(page);
            }
            b.append(" · ").append(ms).append(" ms");
            if (status > 0 && !kind.equals("job")) {
                b.append(" · ").append(status);
            }
            List<String> t = new ArrayList<>();
            tables.forEach((table, rw) -> t.add(table + " (" + (rw[1] > 0 ? "write" : "read") + ", " + ms(rw[2]) + " ms)"));
            b.append(" · tables: ").append(t.isEmpty() ? "none" : String.join(", ", t));
            List<String> c = new ArrayList<>();
            calls.forEach(x -> c.add(x.get("service") + " " + x.get("route") + " (" + x.get("ms") + " ms)"));
            b.append(" · external: ").append(c.isEmpty() ? "none" : String.join(", ", c));
            return b.toString();
        }
    }

    private static final ThreadLocal<Trace> CURRENT = new ThreadLocal<>();
    private static final ThreadLocal<Boolean> QUIET = new ThreadLocal<>();
    private static final Deque<Trace> DONE = new ArrayDeque<>();
    private static final AtomicLong SEQ = new AtomicLong();

    /** Starts a trace on this thread (the filter, a job). Null when tracing is off. */
    static Trace start(String kind, String name, String page) {
        if (!on) {
            return null;
        }
        Trace t = new Trace(kind, name, page);
        CURRENT.set(t);
        return t;
    }

    /** Ends it: kept for the overlay (the last 100) and logged as one line. */
    static void finish(Trace t, int status) {
        CURRENT.remove();
        if (t == null || !on) {
            return;
        }
        t.ms = (System.nanoTime() - t.t0) / 1_000_000;
        t.status = status;
        t.seq = SEQ.incrementAndGet();
        synchronized (DONE) {
            DONE.addFirst(t);
            while (DONE.size() > KEPT) {
                DONE.removeLast();
            }
        }
        log.info("Request trace: {}", t.line());
    }

    /** The request being handled now is this (its Spring route, once known: ApiCallsInterceptor). */
    static void rename(String name) {
        Trace t = CURRENT.get();
        if (t != null) {
            t.name = name;
        }
    }

    // ---------------------------------------------------------------- external calls

    /** For a RestClient: each call it makes is added to whoever's trace is running (by route). */
    public static ClientHttpRequestInterceptor recording(String service) {
        return (request, body, execution) -> {
            long t0 = System.nanoTime();
            try {
                ClientHttpResponse res = execution.execute(request, body);
                record(service, request.getURI(), res.getStatusCode().value(), (System.nanoTime() - t0) / 1_000_000);
                return res;
            } catch (IOException | RuntimeException e) {
                record(service, request.getURI(), 0, (System.nanoTime() - t0) / 1_000_000);
                throw e;
            }
        };
    }

    /** One external call (status 0: it failed before an answer): for an HTTP client that isn't a RestClient. */
    public static void record(String service, URI uri, int status, long ms) {
        record(service, uri.getPath(), status, ms);
    }

    public static void record(String service, String path, int status, long ms) {
        if (!on || !external) {
            return;
        }
        Trace t = CURRENT.get();
        if (t != null) {
            t.call(service, route(path), status, ms);
            return;
        }
        // made outside any request or named job: a trace of its own, under the @Scheduled method (or thread) making it
        Trace own = new Trace("job", unnamedJob(), null);
        own.call(service, route(path), status, ms);
        finish(own, status);
    }

    /** A RestClient for an external API with every call it makes traced, under {@code service} (or its host). */
    public static org.springframework.web.client.RestClient restClient(String baseUrl, String service) {
        String name = service != null ? service : URI.create(baseUrl).getHost();
        return org.springframework.web.client.RestClient.builder().baseUrl(baseUrl).requestInterceptor(recording(name)).build();
    }

    // ---------------------------------------------------------------- the database

    private static final Pattern TABLE = Pattern.compile("(?i)\\b(?:FROM|JOIN|INTO|UPDATE)\\s+([A-Za-z_][A-Za-z0-9_]*)");
    private static final Set<String> NOT_TABLES = Set.of("select", "set", "values", "where");

    /**
     * A statement on the app's database (Store): each table it reads (SELECT) or writes (INSERT, UPDATE, DELETE), added
     * to whoever's trace is running. Only table names: never the SQL or its values.
     */
    public static void db(String sql, boolean write) {
        db(sql, write, 0);
    }

    /** The same, with how long the statement took (counted against its own table, the one it reads or writes). */
    public static void db(String sql, boolean write, long nanos) {
        Trace t = CURRENT.get();
        if (!on || !database || t == null || sql == null || Boolean.TRUE.equals(QUIET.get())) {
            return;
        }
        Matcher m = TABLE.matcher(sql);
        Set<String> tables = new LinkedHashSet<>();
        while (m.find()) {
            String name = m.group(1).toLowerCase(Locale.ROOT);
            if (!name.startsWith("sqlite_") && !NOT_TABLES.contains(name)) {
                tables.add(name);
            }
        }
        if (!tableNames && !tables.isEmpty()) {   // ("time": just that it used the database, and how long)
            tables = Set.of("database");
        }
        boolean first = true;
        for (String name : tables) {
            t.table(name, write && first, first ? nanos : 0);   // the statement's own table is written; any it reads from (INSERT ... SELECT) are read
            first = false;
        }
    }

    /** Work whose database use isn't traced. */
    static void quietly(Runnable work) {
        QUIET.set(true);
        try {
            work.run();
        } finally {
            QUIET.remove();
        }
    }

    // ---------------------------------------------------------------- background work

    /** Runs a background job as a trace of its own, under its name. */
    public static void job(String name, Runnable work) {
        job(name, () -> {
            work.run();
            return null;
        });
    }

    public static <T> T job(String name, Supplier<T> work) {
        Trace before = CURRENT.get();
        Trace t = start("job", name, null);
        int status = 200;
        try {
            return work.get();
        } catch (RuntimeException e) {
            status = 500;
            throw e;
        } finally {
            if (t != null) {
                finish(t, status);
            }
            if (before != null) {
                CURRENT.set(before);
            }
        }
    }

    /** Work handed to another thread is part of the same trace (a request's, a job's). */
    public static Runnable carry(Runnable work) {
        Trace t = CURRENT.get();
        return () -> {
            Trace before = CURRENT.get();
            if (t != null) {
                CURRENT.set(t);
            }
            try {
                work.run();
            } finally {
                if (before == null) {
                    CURRENT.remove();
                } else {
                    CURRENT.set(before);
                }
            }
        };
    }

    /**
     * The @Scheduled method a call outside any request or job is made in, by name ("LiveService.tick"), found on the
     * stack, so a new scheduled job shows with no code of its own; else the thread ("Thread stats-refresh").
     */
    static String unnamedJob() {
        String found = StackWalker.getInstance(StackWalker.Option.RETAIN_CLASS_REFERENCE).walk(frames -> frames
                .filter(f -> !f.getClassName().startsWith("java.") && !f.getClassName().startsWith("jdk.")
                        && !f.getClassName().startsWith("org.springframework.") && f.getDeclaringClass() != ApiCalls.class)
                .filter(f -> scheduled(f.getDeclaringClass(), f.getMethodName()))
                .map(f -> f.getDeclaringClass().getSimpleName() + "." + f.getMethodName())
                .findFirst().orElse(null));
        return found != null ? found : "Thread " + Thread.currentThread().getName();
    }

    private static boolean scheduled(Class<?> type, String method) {
        for (java.lang.reflect.Method m : type.getDeclaredMethods()) {
            if (m.getName().equals(method)) {
                for (java.lang.annotation.Annotation a : m.getAnnotations()) {
                    if (a.annotationType().getName().equals("org.springframework.scheduling.annotation.Scheduled")) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    // ---------------------------------------------------------------- paths

    private static final Pattern DATE = Pattern.compile("\\d{4}-\\d{2}-\\d{2}");
    /** An id: all digits, a long letters-and-digits key (GOAL API's "cmtlehlw7mi99lh06so58i097"), or a hex id / UUID. */
    private static final Pattern ID = Pattern.compile("\\d+|(?=[A-Za-z]*\\d)[A-Za-z0-9]{16,}|[0-9a-fA-F-]{32,36}");

    /** A path with its ids as {id} and dates as {date}, no query. */
    public static String route(String path) {
        if (path == null || path.isEmpty()) {
            return "/";
        }
        int q = path.indexOf('?');
        String p = q >= 0 ? path.substring(0, q) : path;
        StringBuilder out = new StringBuilder();
        for (String seg : p.split("/")) {
            if (seg.isEmpty()) {
                continue;
            }
            out.append('/').append(DATE.matcher(seg).matches() ? "{date}" : ID.matcher(seg).matches() ? "{id}" : seg);
        }
        return out.isEmpty() ? "/" : out.toString();
    }

    // ---------------------------------------------------------------- reading

    /** The traces after {@code after} (a seq), newest first: what the overlay hasn't shown yet. */
    public static List<Map<String, Object>> requests(long after) {
        List<Map<String, Object>> out = new ArrayList<>();
        synchronized (DONE) {
            for (Trace t : DONE) {
                if (t.seq <= after) {
                    break;
                }
                out.add(t.json());
            }
        }
        return out;
    }

    /** Forgets the traces kept (the overlay's Clear). */
    public static void clear() {
        synchronized (DONE) {
            DONE.clear();
        }
    }
}
