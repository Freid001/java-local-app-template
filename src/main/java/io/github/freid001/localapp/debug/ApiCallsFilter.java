package io.github.freid001.localapp.debug;

import java.io.IOException;
import java.net.URI;

import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * The Request Overlay's tracing of requests (only while it's on): a page being drawn, or a request to one of the app's
 * /api/... URLs (with the page it came from: the Referer). While it's handled, the tables it reads or writes and the
 * external calls it makes are added to its trace. Files, the overlay's own requests (/api/debug/...) and the
 * template's own pages (/ui/...) aren't traced.
 */
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(name = "local-app.debug.tools", havingValue = "true", matchIfMissing = true)
@Component("localAppApiCallsFilter")
public class ApiCallsFilter extends OncePerRequestFilter {

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !ApiCalls.on() || !ApiCalls.tracesInternal() || (!isApi(request) && !isPage(request));
    }

    /** A request to one of the app's own URLs (not the overlay's, nor from the template's own pages). */
    static boolean isApi(HttpServletRequest request) {
        String uri = request.getRequestURI();
        return uri.startsWith("/api/") && !uri.startsWith("/api/debug/") && !String.valueOf(pageOf(request)).startsWith("/ui/");
    }

    /** A page being drawn (GET, not a file, an /api/... request or the template's own). */
    static boolean isPage(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String last = uri.substring(uri.lastIndexOf('/') + 1);
        return "GET".equals(request.getMethod()) && !uri.startsWith("/api/") && !uri.startsWith("/ui/") && !uri.startsWith("/core/")
                && !uri.startsWith("/error") && !last.contains(".");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        boolean api = isApi(request);
        ApiCalls.Trace t = api
                ? ApiCalls.start("request", request.getMethod() + " " + ApiCalls.route(request.getRequestURI()), pageOf(request))
                : ApiCalls.start("page", "GET " + ApiCalls.route(request.getRequestURI()), null);
        int status = 500;
        try {
            chain.doFilter(request, response);
            status = response.getStatus();
        } finally {
            ApiCalls.finish(t, status);
        }
    }

    /** The page a request came from: its Referer's path, ids as {id}; null without one. */
    static String pageOf(HttpServletRequest request) {
        String ref = request.getHeader("Referer");
        if (ref == null || ref.isBlank()) {
            return null;
        }
        try {
            String path = URI.create(ref).getPath();
            return path == null || path.isBlank() ? null : ApiCalls.route(path);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
