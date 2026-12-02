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
    void theMapsOwnEndpointAndPagesArentNoted() {
        ApiCallsFilter filter = new ApiCallsFilter();
        assertThat(filter.shouldNotFilter(new MockHttpServletRequest("GET", "/api/debug/calls"))).isTrue();
        assertThat(filter.shouldNotFilter(new MockHttpServletRequest("GET", "/football"))).isTrue();
        assertThat(filter.shouldNotFilter(new MockHttpServletRequest("GET", "/api/football/live"))).isFalse();
    }
}
