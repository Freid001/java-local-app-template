package io.github.clockworkcastle.quartermaster.debug;

import java.io.IOException;
import java.net.URI;
import java.util.function.Supplier;
import java.util.regex.Pattern;

import org.springframework.http.client.ClientHttpRequestInterceptor;
import org.springframework.http.client.ClientHttpResponse;
import org.springframework.http.client.observation.ClientRequestObservationContext;
import org.springframework.http.client.observation.ClientRequestObservationConvention;
import org.springframework.http.client.observation.DefaultClientRequestObservationConvention;
import org.springframework.web.client.RestClient;

import io.micrometer.common.KeyValue;
import io.micrometer.observation.Observation;
import io.micrometer.observation.ObservationRegistry;

/**
 * What an app tells the trace (Tracing, on Spring's Micrometer Observation): its background jobs by name
 * ({@link #job}), its external API calls (a RestClient from Spring's builder is observed by Spring itself, named
 * with {@link #named}; {@link #recording} on one of its own; {@link #record} round another HTTP client) and, from the Store, its database work ({@link #db}: table names and times only). Requests and
 * {@code @Scheduled} jobs are observed by Spring itself. With the trace off (local-app.debug.tools: false) these do
 * nothing beyond running the work.
 */
public final class ApiCalls {

    private ApiCalls() {
    }

    static volatile ObservationRegistry registry = ObservationRegistry.NOOP;
    static volatile Tracing tracing;

    /** Set by Tracing when the app starts (with local-app.debug.tools on). */
    static void use(ObservationRegistry r, Tracing t) {
        registry = r;
        tracing = t;
    }

    // ---------------------------------------------------------------- background work

    /** Runs background work as an observation under its name: its own trace (or names the scheduled one it's in). */
    public static void job(String name, Runnable work) {
        Observation.createNotStarted(Tracing.JOB, registry).lowCardinalityKeyValue("job", name).observe(work);
    }

    public static <T> T job(String name, Supplier<T> work) {
        return Observation.createNotStarted(Tracing.JOB, registry).lowCardinalityKeyValue("job", name).observe(work);
    }

    /** Work handed to another thread stays part of the same trace. */
    public static Runnable carry(Runnable work) {
        Observation current = registry.getCurrentObservation();
        return current == null ? work : () -> current.scoped(work);
    }

    // ---------------------------------------------------------------- external calls

    /**
     * The Spring way, for a RestClient made from Spring's {@code RestClient.Builder} (which observes each call): its
     * calls are in the trace under {@code service} rather than the host, e.g.
     * {@code builder.baseUrl(url).observationConvention(ApiCalls.named("GOAL API")).build()}.
     */
    public static ClientRequestObservationConvention named(String service) {
        return new DefaultClientRequestObservationConvention() {
            @Override
            protected KeyValue clientName(
                    ClientRequestObservationContext context) {
                return KeyValue.of("client.name", service);
            }
        };
    }

    /**
     * For a RestClient that isn't made from Spring's builder (so isn't observed): each call it makes is added to the
     * trace running now, under {@code service} ("GOAL API"). Not with Spring's builder too: that would count it twice.
     */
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

    /** A RestClient of its own (not Spring's builder) for an external API, its calls traced under {@code service} (or its host). */
    public static RestClient restClient(String baseUrl, String service) {
        String name = service != null ? service : URI.create(baseUrl).getHost();
        return RestClient.builder().baseUrl(baseUrl).requestInterceptor(recording(name)).build();
    }

    /** One external call (status 0: it failed before an answer): for an HTTP client that isn't a RestClient. */
    public static void record(String service, URI uri, int status, long ms) {
        record(service, uri.getPath(), status, ms);
    }

    public static void record(String service, String path, int status, long ms) {
        Tracing t = tracing;
        if (t != null) {
            t.external(service, route(path), status, ms);
        }
    }

    // ---------------------------------------------------------------- the database

    /** A statement on the app's database (Store): its tables and time, added to the trace running now. Never the SQL. */
    /** A repository call (e.g. "GameRepository.upcoming") and how long it took: in the trace by name (RepositorySupport). */
    public static void repository(String name, long nanos) {
        Tracing t = tracing;
        if (t != null) {
            t.repository(name, nanos);
        }
    }

    /** Inside a repository call on this thread: its statements count as the call (by its name), not as tables too. */
    private static final ThreadLocal<int[]> inRepository = ThreadLocal.withInitial(() -> new int[1]);

    /** RepositorySupport: a repository call starts (true) or ends (false) on this thread. */
    public static void inRepository(boolean starting) {
        inRepository.get()[0] += starting ? 1 : -1;
    }

    public static void db(String sql, boolean write, long nanos) {
        if (inRepository.get()[0] > 0) {
            return;   // (counted as the repository call it's part of)
        }
        Tracing t = tracing;
        if (t != null) {
            t.database(sql, write, nanos);
        }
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
}
