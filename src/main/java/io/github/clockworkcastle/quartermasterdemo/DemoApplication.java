package io.github.clockworkcastle.quartermasterdemo;

import java.util.Map;

import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

import io.github.clockworkcastle.quartermaster.LocalApp;
import io.github.clockworkcastle.quartermaster.model.AppSetting;
import io.github.clockworkcastle.quartermaster.controller.GalleryController;
import io.github.clockworkcastle.quartermaster.model.NavItem;

/**
 * The template on its own (mvn spring-boot:run): Setup, Settings, Components and Templates (every building block). A new app copies
 * this: its own main class, NavItem beans for its pages, and its own pieces (see the README).
 */
@SpringBootApplication
public class DemoApplication {

    /** Its name, publisher (the GitHub user, as in the package: the registry's io.github.freid001\localapp), port,
     * and where it opens once set up: the Components page. */
    public static final Map<String, Object> SETTINGS = Map.of("local-app.name", "Local App",
            "local-app.publisher", "io.github.freid001", "server.port", 8600, "local-app.home", GalleryController.COMPONENTS,
            "local-app.old-registry-node", "local-apps/localapp");   // (where it was kept before: moved across once)

    public static void main(String[] args) {
        LocalApp.run(DemoApplication.class, args, SETTINGS);
    }

    /**
     * Components: the small pieces, live, with their code. The pages are the template's (in every app, hidden: reached
     * from Settings → Template Overlay); the demo app has them in its menu.
     */
    @Bean
    NavItem componentsLink() {
        return new NavItem("Components", GalleryController.COMPONENTS, 20);
    }

    /** Templates: what's built from them (notifications, pop-ups, cards, card footers), with their code. */
    @Bean
    NavItem templatesLink() {
        return new NavItem("Templates", GalleryController.TEMPLATES, 30);
    }

    /** A declared setting (the template saves it, draws it in Settings → General, and resets it): On | Off. */
    @Bean
    AppSetting soundsSetting() {
        return AppSetting.onOff("sounds", "Sounds", true, "Plays a sound when something happens.");
    }

    /** A declared one-of-a-few setting. */
    @Bean
    AppSetting refreshSetting() {
        return AppSetting.choice("refresh", "Refresh", "5", "How often it updates.", "1", "1'", "5", "5'", "10", "10'", "0", "Off");
    }
}
