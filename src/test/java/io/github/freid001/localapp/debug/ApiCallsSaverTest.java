package io.github.freid001.localapp.debug;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import io.github.freid001.localapp.store.Store;

/** The API Map carries on after a restart (saved in api_map_links), and Clear empties the saved one too. */
class ApiCallsSaverTest {

    @TempDir
    Path dir;

    @Test
    @SuppressWarnings("unchecked")
    void theMapIsReadBackAfterARestartAndClearEmptiesIt() {
        Store store = new Store(dir.resolve("app.db"));
        try {
            ApiCallsSaver saver = new ApiCallsSaver(store);
            ApiCalls.request("page:/football", "api:GET /api/football/live", 200, 5);
            ApiCalls.job("Live refresh", () -> ApiCalls.record("GOAL API", "/fixtures/date/2026-12-01", 200, 100));
            saver.save();

            ApiCalls.clear();                                  // the app stops...
            new ApiCallsSaver(store);                          // ...and starts again
            List<Map<String, Object>> rels = (List<Map<String, Object>>) ApiCalls.graph().get("relationships");
            assertThat(rels).extracting(r -> r.get("from") + " → " + r.get("to") + " " + r.get("route") + " " + r.get("count"))
                    .containsExactlyInAnyOrder("page:/football → api:GET /api/football/live null 1",
                            "job:Live refresh → ext:GOAL API /fixtures/date/{date} 1");
            assertThat((List<Map<String, Object>>) ApiCalls.graph().get("nodes")).extracting(n -> n.get("id") + " " + n.get("type"))
                    .contains("job:Live refresh job", "ext:GOAL API external", "page:/football page");

            saver.clear();
            ApiCalls.request("page:/bets", "api:GET /api/bets", 200, 5);   // after Clear
            new ApiCallsSaver(store);
            assertThat((List<Map<String, Object>>) ApiCalls.graph().get("relationships")).isEmpty();
        } finally {
            ApiCalls.clear();
            store.close();
        }
    }
}
