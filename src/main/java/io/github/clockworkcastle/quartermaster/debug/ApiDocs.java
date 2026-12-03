package io.github.clockworkcastle.quartermaster.debug;

import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import io.github.clockworkcastle.quartermaster.AppInfo;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;

/**
 * The API docs (springdoc: OpenAPI read from the controllers): /v3/api-docs, and Swagger UI at /swagger-ui.html to
 * browse and try them. Only the app's /api/... URLs (not its pages). A debug tool: with local-app.debug.tools: false
 * springdoc is switched off altogether (LocalApp), so the URLs aren't there at all.
 */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "local-app.debug.tools", havingValue = "true", matchIfMissing = true)
public class ApiDocs {

    @Bean
    public OpenAPI localAppOpenApi(AppInfo app) {
        return new OpenAPI().info(new Info().title(app.name() + " API")
                .description("The URLs " + app.name() + "'s pages get their data from. Errors are ProblemDetails "
                        + "(application/problem+json)."));
    }

    /** Just the /api/... URLs: the pages (HTML) aren't an API. */
    @Bean
    public OpenApiCustomizer localAppApiOnly() {
        return api -> {
            if (api.getPaths() != null) {
                api.getPaths().keySet().removeIf(p -> !p.startsWith("/api/"));
            }
        };
    }
}
