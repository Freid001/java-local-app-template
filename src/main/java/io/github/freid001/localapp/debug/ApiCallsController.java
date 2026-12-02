package io.github.freid001.localapp.debug;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * The Request Overlay's endpoints (Settings › Debugging):
 * GET /api/debug/requests?after=N    {on, requests: the traces after seq N, newest first}
 * POST /api/debug/requests/on?on=    turn tracing on or off (off forgets them)
 * POST /api/debug/requests/clear     forget the traces kept
 */
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(name = "local-app.debug.tools", havingValue = "true", matchIfMissing = true)
@RestController("localAppApiCallsController")
public class ApiCallsController {

    /**
     * Config (application.yaml), all true unless set:
     * <ul>
     *   <li>local-app.debug.tools: false (e.g. a deployed app) leaves the Request Overlay out altogether: no tracing,
     *       no /api/debug/... (they're not there), no Settings row;</li>
     *   <li>local-app.debug.trace-database: false leaves the database's work out (no tables, no times);</li>
     *   <li>local-app.debug.trace-tables: false keeps the database's table names out (its time still counted, as
     *       "database");</li>
     *   <li>local-app.debug.trace-internal-api: false leaves the app's own pages and URLs out (background jobs only);</li>
     *   <li>local-app.debug.trace-external-api: false leaves the external API calls out.</li>
     * </ul>
     */
    public ApiCallsController(@org.springframework.beans.factory.annotation.Value("${local-app.debug.trace-tables:true}") boolean tables,
                              @org.springframework.beans.factory.annotation.Value("${local-app.debug.trace-internal-api:true}") boolean internal,
                              @org.springframework.beans.factory.annotation.Value("${local-app.debug.trace-external-api:true}") boolean external,
                              @org.springframework.beans.factory.annotation.Value("${local-app.debug.trace-database:true}") boolean database) {
        ApiCalls.traceDatabase(database);
        ApiCalls.traceTables(tables);
        ApiCalls.traceInternal(internal);
        ApiCalls.traceExternal(external);
    }

    @GetMapping("/api/debug/requests")
    public Map<String, Object> requests(@RequestParam(defaultValue = "0") long after) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("on", ApiCalls.on());
        out.put("requests", ApiCalls.requests(after));
        return out;
    }

    @PostMapping("/api/debug/requests/on")
    public Map<String, Object> on(@RequestParam boolean on) {
        ApiCalls.setOn(on);
        return requests(0);
    }

    @PostMapping("/api/debug/requests/clear")
    public Map<String, Object> clear() {
        ApiCalls.clear();
        return requests(0);
    }
}
