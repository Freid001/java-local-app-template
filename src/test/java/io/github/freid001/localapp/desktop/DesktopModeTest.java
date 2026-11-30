package io.github.freid001.localapp.desktop;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

import io.github.freid001.localapp.AppInfo;

class DesktopModeTest {

    AppInfo app = AppInfo.of(Map.of("local-app.name", "Sports Betting Assistant", "local-app.publisher", "freid001",
            "local-app.host", "sportsbetting"));

    @Test
    void theLogGoesUnderThePublisherThenTheApp() {
        assertThat(DesktopMode.logFile(app).toString().replace('\\', '/'))
                .endsWith("/.freid001/sports-betting-assistant/app.log");
    }

    @Test
    void theBrowserOpensTheAppsOwnLocalhostName() {
        String url = DesktopMode.browserUrl(app, 8517);
        assertThat(url).isIn("http://sportsbetting.localhost:8517/", "http://localhost:8517/");   // (a Mac: localhost)
        assertThat(DesktopMode.url(8517)).isEqualTo("http://127.0.0.1:8517/");
    }

    @Test
    void runFromClassesItIsNotADesktopStart() {
        assertThat(DesktopMode.isDesktop(DesktopModeTest.class)).isFalse();
    }
}
