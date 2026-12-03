package io.github.clockworkcastle.quartermaster.model;

import java.util.List;
import java.util.Map;
import io.github.clockworkcastle.quartermaster.service.Settings;

/**
 * An app's settings and their defaults (a bean of the app's). Each can be changed in the app's application.yaml
 * under settings.defaults (e.g. settings.defaults.live-refresh: 5); Reset Default Settings, and a new database, save
 * them into the settings table.
 */
public interface SettingsDefaults {

    /** One-value settings: name -> default ("on" / "off" for On | Off settings). */
    Map<String, String> values();

    /** List settings: name -> its default values. */
    default Map<String, List<String>> lists() {
        return Map.of();
    }

    /** After the defaults are saved (a new database, or Reset Default Settings): anything else to save with them. */
    default void afterSaved(Settings settings) {
    }
}
