package io.github.freid001.localapp.debug;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * The debug tools' settings, from the app's application.yaml:
 * <pre>
 * local-app:
 *   debug:
 *     tools: true               # false (e.g. a deployed app): the trace and the API docs are left out altogether
 *     tracing: true             # false: nothing traced (no Server-Timing header, no "Trace:" log lines)
 *     trace-internal-api: true  # false: the app's own pages and URLs aren't traced (jobs only)
 *     trace-external-api: true  # false: external API calls left out
 *     trace-database: tables    # tables (names and times) | time (just "database" and its time) | off
 * </pre>
 */
@ConfigurationProperties("local-app.debug")
public record DebugProperties(@DefaultValue("true") boolean tools,
                              @DefaultValue("true") boolean tracing,
                              @DefaultValue("true") boolean traceInternalApi,
                              @DefaultValue("true") boolean traceExternalApi,
                              @DefaultValue("tables") String traceDatabase) {

    /** As when application.yaml says nothing. */
    public static DebugProperties defaults() {
        return new DebugProperties(true, true, true, true, "tables");
    }
}
