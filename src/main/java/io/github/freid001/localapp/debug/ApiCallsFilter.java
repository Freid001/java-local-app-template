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
 * Notes each request to /api/... for the API Map: the page it came from (the X-Page header App.getJson sends, else the
 * Referer) to our endpoint (its method and route); while it's handled, the external calls it makes are linked to it.
 * The map's own endpoint (/api/debug/...) isn't noted.
 */
@Component("localAppApiCallsFilter")
public class ApiCallsFilter extends OncePerRequestFilter {

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !noted(request) && !isPage(request);   // (not the map's own, nor the template's own pages: the API Map, Templates...)
    }

    /** A page being drawn (GET, not a file, an /api/... request or the template's own): what it reads is that page's. */
    static boolean isPage(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String last = uri.substring(uri.lastIndexOf('/') + 1);
        return "GET".equals(request.getMethod()) && !uri.startsWith("/api/") && !uri.startsWith("/ui/") && !uri.startsWith("/core/")
                && !uri.startsWith("/error") && !last.contains(".");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (!noted(request)) {   // a page being drawn: its database reads are the page's (named as Spring routes it, once known)
            ServletException[] se = {null};
            IOException[] io = {null};
            ApiCalls.during("page:" + ApiCalls.route(request.getRequestURI()), () -> {
                try {
                    chain.doFilter(request, response);
                } catch (ServletException e) {
                    se[0] = e;
                } catch (IOException e) {
                    io[0] = e;
                }
            });
            if (se[0] != null) {
                throw se[0];
            }
            if (io[0] != null) {
                throw io[0];
            }
            return;
        }
        String endpoint = "api:" + request.getMethod() + " " + ApiCalls.route(request.getRequestURI());
        long t0 = System.nanoTime();
        ServletException[] se = {null};
        IOException[] io = {null};
        ApiCalls.during(endpoint, () -> {
            try {
                chain.doFilter(request, response);
            } catch (ServletException e) {
                se[0] = e;
            } catch (IOException e) {
                io[0] = e;
            }
        });
        Object pattern = request.getAttribute(org.springframework.web.servlet.HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
        if (pattern != null) {   // as Spring routes it: /api/football/teams/{tournament}, not each tournament
            endpoint = "api:" + request.getMethod() + " " + pattern;
        }
        ApiCalls.request(pageOf(request), endpoint, se[0] != null || io[0] != null ? 500 : response.getStatus(),
                (System.nanoTime() - t0) / 1_000_000);
        if (se[0] != null) {
            throw se[0];
        }
        if (io[0] != null) {
            throw io[0];
        }
    }

    /** Whether this request is noted (not the map's own, nor from the template's own pages). */
    static boolean noted(HttpServletRequest request) {
        String uri = request.getRequestURI();
        return uri.startsWith("/api/") && !uri.startsWith("/api/debug/") && !pageOf(request).startsWith("page:/ui/");
    }

    /** "page:/football/match/{id}", from X-Page or the Referer's path; "page:(not a page)" without either. */
    static String pageOf(HttpServletRequest request) {
        String page = request.getHeader("X-Page");
        if (page == null || page.isBlank()) {
            String ref = request.getHeader("Referer");
            try {
                page = ref == null ? null : URI.create(ref).getPath();
            } catch (IllegalArgumentException e) {
                page = null;
            }
        }
        return page == null || page.isBlank() ? "page:(not a page)" : "page:" + ApiCalls.route(page);
    }
}
