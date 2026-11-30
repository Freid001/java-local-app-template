package io.github.freid001.localappdemo;

import java.util.Map;

import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

import io.github.freid001.localapp.LocalApp;
import io.github.freid001.localapp.web.NavItem;

/**
 * The template on its own (mvn spring-boot:run): Setup, Settings and a Home page, nothing else. A new app copies
 * this: its own main class, NavItem beans for its pages, and its own pieces (see the README).
 */
@SpringBootApplication
public class DemoApplication {

    public static void main(String[] args) {
        LocalApp.run(DemoApplication.class, args, Map.of("local-app.name", "Local App", "server.port", 8600,
                "local-app.home", "/components"));   // (once set up, it opens at Components)
    }

    /** Components: every building block of the UI kit, live (the demo app only). */
    @Bean
    NavItem componentsLink() {
        return new NavItem("Components", "/components", 20);
    }
}
