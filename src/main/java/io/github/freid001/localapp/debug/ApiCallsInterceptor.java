package io.github.freid001.localapp.debug;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Once Spring has picked the controller for a traced request, the Request Overlay names it by its route as Spring
 * has it ("GET /api/football/teams/{tournament}"), not by each address it's asked at.
 */
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(name = "local-app.debug.tools", havingValue = "true", matchIfMissing = true)
@Configuration("localAppApiCallsInterceptor")
public class ApiCallsInterceptor implements WebMvcConfigurer, HandlerInterceptor {

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns("/**").excludePathPatterns("/api/debug/**", "/ui/**", "/core/**");
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        Object pattern = request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
        if (pattern != null && ApiCalls.on()) {
            ApiCalls.rename(request.getMethod() + " " + pattern);
        }
        return true;
    }
}
