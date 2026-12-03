package io.github.clockworkcastle.quartermaster.model;

import java.util.ArrayList;
import java.util.List;

/**
 * A setting an app declares in one line (a bean of the app's): the template saves it (and its default, which the
 * app's application.yaml can change under settings.defaults), sends it in GET /api/settings, saves a change
 * (POST /api/settings/app/{key}), resets it with Reset Default Settings, and draws its control: On | Off, one of a few,
 * or any of a few. In the General card (Settings and Setup) unless placed: {@code .placed()} draws it wherever the app's
 * page has an element with the id setting-{key} (and its note in setting-{key}-note, if there's one).
 * <pre>
 * &#64;Bean AppSetting sounds() { return AppSetting.onOff("sounds", "Sounds", true, "Plays a sound when something happens."); }
 * &#64;Bean AppSetting refresh() { return AppSetting.choice("refresh", "Refresh", "5", "How often it updates.",
 *         "1", "1 min", "5", "5 min", "0", "Off"); }
 * &#64;Bean AppSetting days() { return AppSetting.many("days", "Days", List.of("mon"), "Which days.", "mon", "Mon", "tue", "Tue"); }
 * </pre>
 * The app reads it with AppSettings: isOn(key), choice(key), many(key).
 *
 * @param key      its name in the settings table (and settings.defaults), e.g. "sounds"
 * @param label    its name on the page, e.g. "Sounds"
 * @param kind     ON_OFF, CHOICE (one of the options) or MANY (any of them)
 * @param options  [value, label] pairs (ON_OFF: none)
 * @param defaults its default: "on" / "off", the option picked, or the options picked
 * @param note     a short line under it, or null
 * @param general  in the General card (else wherever the app's page puts setting-{key})
 * @param order    its place in the General card, after Theme and Mode (smaller first)
 */
public record AppSetting(String key, String label, Kind kind, List<List<String>> options, List<String> defaults,
                         String note, boolean general, int order) {

    public enum Kind { ON_OFF, CHOICE, MANY }

    public AppSetting {
        if (key == null || !key.matches("[a-z0-9][a-z0-9-]{0,59}")) {
            throw new IllegalArgumentException("A setting's key is lower case, digits and -: " + key);
        }
        options = List.copyOf(options);
        defaults = List.copyOf(defaults);
    }

    /** On | Off. */
    public static AppSetting onOff(String key, String label, boolean on, String note) {
        return new AppSetting(key, label, Kind.ON_OFF, List.of(), List.of(on ? "on" : "off"), note, true, 100);
    }

    /** One of a few: options as value, label, value, label... */
    public static AppSetting choice(String key, String label, String picked, String note, String... options) {
        return new AppSetting(key, label, Kind.CHOICE, pairs(options), List.of(picked), note, true, 100);
    }

    /** Any of a few (none too): options as value, label, value, label... */
    public static AppSetting many(String key, String label, List<String> picked, String note, String... options) {
        return new AppSetting(key, label, Kind.MANY, pairs(options), picked, note, true, 100);
    }

    /** Drawn where the app's page puts an element with the id setting-{key}, not in the General card. */
    public AppSetting placed() {
        return new AppSetting(key, label, kind, options, defaults, note, false, order);
    }

    /** Its place in the General card (smaller first; 100 unless set). */
    public AppSetting order(int order) {
        return new AppSetting(key, label, kind, options, defaults, note, general, order);
    }

    /** Whether value is one of its options (ON_OFF: on or off). */
    public boolean allows(String value) {
        if (kind == Kind.ON_OFF) {
            return "on".equals(value) || "off".equals(value);
        }
        return options.stream().anyMatch(o -> o.get(0).equals(value));
    }

    private static List<List<String>> pairs(String... options) {
        if (options.length % 2 != 0) {
            throw new IllegalArgumentException("Options are value, label pairs");
        }
        List<List<String>> out = new ArrayList<>();
        for (int i = 0; i < options.length; i += 2) {
            out.add(List.of(options[i], options[i + 1]));
        }
        return out;
    }
}
