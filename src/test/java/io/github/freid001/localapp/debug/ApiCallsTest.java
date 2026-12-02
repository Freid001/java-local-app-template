package io.github.freid001.localapp.debug;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.server.observation.ServerRequestObservationContext;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import io.micrometer.observation.Observation;
import io.micrometer.observation.ObservationRegistry;

/** The trace on Micrometer Observation: requests and jobs, with their tables and external calls; names and times only. */
class ApiCallsTest {

    /** A registry as Spring's, with the trace's handler on it (config as given). */
    private static Tracing tracing(boolean internal, boolean external, String database) {
        ObservationRegistry registry = ObservationRegistry.create();
        Tracing t = new Tracing(null, internal, external, database);
        registry.observationConfig().observationHandler(t);
        t.use(registry);
        return t;
    }

    @AfterEach
    void off() {
        ApiCalls.use(ObservationRegistry.NOOP, null);
    }

    /** A request as Spring observes it (http.server.requests), routed to pattern, doing work while handled. */
    private static ServerTiming request(Tracing t, String method, String uri, String referer, String pattern, Runnable work) {
        MockHttpServletRequest req = new MockHttpServletRequest(method, uri);
        if (referer != null) {
            req.addHeader("Referer", referer);
        }
        ServerRequestObservationContext ctx = new ServerRequestObservationContext(req, new MockHttpServletResponse());
        Observation o = Observation.createNotStarted("http.server.requests", () -> ctx, ApiCalls.registry).start();
        try (Observation.Scope s = o.openScope()) {
            work.run();
            ctx.setPathPattern(pattern);
        } finally {
            o.stop();
        }
        return null;
    }

    @Test
    void routesKeepTheirShapeWithIdsAndDatesTakenOut() {
        assertThat(ApiCalls.route("/fixtures/cmtlehlw7mi99lh06so58i097/statistics")).isEqualTo("/fixtures/{id}/statistics");
        assertThat(ApiCalls.route("/football/match/119")).isEqualTo("/football/match/{id}");
        assertThat(ApiCalls.route("/fixtures/date/2026-12-01?leagueId=abc")).isEqualTo("/fixtures/date/{date}");
        assertThat(ApiCalls.route("/api/football/games/soccer_england_league1")).isEqualTo("/api/football/games/soccer_england_league1");
    }

    @Test
    void aRequestsTraceHasItsTablesAndExternalCallsAndGoesOutAsServerTiming() {
        Tracing t = tracing(true, true, "tables");
        String[] header = {null};
        request(t, "POST", "/api/football/live/game/119/lineups", "http://localhost/football/match/119", "/api/football/live/game/{game}/lineups", () -> {
            ApiCalls.db("SELECT g.id FROM games g JOIN teams t ON t.id = g.home_team_id WHERE g.id = ?", false, 1_500_000);
            ApiCalls.db("INSERT INTO game_lineups (game_id, body) VALUES (?, ?) ON CONFLICT(game_id) DO UPDATE SET body = excluded.body", true, 500_000);
            ApiCalls.record("GOAL API", "/fixtures/cmtlehlw7mi99lh06so58i097/lineups", 200, 290);
            header[0] = t.current().serverTiming();   // (what ServerTiming puts in the header)
        });
        assertThat(header[0]).isEqualTo("db-1;dur=1.5;desc=\"games (read)\", db-2;dur=0.0;desc=\"teams (read)\", "
                + "db-3;dur=0.5;desc=\"game_lineups (write)\", ext-1;dur=290;desc=\"GOAL API /fixtures/{id}/lineups\"");
        assertThat(t.last.line()).startsWith("POST /api/football/live/game/{game}/lineups from /football/match/{id} · ")
                .contains("tables: games (read, 1.5 ms), teams (read, 0.0 ms), game_lineups (write, 0.5 ms)")
                .contains("external: GOAL API /fixtures/{id}/lineups (290 ms)")
                .doesNotContain("SELECT").doesNotContain("119");   // never the SQL, nor ids
    }

    @Test
    void aRepositoryCallIsInTheTraceByItsNameNeverItsSql() {
        Tracing t = tracing(true, true, "tables");
        String[] header = {null};
        request(t, "GET", "/api/settings", null, "/api/settings", () -> {
            ApiCalls.repository("SettingsRepository.value", 200_000);
            ApiCalls.repository("SettingsRepository.value", 300_000);
            ApiCalls.repository("GameRepository.upcoming", 400_000);
            header[0] = t.current().serverTiming();
        });
        assertThat(header[0]).isEqualTo("db-1;dur=0.5;desc=\"SettingsRepository.value ×2\", db-2;dur=0.4;desc=\"GameRepository.upcoming\"");
        assertThat(t.last.line()).contains("tables: SettingsRepository.value ×2 (0.5 ms), GameRepository.upcoming (0.4 ms)");
        // trace-database: time: just "database"
        Tracing time = tracing(true, true, "time");
        request(time, "GET", "/api/settings", null, "/api/settings", () -> ApiCalls.repository("GameRepository.upcoming", 400_000));
        assertThat(time.last.line()).contains("database (read, 0.4 ms)").doesNotContain("GameRepository");
    }

    @Test
    void aNamedJobIsATraceOfItsOwnAndNamesTheScheduledOneItRunsIn() {
        Tracing t = tracing(true, true, "tables");
        ApiCalls.job("Live refresh", () -> ApiCalls.record("GOAL API", "/fixtures/date/2026-12-01", 200, 100));
        assertThat(t.last.line()).startsWith("[Live refresh] · ").endsWith("external: GOAL API /fixtures/date/{date} (100 ms)");
    }

    @Test
    void configLeavesOutTheAppsOwnRequestsTheExternalCallsOrTheDatabase() {
        Tracing t = tracing(false, false, "time");
        t.last = null;
        request(t, "GET", "/api/football/live", "http://localhost/football", "/api/football/live", () -> { });
        assertThat(t.last).as("trace-internal-api: false").isNull();
        ApiCalls.job("Live refresh", () -> {
            ApiCalls.record("GOAL API", "/fixtures/date/2026-12-01", 200, 100);
            ApiCalls.db("SELECT * FROM games JOIN teams ON teams.id = games.home_team_id", false, 7_000_000);
        });
        assertThat(t.last.line()).as("trace-external-api: false; trace-database: time")
                .contains("tables: database (read, 7.0 ms)").contains("external: none").doesNotContain("games");
        Tracing off = tracing(true, true, "off");
        ApiCalls.job("Live refresh", () -> ApiCalls.db("SELECT * FROM games", false, 1_000_000));
        assertThat(off.last.line()).contains("tables: none");
    }

    @Test
    void filesTheTemplatesOwnPagesAndActuatorArentTraced() {
        assertThat(Tracing.traced(new MockHttpServletRequest("GET", "/core/js/app.js"))).isFalse();
        assertThat(Tracing.traced(new MockHttpServletRequest("GET", "/ui/templates"))).isFalse();
        assertThat(Tracing.traced(new MockHttpServletRequest("GET", "/actuator/health"))).isFalse();
        assertThat(Tracing.traced(new MockHttpServletRequest("GET", "/v3/api-docs"))).as("the API docs").isFalse();
        assertThat(Tracing.traced(new MockHttpServletRequest("GET", "/swagger-ui/index.html"))).isFalse();
        assertThat(Tracing.traced(new MockHttpServletRequest("GET", "/football"))).isTrue();
    }
}
