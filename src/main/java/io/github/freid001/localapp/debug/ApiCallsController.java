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
@RestController("localAppApiCallsController")
public class ApiCallsController {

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
