package io.github.clockworkcastle.quartermaster.debug;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.ModelAndView;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Each traced request's trace so far in the standard Server-Timing header: the database (per table) and each
 * external call, timed. The browser's DevTools show it: Network → the request → Timing → Server Timing. Added just
 * before the answer is written (a JSON answer: as it's written; a page: before it's drawn), once the work is done.
 */
@ControllerAdvice
@ConditionalOnProperty(name = "local-app.debug.tools", havingValue = "true", matchIfMissing = true)
public class ServerTiming implements ResponseBodyAdvice<Object>, WebMvcConfigurer, HandlerInterceptor {

    private final Tracing tracing;

    public ServerTiming(Tracing tracing) {
        this.tracing = tracing;
    }

    private String value() {
        Tracing.Trace t = tracing.current();
        String v = t == null ? "" : t.serverTiming();
        return v.isEmpty() ? null : v;
    }

    @Override
    public boolean supports(MethodParameter returnType, Class<? extends HttpMessageConverter<?>> converterType) {
        return true;
    }

    @Override
    public Object beforeBodyWrite(Object body, MethodParameter returnType, MediaType contentType,
                                  Class<? extends HttpMessageConverter<?>> converterType, ServerHttpRequest request, ServerHttpResponse response) {
        String v = value();
        if (v != null) {
            response.getHeaders().add("Server-Timing", v);
        }
        return body;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this);
    }

    @Override
    public void postHandle(HttpServletRequest request, HttpServletResponse response, Object handler, ModelAndView view) {
        String v = view == null ? null : value();   // a page: its trace before it's drawn
        if (v != null && !response.isCommitted()) {
            response.addHeader("Server-Timing", v);
        }
    }
}
