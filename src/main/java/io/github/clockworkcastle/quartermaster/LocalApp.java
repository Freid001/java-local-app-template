package io.github.clockworkcastle.quartermaster;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;

import io.github.clockworkcastle.quartermaster.desktop.DesktopMode;

/**
 * Starts a local app: an app's main method is just {@code LocalApp.run(MyApplication.class, args);}.
 * <p>
 * From its jar (double-clicked, or the .exe made from it) it runs as a desktop program: see DesktopMode (opens the
 * browser, an icon by the clock, a second start just opens the browser). With {@code mvn spring-boot:run} it's an
 * ordinary Spring Boot app.
 */
public final class LocalApp {

    private LocalApp() {
    }

    public static ConfigurableApplicationContext run(Class<?> appClass, String[] args) {
        return run(appClass, args, Map.of());
    }

    /** {@code defaults}: settings used when the app's application.yaml doesn't give them (e.g. local-app.name). */
    public static ConfigurableApplicationContext run(Class<?> appClass, String[] args, Map<String, Object> defaults) {
        AppInfo info = AppInfo.load(defaults);
        boolean desktop = DesktopMode.isDesktop(appClass);
        int port = info.port();
        if (desktop) {
            DesktopMode.logToFile(info);
            if (DesktopMode.alreadyRunning(info, port)) {
                DesktopMode.openBrowser(DesktopMode.browserUrl(info, port));   // a second start: the running one
                return null;
            }
        }
        SpringApplication app = new SpringApplication(appClass);
        app.setHeadless(!desktop);   // the icon by the clock needs the screen
        app.setDefaultProperties(springDefaults(defaults));
        try {
            ConfigurableApplicationContext context = app.run(args);
            if (desktop) {
                DesktopMode.started(info, context);
            }
            return context;
        } catch (RuntimeException e) {
            if (!desktop) {
                throw e;
            }
            DesktopMode.failed(info, e, port);
            return null;
        }
    }

    /**
     * Spring's settings for a local app, under the app's own (its application.yaml or command line win). Public for
     * tests that start the app with {@code @SpringBootTest} instead of {@link #run}, so they get the same settings.
     */
    public static Map<String, Object> springDefaults(Map<String, Object> defaults) {
        Map<String, Object> props = new LinkedHashMap<>(defaults);
        props.putIfAbsent("server.address", "127.0.0.1");   // only this computer can open it
        props.putIfAbsent("server.port", AppInfo.DEFAULT_PORT);
        props.putIfAbsent("spring.main.banner-mode", "off");
        props.putIfAbsent("management.endpoints.web.exposure.include", "health");   // actuator: only /actuator/health
        // the API docs (springdoc) are a debug tool: gone altogether with local-app.debug.tools: false
        props.putIfAbsent("springdoc.api-docs.enabled", "${local-app.debug.tools:true}");
        props.putIfAbsent("springdoc.swagger-ui.enabled", "${local-app.debug.tools:true}");
        return props;
    }
}
