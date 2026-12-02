package io.github.freid001.localapp.debug;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

/** The Request Overlay's tracing: off by default, then each request or job with its tables and external calls. */
class ApiCallsTest {

    @BeforeEach
    void on() {
        ApiCalls.setOn(true);
    }

    @AfterEach
    void off() {
        ApiCalls.setOn(false);
    }

    /** A request through the filter (Referer: the page it came from); work: what it does while handled. */
    private static void request(String method, String uri, String referer, String pattern, Runnable work) throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest(method, uri);
        if (referer != null) {
            req.addHeader("Referer", referer);
        }
        new ApiCallsFilter().doFilter(req, new MockHttpServletResponse(), new MockFilterChain(new jakarta.servlet.http.HttpServlet() {
            @Override
            protected void service(jakarta.servlet.http.HttpServletRequest r, jakarta.servlet.http.HttpServletResponse s) {
                if (pattern != null) {   // as Spring does once it has the controller
                    r.setAttribute(org.springframework.web.servlet.HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE, pattern);
                    new ApiCallsInterceptor().preHandle(r, s, null);
                }
                work.run();
            }
        }));
    }

    @Test
    void routesKeepTheirShapeWithIdsAndDatesTakenOut() {
        assertThat(ApiCalls.route("/fixtures/cmtlehlw7mi99lh06so58i097/statistics")).isEqualTo("/fixtures/{id}/statistics");
        assertThat(ApiCalls.route("/football/match/119")).isEqualTo("/football/match/{id}");
        assertThat(ApiCalls.route("/fixtures/date/2026-12-01?leagueId=abc")).isEqualTo("/fixtures/date/{date}");
        assertThat(ApiCalls.route("/api/football/games/soccer_england_league1")).as("a name, not an id")
                .isEqualTo("/api/football/games/soccer_england_league1");
        assertThat(ApiCalls.route("/sports/soccer_epl/events/e912304de2b46c3f5e4b9b0c26a4b3d8/odds"))
                .isEqualTo("/sports/soccer_epl/events/{id}/odds");
    }

    @Test
    void aRequestIsTracedWithItsPageItsTablesAndItsExternalCalls() throws Exception {
        request("POST", "/api/football/live/game/119/lineups", "http://sportsbetting.localhost:8517/football/match/119",
                "/api/football/live/game/{game}/lineups", () -> {
                    ApiCalls.db("SELECT g.id FROM games g JOIN teams t ON t.id = g.home_team_id WHERE g.id = ?", false, 1_500_000);
                    ApiCalls.db("INSERT INTO game_lineups (game_id, body) VALUES (?, ?) ON CONFLICT(game_id) DO UPDATE SET body = excluded.body", true);
                    ApiCalls.record("GOAL API", "/fixtures/cmtlehlw7mi99lh06so58i097/lineups", 200, 300);
                });
        Map<String, Object> t = ApiCalls.requests(0).get(0);
        assertThat(t).containsEntry("kind", "request").containsEntry("name", "POST /api/football/live/game/{game}/lineups")
                .containsEntry("page", "/football/match/{id}").containsEntry("status", 200);
        assertThat(t.get("tables").toString()).contains("table=games, reads=1, writes=0, ms=1.5").contains("table=teams, reads=1, writes=0, ms=0.0")
                .contains("table=game_lineups, reads=0, writes=1, ms=0.0").doesNotContain("table=set");
        assertThat(t).containsEntry("dbMs", 1.5);
        assertThat(t.get("calls").toString()).contains("service=GOAL API").contains("route=/fixtures/{id}/lineups").contains("ms=300");
    }

    @Test
    void aJobIsATraceOfItsOwnAndACallOutsideAnyIsNamedAfterItsScheduledMethod() {
        ApiCalls.job("Live refresh", () -> ApiCalls.record("GOAL API", "/fixtures/date/2026-12-01", 200, 100));
        nightlyCheck();
        List<Map<String, Object>> traces = ApiCalls.requests(0);
        assertThat(traces).extracting(x -> x.get("kind") + " " + x.get("name"))
                .containsExactly("job ApiCallsTest.nightlyCheck", "job Live refresh");   // newest first
    }

    @org.springframework.scheduling.annotation.Scheduled(fixedDelay = 1000)
    void nightlyCheck() {
        ApiCalls.record("Weather API", "/forecast/london", 200, 50);
    }

    @Test
    void aPageBeingDrawnIsTracedButFilesTheOverlaysOwnAndTheTemplatesPagesArent() throws Exception {
        request("GET", "/football", null, "/football", () -> ApiCalls.db("SELECT * FROM settings", false));
        assertThat(ApiCalls.requests(0)).singleElement().satisfies(t -> assertThat(t)
                .containsEntry("kind", "page").containsEntry("name", "GET /football"));
        ApiCallsFilter filter = new ApiCallsFilter();
        assertThat(filter.shouldNotFilter(new MockHttpServletRequest("GET", "/core/js/app.js"))).as("a file").isTrue();
        assertThat(filter.shouldNotFilter(new MockHttpServletRequest("GET", "/api/debug/requests"))).as("the overlay's own").isTrue();
        assertThat(filter.shouldNotFilter(new MockHttpServletRequest("GET", "/ui/templates"))).isTrue();
        assertThat(filter.shouldNotFilter(new MockHttpServletRequest("GET", "/api/football/live"))).isFalse();
    }

    @Test
    void offNothingIsNotedAtAll() throws Exception {
        ApiCalls.setOn(false);
        request("GET", "/api/football/live", "http://localhost/football", null, () -> ApiCalls.record("GOAL API", "/x", 200, 1));
        ApiCalls.job("Live refresh", () -> ApiCalls.db("SELECT * FROM games", false));
        assertThat(ApiCalls.requests(0)).isEmpty();
        assertThat(new ApiCallsFilter().shouldNotFilter(new MockHttpServletRequest("GET", "/api/football/live"))).isTrue();
    }

    @Test
    void onlyTheNewOnesAfterASeqAndTheLast100Kept() {
        for (int i = 0; i < 105; i++) {
            ApiCalls.job("Job " + i, () -> { });
        }
        List<Map<String, Object>> all = ApiCalls.requests(0);
        assertThat(all).hasSize(100);
        long newest = (Long) all.get(0).get("seq");
        assertThat(ApiCalls.requests(newest - 2)).extracting(x -> x.get("name")).containsExactly("Job 104", "Job 103");
    }

    @Test
    void configCanKeepTableNamesOutOfTheTraces() {
        ApiCalls.traceTables(false);
        try {
            ApiCalls.job("Live refresh", () -> ApiCalls.db("SELECT * FROM games JOIN teams ON teams.id = games.home_team_id", false, 2_000_000));
            assertThat(ApiCalls.requests(0).get(0).get("tables").toString()).contains("table=database, reads=1, writes=0, ms=2.0")
                    .doesNotContain("games").doesNotContain("teams");
        } finally {
            ApiCalls.traceTables(true);
        }
    }

    @Test
    void configCanLeaveOutTheAppsOwnPagesAndUrlsOrTheExternalCalls() throws Exception {
        ApiCalls.traceInternal(false);
        try {
            assertThat(new ApiCallsFilter().shouldNotFilter(new MockHttpServletRequest("GET", "/api/football/live"))).isTrue();
        } finally {
            ApiCalls.traceInternal(true);
        }
        ApiCalls.traceExternal(false);
        try {
            ApiCalls.job("Live refresh", () -> ApiCalls.record("GOAL API", "/fixtures/date/2026-12-01", 200, 100));
            assertThat(ApiCalls.requests(0).get(0).get("calls").toString()).isEqualTo("[]");
        } finally {
            ApiCalls.traceExternal(true);
        }
    }

    @Test
    void configCanLeaveTheDatabaseOutAltogether() {
        ApiCalls.traceDatabase(false);
        try {
            ApiCalls.job("Live refresh", () -> ApiCalls.db("SELECT * FROM games", false, 1_000_000));
            assertThat(ApiCalls.requests(0).get(0)).containsEntry("dbMs", 0.0);
            assertThat(ApiCalls.requests(0).get(0).get("tables").toString()).isEqualTo("[]");
        } finally {
            ApiCalls.traceDatabase(true);
        }
    }
}
