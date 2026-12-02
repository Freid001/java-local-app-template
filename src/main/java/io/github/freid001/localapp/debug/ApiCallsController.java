package io.github.freid001.localapp.debug;

import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

/** GET /api/debug/calls: the API Map's graph (no API calls). POST /api/debug/calls/clear: start it again. */
@RestController("localAppApiCallsController")
public class ApiCallsController {

    @GetMapping("/api/debug/calls")
    public Map<String, Object> calls() {
        return ApiCalls.graph();
    }

    @PostMapping("/api/debug/calls/clear")
    public Map<String, Object> clear() {
        ApiCalls.clear();
        return ApiCalls.graph();
    }
}
