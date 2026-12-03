package io.github.clockworkcastle.quartermaster;

import java.util.Locale;
import java.util.Map;
import java.util.Properties;
import java.util.function.Function;

import org.springframework.beans.factory.config.YamlPropertiesFactoryBean;
import org.springframework.core.env.PropertyResolver;
import org.springframework.core.io.ClassPathResource;

/**
 * Who the app is: its name and where its things go. Set in the app's application.yaml under {@code local-app}
 * (and {@code server.port}); everything has a default, so a new app only needs a name.
 *
 * <pre>
 * local-app:
 *   name: Sports Betting Assistant        # the title, nav and messages
 *   slug: sports-betting-assistant        # file and folder names: sports-betting-assistant.db, ~/.publisher/slug/app.log
 *   publisher: io.github.freid001         # the registry node (publisher/id) and the log folder (~/.publisher)
 *   id: sportsbettingassistant            # the registry node's name (default: the slug without dashes)
 *   host: sportsbetting                   # the browser opens http://host.localhost:port
 *   home: /football                       # where the app opens once set up (default /home, the template's page)
 *   about: https://github.com/...         # "Read more" on Setup's welcome (none: no link)
 *   description: ...                      # Setup's welcome text
 *   old-registry-node: freid001/sportsbettingassistant   # a location kept here before: moved across once
 * server:
 *   port: 8517
 * </pre>
 */
public record AppInfo(String name, String slug, String publisher, String id, String host, int port, String home,
        String about, String description, String oldRegistryNode) {

    public static final int DEFAULT_PORT = 8600;

    /** Read from Spring's settings (the app's application.yaml, command line...). */
    public static AppInfo from(PropertyResolver env) {
        return from(env::getProperty);
    }

    /** Read before Spring starts (the desktop start needs the port and name): the app's application.yaml. */
    public static AppInfo load(Map<String, Object> defaults) {
        Properties p = new Properties();
        defaults.forEach((k, v) -> p.setProperty(k, String.valueOf(v)));
        ClassPathResource yaml = new ClassPathResource("application.yaml");
        if (yaml.exists()) {
            YamlPropertiesFactoryBean f = new YamlPropertiesFactoryBean();
            f.setResources(yaml);
            Properties y = f.getObject();
            if (y != null) {
                y.forEach((k, v) -> p.setProperty(String.valueOf(k), String.valueOf(v)));   // (YAML numbers aren't text)
            }
        }
        System.getProperties().forEach((k, v) -> {   // -Dserver.port=... wins, as it does in Spring
            if (String.valueOf(k).startsWith("local-app.") || "server.port".equals(k)) {
                p.setProperty(String.valueOf(k), String.valueOf(v));
            }
        });
        return from(p::getProperty);
    }

    /** From a map of settings (e.g. in tests: Map.of("local-app.name", "My App")). */
    public static AppInfo of(Map<String, String> props) {
        return from(props::get);
    }

    static AppInfo from(Function<String, String> get) {
        String name = or(get.apply("local-app.name"), "Local App");
        String slug = or(get.apply("local-app.slug"), name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", ""));
        String publisher = or(get.apply("local-app.publisher"), "local-apps");
        String id = or(get.apply("local-app.id"), slug.replace("-", ""));
        String host = or(get.apply("local-app.host"), id);
        int port;
        try {
            port = Integer.parseInt(or(get.apply("server.port"), String.valueOf(DEFAULT_PORT)).trim());
        } catch (NumberFormatException e) {
            port = DEFAULT_PORT;
        }
        return new AppInfo(name, slug, publisher, id, host, port, or(get.apply("local-app.home"), "/home"),
                blank(get.apply("local-app.about")), or(get.apply("local-app.description"),
                        name + " runs locally on your computer, so there are a few things to set up before you can get "
                                + "started. These can be changed later in Settings."),
                blank(get.apply("local-app.old-registry-node")));
    }

    /** The database file's name, e.g. sports-betting-assistant.db. */
    public String dbFile() {
        return slug + ".db";
    }

    /** Where the database's location is remembered (Java's per-user preferences): publisher/id. */
    public String registryNode() {
        return publisher + "/" + id;
    }

    /** The folder the data goes in (in Documents or OneDrive): the app's name. */
    public String folder() {
        return name;
    }

    private static String or(String v, String fallback) {
        return v == null || v.isBlank() ? fallback : v.trim();
    }

    private static String blank(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }
}
