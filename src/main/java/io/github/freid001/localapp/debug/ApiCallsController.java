package io.github.freid001.localapp.debug;

import java.util.List;
import java.util.Map;
import java.util.TreeSet;

import org.springframework.context.ApplicationContext;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/**
 * GET /api/debug/calls: the API Map's graph (no API calls), every page the app has among its nodes (from its
 * controllers: a GET that returns a page, not JSON), opened or not. POST /api/debug/calls/clear: start it again.
 */
@RestController("localAppApiCallsController")
public class ApiCallsController {

    private final ApplicationContext context;
    private final ApiCallsSaver saver;

    public ApiCallsController(ApplicationContext context, ApiCallsSaver saver) {
        this.context = context;
        this.saver = saver;
    }

    @GetMapping("/api/debug/calls")
    public Map<String, Object> calls() {
        return ApiCalls.graph(pages());
    }

    @PostMapping("/api/debug/calls/clear")
    public Map<String, Object> clear() {
        saver.clear();   // the saved map too
        return ApiCalls.graph(pages());
    }

    /** The app's pages: GET routes whose controller method gives a page (a view), not JSON, as Spring routes them. */
    List<String> pages() {
        if (!context.containsBean("requestMappingHandlerMapping")) {
            return List.of();
        }
        RequestMappingHandlerMapping mapping = context.getBean("requestMappingHandlerMapping", RequestMappingHandlerMapping.class);
        TreeSet<String> out = new TreeSet<>();
        for (Map.Entry<RequestMappingInfo, HandlerMethod> e : mapping.getHandlerMethods().entrySet()) {
            RequestMappingInfo info = e.getKey();
            HandlerMethod hm = e.getValue();
            var methods = info.getMethodsCondition().getMethods();
            boolean get = methods.isEmpty() || methods.contains(RequestMethod.GET);
            boolean json = AnnotatedElementUtils.hasAnnotation(hm.getBeanType(), ResponseBody.class)
                    || hm.hasMethodAnnotation(ResponseBody.class);
            if (!get || json) {
                continue;
            }
            for (String p : info.getPatternValues()) {
                if (!p.startsWith("/api/") && !p.startsWith("/error") && !p.startsWith("/ui/")) {   // (not the template's own)
                    out.add(p);   // as Spring routes it: /football/teams/{tournament}
                }
            }
        }
        return List.copyOf(out);
    }
}
