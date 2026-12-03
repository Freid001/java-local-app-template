package io.github.clockworkcastle.quartermaster.web;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import io.github.clockworkcastle.quartermaster.service.SetupState;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Until the app is set up, its pages go to Setup. Setup and Settings themselves, the data endpoints (/api/...),
 * the API docs (/v3/api-docs, its .yaml, Swagger UI), error pages and files (scripts, styles) are left alone.
 */
@Configuration("localAppSetupGate")
public class SetupGate implements WebMvcConfigurer, HandlerInterceptor {

    private final SetupState setup;

    public SetupGate(SetupState setup) {
        this.setup = setup;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns("/**")
                .excludePathPatterns("/", "/setup", "/settings", "/api/**", "/error", "/core/**",
                        "/v3/api-docs", "/v3/api-docs/**", "/v3/api-docs.yaml", "/swagger-ui/**", "/swagger-ui.html");
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        if (!(handler instanceof HandlerMethod) || setup.ready()) {
            return true;   // (a file, not a page)
        }
        response.sendRedirect("/setup");
        return false;
    }
}
