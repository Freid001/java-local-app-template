package io.github.clockworkcastle.quartermaster.debug;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import io.micrometer.observation.Observation;
import io.micrometer.observation.ObservationRegistry;
import io.github.clockworkcastle.quartermaster.config.DebugProperties;

/** local-app.debug.tracing: false: nothing's traced (no trace, so no Server-Timing header and no log line). */
class TracingOffTest {

    @AfterEach
    void off() {
        ApiCalls.use(ObservationRegistry.NOOP, null);
    }

    @Test
    void withTracingOffAJobLeavesNoTrace() {
        DebugProperties debug = new DebugProperties(true, false);
        Tracing t = new Tracing(null, debug);
        ObservationRegistry registry = ObservationRegistry.create();
        registry.observationConfig().observationHandler(t);
        t.use(registry);
        assertThat(t.on()).isFalse();
        ApiCalls.job("Refresh Matches", () -> ApiCalls.repository("GameRepository.game", 100_000));
        assertThat(t.last).isNull();
        assertThat(DebugProperties.defaults().tracing()).as("on unless set").isTrue();
    }
}
