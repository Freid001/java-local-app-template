package io.github.freid001.localapp.debug;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Once Spring has picked the controller for a request to /api/..., the API Map names the endpoint by its route as
 * Spring has it (/api/football/teams/{tournament}), so the external calls it makes are linked to that one node, not to
 * one node per tournament or game.
 */
@Configuration("localAppApiCallsInterceptor")
public class ApiCallsInterceptor implements WebMvcConfigurer, HandlerInterceptor {

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns("/**").excludePathPatterns("/api/debug/**", "/ui/**", "/core/**");
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        Object pattern = request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
        if (pattern != null && ApiCallsFilter.noted(request)) {
            ApiCalls.rename("api:" + request.getMethod() + " " + pattern);
        } else if (pattern != null && ApiCallsFilter.isPage(request)) {
            ApiCalls.rename("page:" + pattern);   // a page being drawn, as Spring routes it
        }
        return true;
    }
}
