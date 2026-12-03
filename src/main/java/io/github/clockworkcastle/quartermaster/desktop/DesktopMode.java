package io.github.clockworkcastle.quartermaster.desktop;

import java.awt.AWTException;
import java.awt.Desktop;
import java.awt.GraphicsEnvironment;
import java.awt.Image;
import java.awt.MenuItem;
import java.awt.PopupMenu;
import java.awt.SystemTray;
import java.awt.Toolkit;
import java.awt.TrayIcon;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.net.BindException;
import java.net.URI;
import java.net.URL;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Locale;

import javax.swing.JOptionPane;

import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;

import io.github.clockworkcastle.quartermaster.AppInfo;

/**
 * Running as a desktop program (double-clicking the app's jar, or the .exe made from it): no console window, so the
 * app opens the browser at itself once it's started, puts an icon by the clock with Open and Quit, and writes its log
 * to a file. Started again while it's running, it just opens the browser.
 * <p>
 * Run with {@code mvn spring-boot:run} (from the classes, not a jar) none of this happens. {@code -Dlocal-app.desktop=true}
 * or {@code false} overrides the guess.
 */
public final class DesktopMode {

    private DesktopMode() {
    }

    /** Whether the app is running from its jar (a desktop start) rather than from Maven. */
    public static boolean isDesktop(Class<?> app) {
        String forced = System.getProperty("local-app.desktop", System.getProperty("sba.desktop"));
        if (forced != null) {
            return Boolean.parseBoolean(forced);
        }
        if (GraphicsEnvironment.isHeadless() && System.getProperty("java.awt.headless") != null) {
            return false;   // asked to run without a screen (e.g. on a server)
        }
        try {
            String where = String.valueOf(app.getProtectionDomain().getCodeSource().getLocation());
            return where.toLowerCase(Locale.ROOT).contains(".jar");
        } catch (RuntimeException e) {
            return false;
        }
    }

    /**
     * Where the log goes when there's no console: ~/.publisher/slug/app.log (the last run's), e.g.
     * ~/.freid001/sports-betting-assistant/app.log: under the publisher, like the registry node, so a publisher's
     * apps sit side by side.
     */
    public static Path logFile(AppInfo app) {
        return Path.of(System.getProperty("user.home"), "." + app.publisher(), app.slug(), "app.log");
    }

    /** Sends everything printed (the log included) to the log file. Call before anything logs. */
    public static void logToFile(AppInfo app) {
        try {
            Path file = logFile(app);
            Files.createDirectories(file.getParent());
            PrintStream out = new PrintStream(new FileOutputStream(file.toFile(), false), true, StandardCharsets.UTF_8);
            System.setOut(out);
            System.setErr(out);
        } catch (IOException e) {
            // no log file: carry on without one
        }
    }

    /** The app's address for a port, for checking it from here (127.0.0.1: always this computer). */
    public static String url(int port) {
        return "http://127.0.0.1:" + port + "/";
    }

    /**
     * The address the browser opens: http://host.localhost:port/ (Chrome, Edge and Firefox send any name ending
     * .localhost to this computer, no setup); Safari doesn't, so on a Mac plain localhost.
     */
    public static String browserUrl(AppInfo app, int port) {
        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        return "http://" + (os.contains("mac") ? "localhost" : app.host() + ".localhost") + ":" + port + "/";
    }

    /** Whether this app is already running on the port (its home page answers with its name). */
    public static boolean alreadyRunning(AppInfo app, int port) {
        try {
            HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2))
                    .followRedirects(HttpClient.Redirect.NORMAL).build();
            HttpResponse<String> res = http.send(HttpRequest.newBuilder(URI.create(url(port))).timeout(Duration.ofSeconds(3)).build(),
                    HttpResponse.BodyHandlers.ofString());
            return res.body() != null && res.body().contains(app.name());
        } catch (IOException e) {
            return false;   // nothing there
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    /** Opens the default browser at the app. */
    public static void openBrowser(String url) {
        try {
            if (Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) {
                Desktop.getDesktop().browse(URI.create(url));
                return;
            }
        } catch (IOException | RuntimeException e) {
            // try the system's own way below
        }
        try {
            String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
            if (os.contains("win")) {
                new ProcessBuilder("rundll32", "url.dll,FileProtocolHandler", url).start();
            } else if (os.contains("mac")) {
                new ProcessBuilder("open", url).start();
            } else {
                new ProcessBuilder("xdg-open", url).start();
            }
        } catch (IOException e) {
            System.err.println("Couldn't open the browser: open " + url + " yourself.");
        }
    }

    /** Once the app has started: the icon by the clock (Open, Quit) and the browser at the app. */
    public static void started(AppInfo app, ConfigurableApplicationContext context) {
        int port = context.getEnvironment().getProperty("local.server.port", Integer.class, app.port());
        String url = browserUrl(app, port);
        trayIcon(app, context, url);
        openBrowser(url);
    }

    private static void trayIcon(AppInfo app, ConfigurableApplicationContext context, String url) {
        if (!SystemTray.isSupported()) {
            return;   // then it's stopped from the Settings page or by ending the Java process
        }
        // the app's own icon (src/main/resources/desktop/icon-32.png), else the template's
        URL png = DesktopMode.class.getResource("/desktop/icon-32.png");
        Image image = Toolkit.getDefaultToolkit().getImage(png != null ? png : DesktopMode.class.getResource("/static/core/desktop/icon-32.png"));
        PopupMenu menu = new PopupMenu();
        MenuItem open = new MenuItem("Open " + app.name());
        open.addActionListener(e -> openBrowser(url));
        MenuItem quit = new MenuItem("Quit");
        quit.addActionListener(e -> quit(context));
        menu.add(open);
        menu.addSeparator();
        menu.add(quit);
        TrayIcon icon = new TrayIcon(image, app.name() + " (" + url + ")", menu);
        icon.setImageAutoSize(true);
        icon.addActionListener(e -> openBrowser(url));   // double-click
        try {
            SystemTray.getSystemTray().add(icon);
        } catch (AWTException e) {
            // no icon: still running
        }
    }

    /** Stops the app (saving what it has, as on any shutdown) and the program. */
    public static void quit(ConfigurableApplicationContext context) {
        for (TrayIcon t : SystemTray.isSupported() ? SystemTray.getSystemTray().getTrayIcons() : new TrayIcon[0]) {
            SystemTray.getSystemTray().remove(t);
        }
        System.exit(SpringApplication.exit(context, () -> 0));
    }

    /** A start that failed: said in a message box (there's no console to say it in), then the program ends. */
    public static void failed(AppInfo app, Throwable e, int port) {
        String why = alreadyInUse(e) ? "Port " + port + " is already used by another program. Close it and try again."
                : String.valueOf(e.getMessage());
        try {
            JOptionPane.showMessageDialog(null, app.name() + " couldn't start.\n\n" + why + "\n\nThe log is in " + logFile(app),
                    app.name(), JOptionPane.ERROR_MESSAGE);
        } catch (RuntimeException ignored) {
            // no screen to show it on
        }
        e.printStackTrace();
        System.exit(1);
    }

    private static boolean alreadyInUse(Throwable e) {
        for (Throwable t = e; t != null; t = t.getCause()) {
            if (t instanceof BindException || String.valueOf(t.getMessage()).contains("already in use")) {
                return true;
            }
        }
        return false;
    }
}
