package io.github.clockworkcastle.quartermaster.api;

import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

/**
 * Marks every {@link ApiAnswer} with the {@code Api-Answer: 1} header, so the kit's {@code App.getJson} knows to hand the
 * page its {@code data} (an answer not in the format yet is handed over as it is). It doesn't change the body.
 */
@ControllerAdvice
public class ApiAnswerHeader implements ResponseBodyAdvice<Object> {

    public static final String HEADER = "Api-Answer";

    @Override
    public boolean supports(MethodParameter returnType, Class<? extends HttpMessageConverter<?>> converterType) {
        return true;
    }

    @Override
    public Object beforeBodyWrite(Object body, MethodParameter returnType, MediaType contentType,
                                  Class<? extends HttpMessageConverter<?>> converterType, ServerHttpRequest request,
                                  ServerHttpResponse response) {
        if (body instanceof ApiAnswer<?>) {
            response.getHeaders().set(HEADER, "1");
        }
        return body;
    }
}
