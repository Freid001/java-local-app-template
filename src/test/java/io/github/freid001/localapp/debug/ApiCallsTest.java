package io.github.freid001.localapp.debug;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

/** The API Map's recording: routes with ids as {id}, pages to endpoints, endpoints and jobs to external APIs. */
class ApiCallsTest {

    @BeforeEach
    void clear() {
        ApiCalls.clear();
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
    @SuppressWarnings("unchecked")
    void aPageAsksAnEndpointWhichCallsAnExternalApiAndAJobCallsOneToo() throws Exception {
        ApiCallsFilter filter = new ApiCallsFilter();
        MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/football/live/game/119/lineups");
        req.addHeader("Referer", "http://sportsbetting.localhost:8517/football/match/119");
        filter.doFilter(req, new MockHttpServletResponse(), new MockFilterChain(new jakarta.servlet.http.HttpServlet() {
            @Override
            protected void service(jakarta.servlet.http.HttpServletRequest r, jakarta.servlet.http.HttpServletResponse s) {
                ApiCalls.record("GOAL API", "/fixtures/cmtlehlw7mi99lh06so58i097/lineups", 200, 300);   // during the request
            }
        }));
        ApiCalls.job("Live refresh", () -> {
            ApiCalls.record("GOAL API", "/fixtures/cmtlehlw7mi99lh06so58i097/statistics", 200, 200);
            ApiCalls.record("GOAL API", "/fixtures/cmtlehlxsmiahlh06mw3qhe4z/statistics", 500, 100);
        });

        Map<String, Object> g = ApiCalls.graph();
        List<Map<String, Object>> nodes = (List<Map<String, Object>>) g.get("nodes");
        assertThat(nodes).extracting(n -> n.get("id")).containsExactlyInAnyOrder("page:/football/match/{id}",
                "api:POST /api/football/live/game/{id}/lineups", "ext:GOAL API", "job:Live refresh");
        List<Map<String, Object>> rels = (List<Map<String, Object>>) g.get("relationships");
        assertThat(rels).anySatisfy(r -> assertThat(r).containsEntry("from", "page:/football/match/{id}")
                .containsEntry("to", "api:POST /api/football/live/game/{id}/lineups").containsEntry("type", "REQUESTS").containsEntry("count", 1L));
        assertThat(rels).anySatisfy(r -> assertThat(r).containsEntry("from", "api:POST /api/football/live/game/{id}/lineups")
                .containsEntry("to", "ext:GOAL API").containsEntry("route", "/fixtures/{id}/lineups"));
        assertThat(rels).anySatisfy(r -> assertThat(r).containsEntry("from", "job:Live refresh")
                .containsEntry("route", "/fixtures/{id}/statistics").containsEntry("count", 2L).containsEntry("errors", 1L));
    }

    @Test
    void theMapsOwnEndpointFilesAndTheTemplatesOwnPagesArentNoted() {
        ApiCallsFilter filter = new ApiCallsFilter();
        assertThat(filter.shouldNotFilter(new MockHttpServletRequest("GET", "/api/debug/calls"))).isTrue();
        assertThat(filter.shouldNotFilter(new MockHttpServletRequest("GET", "/core/js/app.js"))).as("a file").isTrue();
        assertThat(filter.shouldNotFilter(new MockHttpServletRequest("GET", "/ui/api-map"))).as("the map's own page").isTrue();
        assertThat(filter.shouldNotFilter(new MockHttpServletRequest("GET", "/api/football/live"))).isFalse();
    }

    @org.springframework.scheduling.annotation.Scheduled(fixedDelay = 1000)
    void nightlyCheck() {
        ApiCalls.record("Weather API", "/forecast/london", 200, 50);
    }

    @Test
    @SuppressWarnings("unchecked")
    void aScheduledMethodsCallsAreNamedAfterItWithNoCodeOfItsOwnAndOtherThreadsByName() throws Exception {
        nightlyCheck();   // as the scheduler would run it: no request, no named job
        Thread t = new Thread(() -> ApiCalls.record("Weather API", "/forecast/paris", 200, 50), "backup");
        t.start();
        t.join();
        List<Map<String, Object>> nodes = (List<Map<String, Object>>) ApiCalls.graph().get("nodes");
        assertThat(nodes).extracting(n -> n.get("id")).contains("job:ApiCallsTest.nightlyCheck", "job:Thread backup", "ext:Weather API");
    }

    @Test
    @SuppressWarnings("unchecked")
    void everyPageIsANodeOpenedOrNot() {
        ApiCalls.request("page:/football", "api:GET /api/football/live", 200, 5);
        List<Map<String, Object>> nodes = (List<Map<String, Object>>) ApiCalls.graph(List.of("/football", "/football/match/{id}", "/settings")).get("nodes");
        assertThat(nodes).filteredOn(n -> "page".equals(n.get("type"))).extracting(n -> n.get("id") + " " + n.get("used"))
                .containsExactlyInAnyOrder("page:/football true", "page:/football/match/{id} false", "page:/settings false");
    }

    @Test
    @SuppressWarnings("unchecked")
    void pagesOpenedAtDifferentAddressesAreOneNodeAsSpringRoutesThem() {
        ApiCalls.request("page:/football/teams/epl", "api:GET /api/football/teams/{tournament}", 200, 5);
        ApiCalls.request("page:/football/teams/english_league_1", "api:GET /api/football/teams/{tournament}", 200, 5);
        Map<String, Object> g = ApiCalls.graph(List.of("/football", "/football/teams/{tournament}"));
        assertThat((List<Map<String, Object>>) g.get("nodes")).extracting(n -> n.get("id"))
                .contains("page:/football/teams/{tournament}").doesNotContain("page:/football/teams/epl");
        assertThat((List<Map<String, Object>>) g.get("relationships")).singleElement()
                .satisfies(r -> assertThat(r).containsEntry("from", "page:/football/teams/{tournament}").containsEntry("count", 2L));
    }

    @Test
    void anEndpointIsNamedByItsSpringRouteOnceKnown() throws Exception {
        ApiCallsFilter filter = new ApiCallsFilter();
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/football/teams/english_league_1");
        req.addHeader("Referer", "http://localhost/football");
        filter.doFilter(req, new MockHttpServletResponse(), new MockFilterChain(new jakarta.servlet.http.HttpServlet() {
            @Override
            protected void service(jakarta.servlet.http.HttpServletRequest r, jakarta.servlet.http.HttpServletResponse s) throws java.io.IOException {
                r.setAttribute(org.springframework.web.servlet.HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE, "/api/football/teams/{tournament}");
                new ApiCallsInterceptor().preHandle(r, s, null);   // as Spring does once it has the controller
                ApiCalls.record("GOAL API", "/teams/123", 200, 10);
            }
        }));
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> rels = (List<Map<String, Object>>) ApiCalls.graph().get("relationships");
        assertThat(rels).extracting(r -> r.get("from") + " → " + r.get("to"))
                .containsExactlyInAnyOrder("page:/football → api:GET /api/football/teams/{tournament}",
                        "api:GET /api/football/teams/{tournament} → ext:GOAL API");
    }

    @Test
    @SuppressWarnings("unchecked")
    void databaseStatementsLinkWhoeverAsksToTheTablesTheyReadOrWrite() {
        ApiCalls.job("Live refresh", () -> {
            ApiCalls.db("SELECT g.id FROM games g JOIN teams t ON t.id = g.home_team_id WHERE g.id = ?", false);
            ApiCalls.db("INSERT INTO refreshes (name, finished_at) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET finished_at = excluded.finished_at", true);
            ApiCalls.db("DELETE FROM live_points WHERE game_id IN (SELECT id FROM games)", true);
        });
        ApiCalls.quietly(() -> ApiCalls.db("SELECT * FROM api_map_links", false));   // (the map saving itself: not noted)
        List<Map<String, Object>> rels = (List<Map<String, Object>>) ApiCalls.graph().get("relationships");
        assertThat(rels).extracting(r -> r.get("from") + " " + r.get("type") + " " + r.get("to"))
                .containsExactlyInAnyOrder("job:Live refresh READS db:games", "job:Live refresh READS db:teams",
                        "job:Live refresh WRITES db:refreshes", "job:Live refresh WRITES db:live_points");
        assertThat((List<Map<String, Object>>) ApiCalls.graph().get("nodes")).extracting(n -> n.get("id") + " " + n.get("type"))
                .contains("db:games table", "db:refreshes table").doesNotContain("db:set table", "db:api_map_links table");
    }

    @Test
    @SuppressWarnings("unchecked")
    void aPageBeingDrawnReadsAsThatPageNotAsAServerThread() throws Exception {
        ApiCallsFilter filter = new ApiCallsFilter();
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/football");
        assertThat(filter.shouldNotFilter(req)).isFalse();
        assertThat(filter.shouldNotFilter(new MockHttpServletRequest("GET", "/core/js/app.js"))).as("a file").isTrue();
        filter.doFilter(req, new MockHttpServletResponse(), new MockFilterChain(new jakarta.servlet.http.HttpServlet() {
            @Override
            protected void service(jakarta.servlet.http.HttpServletRequest r, jakarta.servlet.http.HttpServletResponse s) {
                ApiCalls.db("SELECT * FROM settings", false);
            }
        }));
        List<Map<String, Object>> rels = (List<Map<String, Object>>) ApiCalls.graph().get("relationships");
        assertThat(rels).extracting(r -> r.get("from") + " " + r.get("type") + " " + r.get("to")).containsExactly("page:/football READS db:settings");
    }

    @Test
    void aDatabaseStatementWithNobodyAskingIsntNoted() throws Exception {
        Thread t = new Thread(() -> ApiCalls.db("SELECT * FROM settings", false), "http-nio-8517-exec-3");
        t.start();
        t.join();
        assertThat(ApiCalls.graph().get("nodes")).asList().isEmpty();
    }
}
