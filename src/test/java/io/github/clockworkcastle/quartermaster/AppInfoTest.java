package io.github.clockworkcastle.quartermaster;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;

import io.github.clockworkcastle.quartermasterdemo.DemoApplication;

class AppInfoTest {

    @Test
    void aNameIsAllANewAppNeedsTheRestFollowsFromIt() {
        AppInfo a = AppInfo.of(Map.of("local-app.name", "Health Tracker"));
        assertThat(a.slug()).isEqualTo("health-tracker");
        assertThat(a.dbFile()).isEqualTo("health-tracker.db");
        assertThat(a.id()).isEqualTo("healthtracker");
        assertThat(a.host()).isEqualTo("healthtracker");
        assertThat(a.registryNode()).isEqualTo("local-apps/healthtracker");
        assertThat(a.folder()).isEqualTo("Health Tracker");
        assertThat(a.port()).isEqualTo(AppInfo.DEFAULT_PORT);
        assertThat(a.home()).isEqualTo("/home");
        assertThat(a.about()).isNull();
        assertThat(a.description()).startsWith("Health Tracker runs locally on your computer");
    }

    @Test
    void anAppCanSayEachOfItsOwn() {
        AppInfo a = AppInfo.of(Map.of("local-app.name", "Sports Betting Assistant", "local-app.publisher", "io.github.freid001",
                "local-app.host", "sportsbetting", "server.port", "8517", "local-app.home", "/football",
                "local-app.old-registry-node", "freid001/sportsbettingassistant", "local-app.about", "https://github.com/x"));
        assertThat(a.registryNode()).isEqualTo("io.github.freid001/sportsbettingassistant");
        assertThat(a.dbFile()).isEqualTo("sports-betting-assistant.db");
        assertThat(a.port()).isEqualTo(8517);
        assertThat(a.home()).isEqualTo("/football");
        assertThat(a.oldRegistryNode()).isEqualTo("freid001/sportsbettingassistant");
        assertThat(a.about()).isEqualTo("https://github.com/x");
    }

    @Test
    void theDemoIsUnderTheGithubPublisher() {
        AppInfo a = AppInfo.of(DemoApplication.SETTINGS.entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey, e -> String.valueOf(e.getValue()))));
        assertThat(a.registryNode()).isEqualTo("io.github.freid001/localapp");
        assertThat(a.oldRegistryNode()).as("the old default publisher's: moved across, then removed").isEqualTo("local-apps/localapp");
    }

    @Test
    void nothingAtAllStillMakesAnApp() {
        AppInfo a = AppInfo.of(Map.of("server.port", "not a number"));
        assertThat(a.name()).isEqualTo("Local App");
        assertThat(a.port()).isEqualTo(AppInfo.DEFAULT_PORT);
    }

    @Test
    void beforeSpringStartsItsReadFromTheAppsApplicationYamlNumbersIncluded() {
        AppInfo a = AppInfo.load(Map.of("local-app.publisher", "tests"));
        assertThat(a.name()).isEqualTo("Yaml App");
        assertThat(a.port()).as("a YAML number").isEqualTo(8611);
        assertThat(a.publisher()).as("a default the yaml doesn't give").isEqualTo("tests");
    }
}
