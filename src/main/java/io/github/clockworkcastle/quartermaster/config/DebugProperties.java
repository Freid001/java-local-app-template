package io.github.clockworkcastle.quartermaster.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * The debug tools' settings, from the app's application.yaml:
 * <pre>
 * local-app:
 *   debug:
 *     tools: true               # false (e.g. a deployed app): the trace and the API docs are left out altogether
 *     tracing: true             # false: nothing traced (no Server-Timing header, no "Trace:" log lines)
 * </pre>
 */
@ConfigurationProperties("local-app.debug")
public record DebugProperties(@DefaultValue("true") boolean tools,
                              @DefaultValue("true") boolean tracing) {

    /** As when application.yaml says nothing. */
    public static DebugProperties defaults() {
        return new DebugProperties(true, true);
    }
}
