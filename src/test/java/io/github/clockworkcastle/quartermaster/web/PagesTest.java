package io.github.clockworkcastle.quartermaster.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;
import java.util.prefs.Preferences;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.stereotype.Controller;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseBody;

import io.github.clockworkcastle.quartermaster.model.ApiKey;
import io.github.clockworkcastle.quartermaster.model.AppSetting;
import io.github.clockworkcastle.quartermaster.model.NavItem;
import io.github.clockworkcastle.quartermaster.model.UiSlot;
import io.github.clockworkcastle.quartermaster.support.TestApp;

/**
 * The whole template in a running app with pieces of its own (an API key, a nav link, a General row, a Setup step,
 * a Settings card...): its pages render with them, and its own pages wait for Setup.
 */
@SpringBootTest(classes = PagesTest.TestApp.class, webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class PagesTest {

    static final String ID = "pages" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);
    static Path dir;

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) throws Exception {
        dir = Files.createTempDirectory("pages");
        r.add("local-app.name", () -> "Notes App");
        r.add("local-app.publisher", () -> "local-app-tests");
        r.add("local-app.id", () -> ID);
        r.add("local-app.home", () -> "/notes");
        r.add("local-app.about", () -> "https://example.com/notes");
        r.add("local-app.text.clear[0]", () -> "Clears your notes");
        r.add("spring.thymeleaf.cache", () -> "false");
    }

    @AfterAll
    static void forget() throws Exception {
        Preferences.userRoot().node("local-app-tests/" + ID).removeNode();
    }

    @SpringBootConfiguration
    @EnableAutoConfiguration
    static class TestApp {
        @Bean
        NavItem notes() {
            return new NavItem("Notes", "/notes", 10);
        }

        @Bean
        ApiKey notesApi() {
            return new ApiKey() {
                public String name() { return "notes-api"; }
                public String label() { return "Notes API"; }
                public String getKeyUrl() { return "https://example.com/key"; }
                public Check check() { return Check.works(null); }
            };
        }

        /** A declared setting: the template draws its General row, saves and serves it. */
        @Bean AppSetting autosave() { return AppSetting.onOff("autosave", "Autosave", true, "Saves notes as you type."); }

        @Bean UiSlot row() { return new UiSlot("generalRows", "testapp", "generalRows", 10); }
        @Bean UiSlot step() { return new UiSlot("setupSteps", "testapp", "profileStep", 10, "Profile"); }
        @Bean UiSlot card() { return new UiSlot("settingsCards", "testapp", "card", 10); }
        @Bean UiSlot navEnd() { return new UiSlot("navEnd", "testapp", "navEnd", 10); }
        @Bean UiSlot clearBoxes() { return new UiSlot("clearBoxes", "testapp", "clearBoxes", 10); }
        @Bean UiSlot pageEnd() { return new UiSlot("pageEnd", "testapp", "pageEnd", 10); }

        @Controller
        static class NotesPage {
            @GetMapping("/notes")
            String notes() {
                return "testpage";
            }

            /** Bad input: ApiErrors answers it with a ProblemDetail. */
            @GetMapping("/api/notes/bad")
            @ResponseBody
            String bad() {
                throw new IllegalArgumentException("Invalid id: ../x");
            }
        }
    }

    @LocalServerPort
    int port;
    HttpClient http = HttpClient.newHttpClient();

    HttpResponse<String> get(String path) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).build(), HttpResponse.BodyHandlers.ofString());
    }

    HttpResponse<String> post(String path, String json) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(json)).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    @Test
    @Order(1)
    void untilSetUpEverythingGoesToSetupWithTheAppsSteps() throws Exception {
        assertThat(get("/").headers().firstValue("Location").orElse("")).endsWith("/setup");
        assertThat(get("/notes").headers().firstValue("Location").orElse("")).as("the app's page waits").endsWith("/setup");
        assertThat(get("/settings").headers().firstValue("Location").orElse("")).endsWith("/setup");
        String page = get("/setup").body();
        // each step's content, for setup.js to make a card (Cards.basic: its title, "Step n of N"; Footers.steps)
        assertThat(page).contains("<title>Notes App</title>").contains("data-step=\"1\"").contains("data-step=\"4\"")
                .contains("data-total=\"4\"").contains("data-title=\"API Keys\"")
                .contains("data-title=\"Profile\"").contains("id=\"appProfile\"")      // the app's step
                .contains("id=\"appSounds\"")                                                  // its General row
                .contains("https://example.com/notes")                                         // Read more
                .contains("id=\"appNavEnd\"").contains("/js/app-settings.js")                  // navEnd, pageEnd
                .contains("Setup</a>").doesNotContain(">Notes</a>");                           // no menu yet
        assertThat(get("/core/js/settings.js").statusCode()).isEqualTo(200);
        assertThat(get("/core/vendor/bootstrap/bootstrap.min.css").statusCode()).isEqualTo(200);
        // the API docs open before Setup too (an app's test saves them from a fresh start), the .yaml as well
        assertThat(get("/v3/api-docs").statusCode()).isEqualTo(200);
        assertThat(get("/v3/api-docs.yaml").statusCode()).isEqualTo(200);
    }

    @Test
    @Order(2)
    void onceSetUpTheAppsPagesAndSettingsOpen() throws Exception {
        Path db = dir.resolve("notes.db");
        assertThat(post("/api/settings/storage", "{\"path\":\"" + db.toString().replace("\\", "\\\\") + "\"}").body())
                .contains("\"ready\":false")   // the key still to come
                .contains("\"copied\":true").contains("\"chosen\":true").as("the storage status, flat beside it (JSON as the pages read it)");
        assertThat(post("/api/settings/keys/notes-api", "{\"key\":\"abcdefgh1234\"}").body()).contains("\"ready\":true")
                .contains("\"name\":\"notes-api\"").contains("\"set\":true").doesNotContain("\"status\"");
        assertThat(get("/").headers().firstValue("Location").orElse("")).endsWith("/notes");
        String notes = get("/notes").body();
        assertThat(notes).contains("id=\"notes\"").contains(">Notes</a>").contains(">Settings</a>");
        String settings = get("/settings").body();
        assertThat(settings).contains("id=\"appSounds\"").contains("App Card").contains("API Keys")
                .contains("Clears your notes").contains("id=\"appClearBoxes\"")
                .contains("Reset Default Settings").contains("Delete Local Storage")
                // Template Overlay: the template's setting, in an app's Settings, its overlay on all of the app's pages
                .contains("Template Overlay").contains("id=\"showTemplates\"")
                // General's two tabs: General (the rows) and Debugging (Template Overlay)
                .contains("General</span><span class=\"me-auto\"></span>")   // its tabs on the right, as every card's
                .contains("data-bs-target=\"#generalTab\">Preferences<").contains("data-bs-target=\"#debuggingTab\"")
                // a declared setting: its General row, with its note
                .contains("id=\"setting-autosave\"").contains(">Autosave<").contains("Saves notes as you type.");
        assertThat(get("/api/settings").body()).contains("\"appSettings\"").contains("\"key\":\"autosave\"");
        // the trace (Tracing, on with local-app.debug.tracing): a request's database work (repositories by name) and
        // external calls in its Server-Timing header (DevTools: Network → a request → Timing)
        assertThat(get("/api/settings").headers().firstValue("Server-Timing").orElse("")).contains("db-1;dur=")
                .as("a repository's calls by name (RepositorySupport), never SQL").contains("SettingsRepository.")
                .doesNotContain("SELECT");
        assertThat(settings).contains("id=\"tracingState\"").contains("local-app.debug.tracing").contains("Server Timing")
                .contains("app.log").doesNotContain("setting-request-tracing");
        assertThat(get("/actuator/health").statusCode()).as("actuator: only health").isEqualTo(200);
        assertThat(get("/actuator/env").statusCode()).isEqualTo(404);
        // errors are ProblemDetails (ApiErrors)
        var bad = get("/api/notes/bad");
        assertThat(bad.statusCode()).isEqualTo(400);
        assertThat(bad.headers().firstValue("Content-Type").orElse("")).startsWith("application/problem+json");
        assertThat(bad.body()).contains("\"detail\":\"Invalid id: ../x\"").contains("\"title\":\"Bad Request\"");
        // the API docs (springdoc, a debug tool): the /api/... URLs only, and Swagger UI; linked from Debugging
        String docs = get("/v3/api-docs").body();
        assertThat(docs).contains("Notes App API").contains("\"/api/settings\"").doesNotContain("\"/notes\"");
        assertThat(docs).as("grouped and described, with examples").contains("\"Settings\"").contains("Everything Settings shows")
                .contains("Save or remove an API key").contains("your-api-key");
        assertThat(get("/swagger-ui/index.html").statusCode()).isEqualTo(200);
        // answers in the API's format (docs/api.md): {"data": ...}, marked, with the shape inside documented
        var answer = get("/api/settings/storage");
        assertThat(answer.headers().firstValue("Api-Answer").orElse("")).isEqualTo("1");
        assertThat(answer.body()).startsWith("{\"data\":{").doesNotContain("\"meta\"").doesNotContain("\"status\":2");
        assertThat(docs).as("ApiAnswer<StorageStatus>: its data's shape is in the docs").contains("ApiAnswer").contains("StorageStatus");
        assertThat(bad.headers().firstValue("Api-Answer")).as("errors stay Problem Details").isEmpty();
        assertThat(settings).contains("id=\"apiDocs\"").contains("href=\"/swagger-ui.html\"");
        assertThat(post("/api/settings/app/autosave?value=off", "").body()).contains("\"value\":false");
        assertThat(get("/api/settings").body()).containsPattern("\"key\":\"autosave\"[^}]*\"value\":false");
        assertThat(notes).contains("/core/js/inspect.js");
        // the template's Templates and Components pages: in the app too, but not in its menu
        assertThat(get("/ui/templates").body()).contains("id=\"templates\"").contains("/core/js/gallery.js");
        assertThat(get("/ui/components").body()).contains("id=\"components\"");
        assertThat(notes).doesNotContain("href=\"/ui/templates\"").doesNotContain("href=\"/ui/components\"");
        // Mode: under Theme in Settings; every page starts light or dark before it draws
        assertThat(settings).contains("id=\"modes\"");
        assertThat(notes).contains("data-bs-theme").contains("window.applyMode(\"auto\")")
                .contains("setAttribute('data-theme', \"black\")");   // the theme's key: dark mode turns Black white
        assertThat(get("/setup").headers().firstValue("Location").orElse("")).endsWith("/settings");
        assertThat(get("/home").statusCode()).isEqualTo(200);
        assertThat(List.of(get("/api/app/status").statusCode())).containsExactly(200);
        // the app's own HomeController and SettingsController work beside the template's
        assertThat(get("/api/apptest/home").body()).isEqualTo("the app's own");
        assertThat(get("/api/apptest/settings").body()).isEqualTo("the app's own");
    }
}
