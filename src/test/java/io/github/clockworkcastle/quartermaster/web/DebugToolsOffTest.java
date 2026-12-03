package io.github.clockworkcastle.quartermaster.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.util.Map;
import java.util.UUID;
import java.util.prefs.Preferences;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import io.github.clockworkcastle.quartermaster.LocalApp;

/**
 * local-app.debug.tools: false (a deployed app): the debug tools aren't there at all, not just hidden: no trace
 * (Server-Timing), no API docs, no Components / Templates pages, no Template Overlay script.
 */
@SpringBootTest(classes = DebugToolsOffTest.App.class, webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class DebugToolsOffTest {

    static final String ID = "debugoff" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) throws Exception {
        String file = Files.createTempDirectory("debugoff").resolve("test.db").toString();
        r.add("local-app.name", () -> "Deployed App");
        r.add("local-app.publisher", () -> "local-app-tests");
        r.add("local-app.id", () -> ID);
        r.add("local-app.debug.tools", () -> "false");
        r.add("store.file", () -> file);
        // as LocalApp.run would: its springdoc defaults (the API docs follow local-app.debug.tools)
        LocalApp.springDefaults(Map.of()).forEach((key, value) -> {
            if (key.startsWith("springdoc.")) {
                r.add(key, () -> value);
            }
        });
    }

    @AfterAll
    static void forget() throws Exception {
        Preferences.userRoot().node("local-app-tests/" + ID).removeNode();
    }

    @SpringBootConfiguration
    @EnableAutoConfiguration
    static class App {
    }

    @LocalServerPort
    int port;

    final HttpClient http = HttpClient.newHttpClient();

    private HttpResponse<String> get(String path) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void theDebugPagesAndApiDocsArentThere() throws Exception {
        assertThat(get("/ui/components").statusCode()).isEqualTo(404);
        assertThat(get("/ui/templates").statusCode()).isEqualTo(404);
        assertThat(get("/v3/api-docs").statusCode()).isEqualTo(404);
        assertThat(get("/swagger-ui.html").statusCode()).isEqualTo(404);
    }

    @Test
    void noTraceGoesOutAndNoOverlayScriptIsLoaded() throws Exception {
        HttpResponse<String> settings = get("/api/settings");
        assertThat(settings.statusCode()).isEqualTo(200);
        assertThat(settings.headers().firstValue("Server-Timing")).isEmpty();
        HttpResponse<String> setup = get("/setup");
        assertThat(setup.statusCode()).isEqualTo(200);
        assertThat(setup.body()).contains("Deployed App").doesNotContain("inspect.js").doesNotContain("debuggingTab");
    }
}
