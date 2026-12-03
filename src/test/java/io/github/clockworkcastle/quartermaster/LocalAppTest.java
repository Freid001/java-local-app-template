package io.github.clockworkcastle.quartermaster;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

/** Spring's settings for a local app: on this computer only, actuator health only, API docs only with the debug tools. */
class LocalAppTest {

    @Test
    void theApiDocsFollowTheDebugToolsAndTheAppsOwnSettingsWin() {
        Map<String, Object> p = LocalApp.springDefaults(Map.of("server.port", 8517));
        assertThat(p).containsEntry("server.address", "127.0.0.1").containsEntry("server.port", 8517)
                .containsEntry("management.endpoints.web.exposure.include", "health")
                .containsEntry("springdoc.api-docs.enabled", "${local-app.debug.tools:true}")
                .containsEntry("springdoc.swagger-ui.enabled", "${local-app.debug.tools:true}");
    }
}
