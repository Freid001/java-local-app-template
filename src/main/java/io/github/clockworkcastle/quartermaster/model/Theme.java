package io.github.clockworkcastle.quartermaster.model;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * A colour theme: the top bar, card and pop-up headers and main buttons; text is white, or dark on light colours.
 * accent: a colour that stands out on its bar (e.g. a refresh bar on it).
 */
public record Theme(String key, String name, String color, String hover, String rgb, String text, String textRgb, String accent) {

    public static final List<Theme> ALL = List.of(
            new Theme("black", "Black", "#1f2326", "#3a3f45", "31,35,38", "#fff", "255,255,255", "#f2c12e"),          // the default
            new Theme("burgundy", "Burgundy", "#6b1f2e", "#8c2a3d", "107,31,46", "#fff", "255,255,255", "#ffffff"),
            new Theme("blue", "Royal Blue", "#1f4e8c", "#2a63ab", "31,78,140", "#fff", "255,255,255", "#ffd54f"),
            new Theme("green", "Racing Green", "#1e5631", "#2a7343", "30,86,49", "#fff", "255,255,255", "#e0b84c"),
            // Sunflower and Tangerine toned down (the brighter ones were hard on the eyes)
            new Theme("yellow", "Sunflower", "#c9a227", "#b08c1f", "201,162,39", "#212529", "33,37,41", "#1f2326"),
            new Theme("purple", "Amethyst", "#4b2a6b", "#623a8a", "75,42,107", "#fff", "255,255,255", "#ffd54f"),
            new Theme("orange", "Tangerine", "#b85c22", "#9c4c1a", "184,92,34", "#fff", "255,255,255", "#ffffff"));

    /** The theme with this key, or the first (Black). */
    public static Theme of(String key) {
        return ALL.stream().filter(t -> t.key().equals(key)).findFirst().orElse(ALL.get(0));
    }

    public static boolean exists(String key) {
        return ALL.stream().anyMatch(t -> t.key().equals(key));
    }

    /** Text on white in the theme colour (outline buttons): a darker shade for light colours like yellow. */
    public String ink() {
        return "#fff".equals(text) ? color : "#7a5c00";
    }

    /** As a map, for the pages (JSON and the page head). */
    public Map<String, Object> toMap() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("key", key);
        m.put("name", name);
        m.put("color", color);
        m.put("hover", hover);
        m.put("rgb", rgb);
        m.put("text", text);
        m.put("textRgb", textRgb);
        m.put("ink", ink());
        m.put("accent", accent);
        return m;
    }
}
