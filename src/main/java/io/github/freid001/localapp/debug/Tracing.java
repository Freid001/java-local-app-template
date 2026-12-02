package io.github.freid001.localapp.debug;

import java.net.URI;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.server.observation.ServerRequestObservationContext;
import org.springframework.scheduling.support.ScheduledTaskObservationContext;
import org.springframework.stereotype.Component;

import io.micrometer.common.KeyValue;
import io.micrometer.observation.Observation;
import io.micrometer.observation.ObservationHandler;
import io.micrometer.observation.ObservationRegistry;
import io.micrometer.observation.ObservationView;

import jakarta.servlet.http.HttpServletRequest;

/**
 * The trace, on Spring's Micrometer Observation (spring-boot-starter-actuator). Spring observes each request
 * (http.server.requests) and each {@code @Scheduled} job; the app names its other jobs (ApiCalls.job). Each of those,
 * at the top of its observations, is a trace: what it was, the page that asked (requests), its time, the database
 * tables it read or wrote and the external API calls it made, each timed. A request's trace goes out in the
 * standard Server-Timing header (ServerTiming: the browser's DevTools show it under Network → a request → Timing),
 * and a job's as one log line (nobody's browser sees it).
 *
 * <p>Only names and times, never values: table names (not the SQL or its values), paths with ids as {id} (no query,
 * body, headers or keys). Config, all on unless set:
 * <ul>
 *   <li>local-app.debug.tools: false (e.g. a deployed app) leaves the trace out altogether;</li>
 *   <li>local-app.debug.trace-internal-api: false leaves the app's own pages and URLs out (jobs only);</li>
 *   <li>local-app.debug.trace-external-api: false leaves the external API calls out;</li>
 *   <li>local-app.debug.trace-database: tables (the default: the tables read or written, with their times), time
 *       (just "database" and how long) or off.</li>
 * </ul>
 */
@Component("localAppTracing")
@ConditionalOnProperty(name = "local-app.debug.tools", havingValue = "true", matchIfMissing = true)
public class Tracing implements ObservationHandler<Observation.Context>, org.springframework.beans.factory.SmartInitializingSingleton {

    private static final Logger log = LoggerFactory.getLogger(Tracing.class);
    /** The observation ApiCalls.job makes (its job's name in the "job" key). */
    static final String JOB = "local-app.job";
    /** Settings → Debugging → Request Tracing (DebugSettings): Off, nothing's traced. */
    public static final String SETTING = "request-tracing";

    // (looked up once the app's beans are made: Spring adds this handler to the registry itself, so asking for the
    // registry while it's being made would go round in a circle)
    private final org.springframework.beans.factory.ObjectProvider<ObservationRegistry> registries;
    private volatile ObservationRegistry registry = ObservationRegistry.NOOP;
    private final boolean internal, external, database, tableNames;

    @org.springframework.beans.factory.annotation.Autowired
    public Tracing(org.springframework.beans.factory.ObjectProvider<ObservationRegistry> registries, DebugProperties debug,
                   org.springframework.beans.factory.ObjectProvider<io.github.freid001.localapp.settings.AppSettings> appSettings) {
        this(registries, debug.traceInternalApi(), debug.traceExternalApi(), debug.traceDatabase());
        this.appSettings = appSettings;
    }

    // ---------------------------------------------------------------- on or off (Settings → Debugging)

    private org.springframework.beans.factory.ObjectProvider<io.github.freid001.localapp.settings.AppSettings> appSettings;   // (tests: none, always on)
    private volatile Boolean on;     // the setting, as last read
    private volatile long onReadAt;

    /** Request Tracing switched on (read again when it's changed, after Reset Default Settings, and every 30 seconds). */
    boolean on() {
        if (appSettings == null) {
            return true;
        }
        Boolean v = on;
        if (v == null || System.nanoTime() - onReadAt > 30_000_000_000L) {
            try {
                var s = appSettings.getIfAvailable();
                v = s != null && s.isOn(SETTING);
            } catch (RuntimeException e) {
                v = false;   // no storage yet (Setup)
            }
            on = v;
            onReadAt = System.nanoTime();
        }
        return v;
    }

    @org.springframework.context.event.EventListener
    public void settingChanged(io.github.freid001.localapp.settings.AppSettings.Changed e) {
        if (SETTING.equals(e.key())) {
            on = null;
        }
    }

    @org.springframework.context.event.EventListener
    public void settingsReset(io.github.freid001.localapp.settings.SettingsController.SettingsReset e) {
        on = null;
    }

    Tracing(org.springframework.beans.factory.ObjectProvider<ObservationRegistry> registries,
            boolean internal, boolean external, String database) {
        this.registries = registries;
        this.internal = internal;
        this.external = external;
        String db = database == null ? "tables" : database.trim().toLowerCase(Locale.ROOT);
        this.database = !db.equals("off") && !db.equals("false");
        this.tableNames = !db.equals("time");
    }

    @Override
    public void afterSingletonsInstantiated() {
        use(registries.getIfAvailable(() -> ObservationRegistry.NOOP));
    }

    /** The registry Spring observes with (tests: one of their own, this handler added to it). */
    void use(ObservationRegistry r) {
        registry = r;
        ApiCalls.use(r, this);
    }

    // ---------------------------------------------------------------- a trace

    /** One request or job: what it was, the page that asked, its time, its tables and external calls. */
    static final class Trace {
        final String kind, page;   // kind: page (drawn), request (one of our URLs), job (background work)
        String name;
        final long t0 = System.nanoTime();
        long ms;
        final Map<String, long[]> tables = new LinkedHashMap<>();   // table → [reads, writes, nanoseconds]
        final List<Object[]> calls = new ArrayList<>();             // [service, route, status, ms]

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

        synchronized void call(String service, String route, int status, long ms) {
            calls.add(new Object[] {service, route, status, ms});
        }

        /** Milliseconds to one decimal place (a database statement often takes well under 1 ms). */
        static double ms(long nanos) {
            return Math.round(nanos / 100_000.0) / 10.0;
        }

        /** "[Live refresh] · 1200 ms · tables: games (read, 0.8 ms) · external: GOAL API /fixtures/{id}/statistics (290 ms)". */
        synchronized String line() {
            StringBuilder b = new StringBuilder(kind.equals("job") ? "[" + name + "]" : name);
            if (page != null) {
                b.append(" from ").append(page);
            }
            b.append(" · ").append(ms).append(" ms");
            List<String> t = new ArrayList<>();
            tables.forEach((table, rw) -> t.add(table.indexOf('.') > 0 ? label(table, rw) + " (" + ms(rw[2]) + " ms)"
                    : table + " (" + (rw[1] > 0 ? "write" : "read") + ", " + ms(rw[2]) + " ms)"));
            b.append(" · tables: ").append(t.isEmpty() ? "none" : String.join(", ", t));
            List<String> c = new ArrayList<>();
            calls.forEach(x -> c.add(x[0] + " " + x[1] + " (" + x[3] + " ms" + ((Integer) x[2] == 0 || (Integer) x[2] >= 400 ? ", failed " + x[2] : "") + ")"));
            b.append(" · external: ").append(c.isEmpty() ? "none" : String.join(", ", c));
            return b.toString();
        }

        /** The Server-Timing header's value: the database (per table) and each external call, timed so far. */
        synchronized String serverTiming() {
            List<String> parts = new ArrayList<>();
            int[] n = {0};
            tables.forEach((table, rw) -> parts.add("db-" + (++n[0]) + ";dur=" + ms(rw[2]) + ";desc=\""
                    + quote(label(table, rw)) + "\""));
            n[0] = 0;
            calls.forEach(x -> parts.add("ext-" + (++n[0]) + ";dur=" + x[3] + ";desc=\"" + quote(x[0] + " " + x[1]) + "\""));
            return String.join(", ", parts);
        }

        private static String quote(String s) {
            return s.replace("\\", "\\\\").replace("\"", "'");
        }
    }

    // ---------------------------------------------------------------- the observations

    @Override
    public boolean supportsContext(Observation.Context context) {
        return true;
    }

    @Override
    public void onStart(Observation.Context context) {
        if (!on()) {
            return;   // switched off in Settings: no trace, no header, no log line
        }
        if (context instanceof ServerRequestObservationContext s) {   // a request: a page drawn, or one of our URLs
            HttpServletRequest r = s.getCarrier();
            if (internal && r != null && traced(r)) {
                boolean api = r.getRequestURI().startsWith("/api/");
                context.put(Trace.class, new Trace(api ? "request" : "page",
                        r.getMethod() + " " + ApiCalls.route(r.getRequestURI()), api ? pageOf(r) : null));
            }
        } else if (context instanceof ScheduledTaskObservationContext t) {   // a @Scheduled method: named after it
            if (traceOf(context.getParentObservation()) == null) {
                context.put(Trace.class, new Trace("job", t.getTargetClass().getSimpleName() + "." + t.getMethod().getName(), null));
            }
        } else if (JOB.equals(context.getName())) {   // a job named by the app (ApiCalls.job)
            KeyValue name = context.getLowCardinalityKeyValue("job");
            String job = name == null ? "Job" : name.getValue();
            Trace outer = traceOf(context.getParentObservation());
            if (outer != null && outer.kind.equals("job")) {
                outer.name = job;   // inside a scheduled one: the scheduled one goes by the job's name
            } else if (outer == null) {
                context.put(Trace.class, new Trace("job", job, null));
            }
        }
    }

    @Override
    public void onStop(Observation.Context context) {
        Trace t = context.get(Trace.class);   // a trace of its own (not one it's part of)
        if (t == null) {
            return;
        }
        t.ms = (System.nanoTime() - t.t0) / 1_000_000;
        if (context instanceof ServerRequestObservationContext s && s.getPathPattern() != null && s.getCarrier() != null) {
            t.name = s.getCarrier().getMethod() + " " + s.getPathPattern();   // as Spring routes it, not each address
        }
        if (t.kind.equals("job")) {
            log.info("Trace: {}", t.line());   // (a request's went out in its Server-Timing header)
        } else {
            log.debug("Trace: {}", t.line());
        }
        last = t;
    }

    volatile Trace last;   // (tests)

    /** The trace the work running now belongs to: the nearest one up its observations. */
    Trace current() {
        return traceOf(registry.getCurrentObservation());
    }

    private static Trace traceOf(ObservationView o) {
        while (o != null) {
            Trace t = o.getContextView().get(Trace.class);
            if (t != null) {
                return t;
            }
            o = o.getContextView().getParentObservation();
        }
        return null;
    }

    // ---------------------------------------------------------------- what the app adds (ApiCalls)

    void external(String service, String route, int status, long ms) {
        Trace t = current();
        if (external && t != null) {
            t.call(service, route, status, ms);
        }
    }

    private static final Pattern TABLE = Pattern.compile("(?i)\\b(?:FROM|JOIN|INTO|UPDATE)\\s+([A-Za-z_][A-Za-z0-9_]*)");
    private static final Set<String> NOT_TABLES = Set.of("select", "set", "values", "where");

    /** A repository call by its name ("GameRepository.upcoming"; "database" with trace-database: time); never its SQL. */
    void repository(String name, long nanos) {
        Trace t = current();
        if (!database || t == null || name == null) {
            return;
        }
        t.table(tableNames ? name : "database", false, nanos);
    }

    /** What an entry is called: a table with (read) or (write); a repository call with how many times, if more than once. */
    static String label(String name, long[] rw) {
        if (name.indexOf('.') > 0) {
            return name + (rw[0] > 1 ? " ×" + rw[0] : "");
        }
        return name + (rw[1] > 0 ? " (write)" : " (read)");
    }

    /** A statement's tables (the one it writes, or reads, gets its time) or just "database"; never the SQL itself. */
    void database(String sql, boolean write, long nanos) {
        Trace t = current();
        if (!database || t == null || sql == null) {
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
        if (!tableNames && !tables.isEmpty()) {
            tables = Set.of("database");
        }
        boolean first = true;
        for (String name : tables) {
            t.table(name, write && first, first ? nanos : 0);
            first = false;
        }
    }

    // ---------------------------------------------------------------- requests

    /** Traced: a page or one of the app's URLs; not files, the template's own pages, errors, /actuator or the API docs. */
    static boolean traced(HttpServletRequest r) {
        String uri = r.getRequestURI();
        String last = uri.substring(uri.lastIndexOf('/') + 1);
        return !uri.startsWith("/core/") && !uri.startsWith("/ui/") && !uri.startsWith("/error") && !uri.startsWith("/actuator")
                && !uri.startsWith("/v3/api-docs") && !uri.startsWith("/swagger-ui")
                && !last.contains(".") && !String.valueOf(pageOf(r)).startsWith("/ui/");
    }

    /** The page a request came from: its Referer's path, ids as {id}; null without one. */
    static String pageOf(HttpServletRequest r) {
        String ref = r.getHeader("Referer");
        if (ref == null || ref.isBlank()) {
            return null;
        }
        try {
            String path = URI.create(ref).getPath();
            return path == null || path.isBlank() ? null : ApiCalls.route(path);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
