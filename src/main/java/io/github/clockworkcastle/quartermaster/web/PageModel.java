package io.github.clockworkcastle.quartermaster.web;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.core.env.Environment;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;

import io.github.clockworkcastle.quartermaster.AppInfo;
import io.github.clockworkcastle.quartermaster.config.DebugProperties;
import io.github.clockworkcastle.quartermaster.desktop.DesktopMode;
import io.github.clockworkcastle.quartermaster.model.NavItem;
import io.github.clockworkcastle.quartermaster.service.ApiKeys;
import io.github.clockworkcastle.quartermaster.service.Settings;
import io.github.clockworkcastle.quartermaster.service.SetupState;

/**
 * What every page's head and top bar need: the app (name...), the theme picked (its colours), whether it's set up
 * (the menu), the menu's links, and the words of the Clear Data / Delete / Reset blocks.
 */
@ControllerAdvice(name = "localAppPageModel")
public class PageModel {

    private final AppInfo app;
    private final Settings settings;
    private final SetupState setup;
    private final ApiKeys keys;
    private final List<NavItem> nav;
    private final boolean debugTools;
    private final boolean tracing;
    private final Map<String, Object> texts = new LinkedHashMap<>();

    public PageModel(AppInfo app, Settings settings, SetupState setup, ApiKeys keys, ObjectProvider<NavItem> nav, Environment env,
                     ObjectProvider<DebugProperties> debug) {
        this.app = app;
        this.debugTools = debug.getIfAvailable(DebugProperties::defaults).tools();
        this.tracing = debugTools && debug.getIfAvailable(DebugProperties::defaults).tracing();
        this.settings = settings;
        this.setup = setup;
        this.keys = keys;
        this.nav = nav.orderedStream().sorted(Comparator.comparingInt(NavItem::order)).toList();
        // the blocks' points: the app's application.yaml can say what its Clear Data clears (local-app.text.clear...)
        Binder b = Binder.get(env);
        texts.put("clear", b.bind("local-app.text.clear", Bindable.listOf(String.class)).orElse(
                List.of("Clears everything the app has saved", "Keeps your settings and API keys")));
        texts.put("delete", b.bind("local-app.text.delete", Bindable.listOf(String.class)).orElse(
                List.of("Deletes everything, including your settings and API keys")));
        texts.put("reset", b.bind("local-app.text.reset", Bindable.listOf(String.class)).orElse(
                List.of("Puts every setting back to the defaults", "Keeps your API keys and data")));
        texts.put("cleared", env.getProperty("local-app.text.cleared", "Data cleared. Your settings and keys are kept."));
    }

    @ModelAttribute("app")
    public AppInfo app() {
        return app;
    }

    /** Light, dark or auto (as the computer is set): the page starts in it (fragments.html). */
    @ModelAttribute("mode")
    public String mode() {
        return settings.mode();
    }

    /** {key, color, hover, rgb, text, textRgb, ink, accent} (a map, which the page templates read directly). */
    @ModelAttribute("theme")
    public Map<String, Object> theme() {
        return settings.theme().toMap();
    }

    /** Set up: the menu shows the app's pages (a new user only gets Setup). */
    /** Where the app's log is (a desktop start; otherwise the console it runs in): Request Tracing's note. */
    @ModelAttribute("logFile")
    public String logFile() {
        return DesktopMode.logFile(app).toString();
    }

    /** The debug tools are on (local-app.debug.tools): Settings' Debugging tab links the API docs. */
    @ModelAttribute("debugTools")
    public boolean debugTools() {
        return debugTools;
    }

    /** Request tracing on (local-app.debug.tracing): Settings' Debugging tab says so. */
    @ModelAttribute("tracing")
    public boolean tracing() {
        return tracing;
    }

    @ModelAttribute("ready")
    public boolean ready() {
        return setup.ready();
    }

    /** The app needs API keys: Setup has an API Keys step, Settings an API Keys card. */
    @ModelAttribute("hasKeys")
    public boolean hasKeys() {
        return !keys.all().isEmpty();
    }

    @ModelAttribute("nav")
    public List<NavItem> nav() {
        return nav;
    }

    /** The Clear Data / Delete Local Storage / Reset Default Settings blocks' points. */
    @ModelAttribute("texts")
    public Map<String, Object> texts() {
        return texts;
    }
}
