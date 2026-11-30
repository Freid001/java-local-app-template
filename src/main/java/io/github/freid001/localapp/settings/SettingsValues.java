package io.github.freid001.localapp.settings;

import java.util.Map;

/** Adds an app's own settings to GET /api/settings (a bean of the app's), for its parts of the Settings page. */
public interface SettingsValues {
    void addTo(Map<String, Object> out);
}
