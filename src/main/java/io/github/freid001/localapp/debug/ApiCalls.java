package io.github.freid001.localapp.debug;

import java.io.IOException;
import java.net.URI;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import java.util.regex.Pattern;

import org.springframework.http.client.ClientHttpRequestInterceptor;
import org.springframework.http.client.ClientHttpResponse;

/**
 * The API Map (Settings › Debugging): which page asked which of our endpoints, and which external API each of them
 * (or a background job) called, by route, with counts, the last time, the average time and errors. Kept in memory
 * only (a restart starts it again) and never a key, a query or a body: only paths, with ids as {id}.
 *
 * <p>An app switches it on for its external APIs: a RestClient's {@code .requestInterceptor(ApiCalls.recording("GOAL
 * API"))}, or {@link #record} round another HTTP client; and names its background work: {@link #job}. Requests to
 * /api/... are noted by {@link ApiCallsFilter}.
 */
public final class ApiCalls {

    private ApiCalls() {
    }

    /** Who's calling now on this thread: "api:GET /api/x/{id}" while a request is handled, "job:Live refresh"... */
    private static final ThreadLocal<String> SOURCE = new ThreadLocal<>();

    /** One relationship: from, to, its type (REQUESTS or CALLS) and route (CALLS), and what happened. */
    static final class Link {
        final String from, to, type, route;
        long count, errors, totalMs;
        Instant lastAt;
        int lastStatus;

        Link(String from, String to, String type, String route) {
            this.from = from;
            this.to = to;
            this.type = type;
            this.route = route;
        }
    }

    private static final Map<String, Link> LINKS = new ConcurrentHashMap<>();
    private static final Map<String, String> NODE_TYPES = new ConcurrentHashMap<>();
    private static volatile Instant since = Instant.now();

    // ---------------------------------------------------------------- recording

    /** For a RestClient: each call it makes is noted as from whoever's calling now to this service, by route. */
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
        String from = SOURCE.get() != null ? SOURCE.get() : unnamedJob();
        String to = "ext:" + service;
        node(from, from.startsWith("job:") ? "job" : from.startsWith("page:") ? "page" : "endpoint");
        node(to, "external");
        add(from, to, "CALLS", route(path), status, ms);
    }

    // ---------------------------------------------------------------- the database

    private static final Pattern TABLE = Pattern.compile("(?i)\\b(?:FROM|JOIN|INTO|UPDATE)\\s+([A-Za-z_][A-Za-z0-9_]*)");
    private static final ThreadLocal<Boolean> QUIET = new ThreadLocal<>();

    /**
     * A statement on the app's database (Store): each table it reads (SELECT) or writes (INSERT, UPDATE, DELETE),
     * linked to whoever's asking now, as "db:table". Only table names: never the data.
     */
    public static void db(String sql, boolean write) {
        if (Boolean.TRUE.equals(QUIET.get()) || sql == null) {
            return;
        }
        String thread = Thread.currentThread().getName();
        boolean starting = "main".equals(thread) || "restartedMain".equals(thread);
        if (SOURCE.get() == null && !starting) {
            return;   // no page, URL or named job asking (a server thread between requests...): nothing worth a node
        }
        String from = SOURCE.get() != null ? SOURCE.get() : "job:App start";
        java.util.regex.Matcher m = TABLE.matcher(sql);
        java.util.Set<String> tables = new java.util.LinkedHashSet<>();
        while (m.find()) {
            String t = m.group(1).toLowerCase(java.util.Locale.ROOT);
            if (!t.startsWith("sqlite_") && !java.util.Set.of("select", "set", "values", "where").contains(t)) {   // (ON CONFLICT ... DO UPDATE SET)
                tables.add(t);
            }
        }
        boolean first = true;
        for (String t : tables) {
            node(from, from.startsWith("job:") ? "job" : from.startsWith("page:") ? "page" : "endpoint");
            node("db:" + t, "table");
            // the statement's own table is written; any it reads from (INSERT ... SELECT FROM x) are read
            add(from, "db:" + t, write && first ? "WRITES" : "READS", null, 200, 0);
            first = false;
        }
    }

    /** Work whose database use isn't noted (the map saving itself). */
    static void quietly(Runnable work) {
        QUIET.set(true);
        try {
            work.run();
        } finally {
            QUIET.remove();
        }
    }

    /** A page asking one of our endpoints (ApiCallsFilter). */
    static void request(String page, String endpoint, int status, long ms) {
        node(page, "page");
        node(endpoint, "endpoint");
        add(page, endpoint, "REQUESTS", null, status, ms);
    }

    private static void node(String id, String type) {
        NODE_TYPES.putIfAbsent(id, type);
    }

    private static void add(String from, String to, String type, String route, int status, long ms) {
        Link l = LINKS.computeIfAbsent(from + "|" + to + "|" + route + "|" + type, k -> new Link(from, to, type, route));
        synchronized (l) {
            l.count++;
            l.totalMs += ms;
            l.lastAt = Instant.now();
            l.lastStatus = status;
            if (status == 0 || status >= 400) {
                l.errors++;
            }
        }
    }

    // ---------------------------------------------------------------- who's calling

    /** Runs a background job under its name: the external calls it makes are linked to it. */
    public static void job(String name, Runnable work) {
        job(name, () -> {
            work.run();
            return null;
        });
    }

    public static <T> T job(String name, Supplier<T> work) {
        String before = SOURCE.get();
        SOURCE.set("job:" + name);
        try {
            return work.get();
        } finally {
            restore(before);
        }
    }

    /** Work handed to another thread keeps whoever started it (a request, a job) as the caller. */
    public static Runnable carry(Runnable work) {
        String source = SOURCE.get();
        return () -> {
            String before = SOURCE.get();
            SOURCE.set(source);
            try {
                work.run();
            } finally {
                restore(before);
            }
        };
    }

    /** The request being handled now is this endpoint (its Spring route, once known: ApiCallsInterceptor). */
    static void rename(String source) {
        SOURCE.set(source);
    }

    static void during(String source, Runnable work) {
        String before = SOURCE.get();
        SOURCE.set(source);
        try {
            work.run();
        } finally {
            restore(before);
        }
    }

    private static void restore(String before) {
        if (before == null) {
            SOURCE.remove();
        } else {
            SOURCE.set(before);
        }
    }

    /**
     * A call made outside any request or named job: the @Scheduled method it's running in, by name
     * ("job:LiveService.tick"), found on the stack, so a new scheduled job shows with no code of its own; else the
     * thread ("job:Thread stats-refresh"). (Named jobs, ApiCalls.job, read better.)
     */
    static String unnamedJob() {
        String found = StackWalker.getInstance(StackWalker.Option.RETAIN_CLASS_REFERENCE).walk(frames -> frames
                .filter(f -> !f.getClassName().startsWith("java.") && !f.getClassName().startsWith("jdk.")
                        && !f.getClassName().startsWith("org.springframework.") && f.getDeclaringClass() != ApiCalls.class)
                .filter(f -> scheduled(f.getDeclaringClass(), f.getMethodName()))
                .map(f -> f.getDeclaringClass().getSimpleName() + "." + f.getMethodName())
                .findFirst().orElse(null));
        return "job:" + (found != null ? found : "Thread " + Thread.currentThread().getName());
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

    /**
     * A RestClient for an external API with every call it makes noted (the API Map), under {@code service}
     * ("GOAL API"), or its host if null: use it in place of RestClient.create(baseUrl).
     */
    public static org.springframework.web.client.RestClient restClient(String baseUrl, String service) {
        String name = service != null ? service : URI.create(baseUrl).getHost();
        return org.springframework.web.client.RestClient.builder().baseUrl(baseUrl).requestInterceptor(recording(name)).build();
    }

    // ---------------------------------------------------------------- paths

    private static final Pattern DATE = Pattern.compile("\\d{4}-\\d{2}-\\d{2}");
    /** An id: all digits, a long letters-and-digits key (GOAL API's "cmtlehlw7mi99lh06so58i097"), or a hex id / UUID. */
    private static final Pattern ID = Pattern.compile("\\d+|(?=[A-Za-z]*\\d)[A-Za-z0-9]{16,}|[0-9a-fA-F-]{32,36}");

    /** A path with its ids as {id} and dates as {date} (one line per route, not one per game), no query. */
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

    /** The graph: {since, nodes: [{id, type, label, used}], relationships: [{from, to, type, route, count...}]}. */
    public static Map<String, Object> graph() {
        return graph(List.of());
    }

    /**
     * The graph, with every page the app has (pages: their routes, e.g. "/football/match/{id}") as a node even if
     * it hasn't been opened since the start (used: false), so the map shows the whole app, not just what's been used.
     */
    public static Map<String, Object> graph(List<String> pages) {
        // a page opened at /football/teams/epl is the app's page /football/teams/{tournament}: one node (as Spring routes it)
        org.springframework.util.AntPathMatcher matcher = new org.springframework.util.AntPathMatcher();
        java.util.function.UnaryOperator<String> asPage = id -> {
            if (!id.startsWith("page:")) {
                return id;
            }
            String path = id.substring(5);
            return pages.stream().filter(p -> p.equals(path)).findFirst()
                    .or(() -> pages.stream().filter(p -> p.contains("{") && matcher.match(p, path)).findFirst())
                    .map(p -> "page:" + p).orElse(id);
        };
        Map<String, String> types = new LinkedHashMap<>();
        NODE_TYPES.forEach((id, type) -> types.putIfAbsent(asPage.apply(id), type));
        Map<String, Boolean> used = new LinkedHashMap<>();
        types.keySet().forEach(id -> used.put(id, true));
        for (String page : pages) {
            String id = "page:" + page;
            if (!types.containsKey(id)) {
                types.put(id, "page");
                used.put(id, false);
            }
        }
        List<Map<String, Object>> nodes = new ArrayList<>();
        types.forEach((id, type) -> {
            Map<String, Object> n = new LinkedHashMap<>();
            n.put("id", id);
            n.put("type", type);
            n.put("label", id.substring(id.indexOf(':') + 1));
            n.put("used", used.get(id));
            nodes.add(n);
        });
        nodes.sort(Comparator.comparing(n -> String.valueOf(n.get("id"))));
        Map<String, Link> merged = new LinkedHashMap<>();   // (pages made one: their links added up)
        for (Link l : LINKS.values()) {
            synchronized (l) {
                String from = asPage.apply(l.from), to = asPage.apply(l.to);
                Link m = merged.computeIfAbsent(from + "|" + to + "|" + l.route + "|" + l.type, k -> new Link(from, to, l.type, l.route));
                m.count += l.count;
                m.errors += l.errors;
                m.totalMs += l.totalMs;
                if (m.lastAt == null || l.lastAt != null && l.lastAt.isAfter(m.lastAt)) {
                    m.lastAt = l.lastAt;
                    m.lastStatus = l.lastStatus;
                }
            }
        }
        List<Map<String, Object>> rels = new ArrayList<>();
        for (Link l : merged.values()) {
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("from", l.from);
            r.put("to", l.to);
            r.put("type", l.type);
            if (l.route != null) {
                r.put("route", l.route);
            }
            r.put("count", l.count);
            r.put("errors", l.errors);
            r.put("avgMs", l.count == 0 ? 0 : l.totalMs / l.count);
            r.put("lastAt", String.valueOf(l.lastAt));
            r.put("lastStatus", l.lastStatus);
            rels.add(r);
        }
        rels.sort(Comparator.comparing((Map<String, Object> r) -> (Long) r.get("count")).reversed());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("since", since.toString());
        out.put("nodes", nodes);
        out.put("relationships", rels);
        return out;
    }

    /** One relationship as saved (ApiCallsSaver): its nodes' types too. */
    public record Saved(String from, String to, String route, String type, String fromType, String toType,
                        long count, long errors, long totalMs, String lastAt, int lastStatus) {
    }

    /** Everything noted, to save. */
    public static List<Saved> saved() {
        List<Saved> out = new ArrayList<>();
        for (Link l : LINKS.values()) {
            synchronized (l) {
                out.add(new Saved(l.from, l.to, l.route == null ? "" : l.route, l.type, NODE_TYPES.getOrDefault(l.from, "endpoint"),
                        NODE_TYPES.getOrDefault(l.to, "external"), l.count, l.errors, l.totalMs, String.valueOf(l.lastAt), l.lastStatus));
            }
        }
        return out;
    }

    /** What was saved before the app last stopped, added to what's noted since (at the start: the map carries on). */
    public static void load(List<Saved> rows, Instant savedSince) {
        for (Saved r : rows) {
            if (r.from().startsWith("job:Thread http")) {
                continue;   // (saved before pages were named: a request's thread, not a job)
            }
            node(r.from(), r.fromType());
            node(r.to(), r.toType());
            String route = r.route().isEmpty() ? null : r.route();
            Link l = LINKS.computeIfAbsent(r.from() + "|" + r.to() + "|" + route + "|" + r.type(), k -> new Link(r.from(), r.to(), r.type(), route));
            synchronized (l) {
                l.count += r.count();
                l.errors += r.errors();
                l.totalMs += r.totalMs();
                Instant at = r.lastAt() == null || "null".equals(r.lastAt()) ? null : Instant.parse(r.lastAt());
                if (l.lastAt == null || at != null && at.isAfter(l.lastAt)) {
                    l.lastAt = at;
                    l.lastStatus = r.lastStatus();
                }
            }
        }
        if (savedSince != null && savedSince.isBefore(since)) {
            since = savedSince;
        }
    }

    public static Instant since() {
        return since;
    }

    /** Starts the map again (its Clear button). */
    public static void clear() {
        LINKS.clear();
        NODE_TYPES.clear();
        since = Instant.now();
    }
}
