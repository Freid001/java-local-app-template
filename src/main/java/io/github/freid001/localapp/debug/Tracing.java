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
import io.github.freid001.localapp.config.DebugProperties;

/**
 * The trace, on Spring's Micrometer Observation (spring-boot-starter-actuator). Spring observes each request
 * (http.server.requests) and each {@code @Scheduled} job; the app names its other jobs (ApiCalls.job). Each of those,
 * at the top of its observations, is a trace: what it was, the page that asked (requests), its time, the database
 * tables it read or wrote and the external API calls it made, each timed. A request's trace goes out in the
 * standard Server-Timing header (ServerTiming: the browser's DevTools show it under Network → a request → Timing),
 * and a job's as one log line (nobody's browser sees it).
 *
 * <p>Only names and times, never values: repository and table names (not the SQL or its values), paths with ids
 * as {id} (no query, body, headers or keys). Config: local-app.debug.tracing: false traces nothing;
 * local-app.debug.tools: false (e.g. a deployed app) leaves the trace out altogether.
 */
@Component("localAppTracing")
@ConditionalOnProperty(name = "local-app.debug.tools", havingValue = "true", matchIfMissing = true)
public class Tracing implements ObservationHandler<Observation.Context>, org.springframework.beans.factory.SmartInitializingSingleton {

    private static final Logger log = LoggerFactory.getLogger(Tracing.class);
    /** The observation ApiCalls.job makes (its job's name in the "job" key). */
    static final String JOB = "local-app.job";

    // (looked up once the app's beans are made: Spring adds this handler to the registry itself, so asking for the
    // registry while it's being made would go round in a circle)
    private final org.springframework.beans.factory.ObjectProvider<ObservationRegistry> registries;
    private volatile ObservationRegistry registry = ObservationRegistry.NOOP;
    private final boolean on;   // local-app.debug.tracing: off, nothing's traced

    @org.springframework.beans.factory.annotation.Autowired
    public Tracing(org.springframework.beans.factory.ObjectProvider<ObservationRegistry> registries, DebugProperties debug) {
        this(registries, debug.tracing());
    }

    Tracing(org.springframework.beans.factory.ObjectProvider<ObservationRegistry> registries, boolean on) {
        this.registries = registries;
        this.on = on;
    }

    boolean on() {
        return on;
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
        if (context instanceof org.springframework.http.client.observation.ClientRequestObservationContext) {
            context.put(ClientStart.class, new ClientStart(System.nanoTime()));   // an external call: timed at its end
        } else if (context instanceof ServerRequestObservationContext s) {   // a request: a page drawn, or one of our URLs
            HttpServletRequest r = s.getCarrier();
            if (r != null && traced(r)) {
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
        if (context instanceof org.springframework.http.client.observation.ClientRequestObservationContext c) {
            external(c);
            return;
        }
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

    /** When an external call (a client observation) started. */
    private record ClientStart(long nanos) {
    }

    /**
     * An external call as Spring observes it (http.client.requests: any RestClient made from Spring's RestClient.Builder),
     * added to the trace it's part of: its service (client.name: the host, or the app's name for it, ApiCalls.named),
     * its path with ids as {id} (no query), its status (0: no answer) and its time.
     */
    private void external(org.springframework.http.client.observation.ClientRequestObservationContext c) {
        ClientStart start = c.get(ClientStart.class);
        Trace t = traceOf(c.getParentObservation());
        if (start == null || t == null || c.getCarrier() == null) {
            return;
        }
        io.micrometer.common.KeyValue name = c.getLowCardinalityKeyValue("client.name");
        java.net.URI uri = c.getCarrier().getURI();
        String service = name != null && !"none".equals(name.getValue()) ? name.getValue() : uri.getHost();
        int status = 0;
        try {
            if (c.getResponse() != null) {
                status = c.getResponse().getStatusCode().value();
            }
        } catch (java.io.IOException | RuntimeException e) {
            status = 0;
        }
        t.call(service, ApiCalls.route(uri.getPath()), status, (System.nanoTime() - start.nanos()) / 1_000_000);
    }

    void external(String service, String route, int status, long ms) {
        Trace t = current();
        if (t != null) {
            t.call(service, route, status, ms);
        }
    }

    private static final Pattern TABLE = Pattern.compile("(?i)\\b(?:FROM|JOIN|INTO|UPDATE)\\s+([A-Za-z_][A-Za-z0-9_]*)");
    private static final Set<String> NOT_TABLES = Set.of("select", "set", "values", "where");

    /** A repository call by its name ("GameRepository.upcoming"); never its SQL. */
    void repository(String name, long nanos) {
        Trace t = current();
        if (t == null || name == null) {
            return;
        }
        t.table(name, false, nanos);
    }

    /** What an entry is called: a table with (read) or (write); a repository call with how many times, if more than once. */
    static String label(String name, long[] rw) {
        if (name.indexOf('.') > 0) {
            return name + (rw[0] > 1 ? " ×" + rw[0] : "");
        }
        return name + (rw[1] > 0 ? " (write)" : " (read)");
    }

    /** A statement's tables (the one it writes, or reads, gets its time); never the SQL itself. */
    void database(String sql, boolean write, long nanos) {
        Trace t = current();
        if (t == null || sql == null) {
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
