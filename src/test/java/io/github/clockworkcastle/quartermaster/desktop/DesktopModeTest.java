package io.github.clockworkcastle.quartermaster.desktop;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

import io.github.clockworkcastle.quartermaster.AppInfo;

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

    @Test
    void aSecondStartFindsTheAppAlreadyRunningByItsName() throws Exception {
        com.sun.net.httpserver.HttpServer server = com.sun.net.httpserver.HttpServer.create(
                new java.net.InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", ex -> {
            byte[] page = "<title>Sports Betting Assistant</title>".getBytes(java.nio.charset.StandardCharsets.UTF_8);
            ex.sendResponseHeaders(200, page.length);
            ex.getResponseBody().write(page);
            ex.close();
        });
        server.start();
        int port = server.getAddress().getPort();
        try {
            assertThat(DesktopMode.alreadyRunning(app, port)).as("this app: just open the browser").isTrue();
            AppInfo other = AppInfo.of(Map.of("local-app.name", "Notes"));
            assertThat(DesktopMode.alreadyRunning(other, port)).as("another program on the port").isFalse();
        } finally {
            server.stop(0);
        }
        assertThat(DesktopMode.alreadyRunning(app, port)).as("nothing there").isFalse();
    }
}
