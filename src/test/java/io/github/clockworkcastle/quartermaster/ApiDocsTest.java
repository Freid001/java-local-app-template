package io.github.clockworkcastle.quartermaster;

import static org.assertj.core.api.Assertions.assertThat;

import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.core.type.filter.AnnotationTypeFilter;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;

import io.github.clockworkcastle.quartermaster.api.ApiAnswer;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * The API docs (Swagger UI): every /api/... URL has a summary, is in a named group (not "xyz-controller"), and answers
 * an ApiAnswer (docs/api.md, D21): never JSON put together by hand.
 */
class ApiDocsTest {

    @Test
    void everyApiUrlIsDescribedAndGrouped() throws Exception {
        ClassPathScanningCandidateComponentProvider scan = new ClassPathScanningCandidateComponentProvider(false);
        scan.addIncludeFilter(new AnnotationTypeFilter(Controller.class));   // (@RestController too)
        List<String> undocumented = new ArrayList<>();
        List<String> notAnswers = new ArrayList<>();
        int apis = 0;
        for (var bean : scan.findCandidateComponents("io.github.clockworkcastle.quartermaster")) {
            Class<?> c = Class.forName(bean.getBeanClassName());
            if (String.valueOf(c.getProtectionDomain().getCodeSource().getLocation()).contains("test-classes")) {
                continue;   // (the tests' own stand-in controllers)
            }
            RequestMapping base = AnnotatedElementUtils.findMergedAnnotation(c, RequestMapping.class);
            String prefix = base == null || base.path().length == 0 ? "" : base.path()[0];
            for (Method m : c.getDeclaredMethods()) {
                RequestMapping rm = AnnotatedElementUtils.findMergedAnnotation(m, RequestMapping.class);
                if (rm == null) {
                    continue;
                }
                String path = prefix + (rm.path().length == 0 ? "" : rm.path()[0]);
                if (!path.startsWith("/api/")) {
                    continue;   // a page, not the API
                }
                apis++;
                Operation op = m.getAnnotation(Operation.class);
                boolean grouped = c.isAnnotationPresent(Tag.class) || op != null && op.tags().length > 0;
                if (op == null || op.summary().isBlank() || !grouped) {
                    undocumented.add(c.getSimpleName() + "." + m.getName() + " " + path);
                }
                if (!ApiAnswer.class.equals(m.getReturnType())) {
                    notAnswers.add(c.getSimpleName() + "." + m.getName() + " " + path + ": " + m.getGenericReturnType().getTypeName());
                }
            }
        }
        assertThat(apis).as("found the API").isGreaterThan(0);
        assertThat(undocumented).as("give each an @Operation summary, and its controller a @Tag").isEmpty();
        assertThat(notAnswers).as("answer ApiAnswer.of(record): no String, ResponseEntity<String> or Map").isEmpty();
    }
}
