package io.github.freid001.localapp.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import io.github.freid001.localapp.model.ApiKey;

/**
 * The app's API keys (its ApiKey beans), saved as settings (key/name) in the local database: never in a file that
 * could go to GitHub. A new key works at once, no restart. The Settings page gets them back for its masked boxes
 * (the app only runs on your own computer).
 */
@Service("localAppApiKeys")
public class ApiKeys {

    private static final Pattern KEY_TEXT = Pattern.compile("[A-Za-z0-9._\\-]{8,200}");

    private final Settings settings;
    private final List<ApiKey> keys;

    @Autowired
    public ApiKeys(Settings settings, ObjectProvider<ApiKey> keys) {
        this(settings, keys.orderedStream().toList());
    }

    public ApiKeys(Settings settings, List<ApiKey> keys) {
        this.settings = settings;
        this.keys = keys;
    }

    /** The APIs the app needs keys for (none: Setup has no API Keys step). */
    public List<ApiKey> all() {
        return keys;
    }

    public ApiKey find(String name) {
        return keys.stream().filter(k -> k.name().equals(name)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unknown API: " + name));
    }

    /** The key saved for an API, or "" if none. */
    public String key(String name) {
        return settings.saved("key/" + find(name).name()).orElse("");
    }

    /** Every key saved. */
    public boolean allSet() {
        return keys.stream().allMatch(k -> !key(k.name()).isEmpty());
    }

    /** Saves a key (blank removes it). */
    public void set(String name, String value) {
        ApiKey k = find(name);
        String v = value == null ? "" : value.trim();
        if (v.isEmpty()) {
            settings.remove("key/" + k.name());
            return;
        }
        if (!KEY_TEXT.matcher(v).matches()) {
            throw new IllegalArgumentException("That doesn't look like an API key (letters, numbers and - _ . only).");
        }
        settings.save("key/" + k.name(), v);
    }

    /**
     * Saves a key once it's been tried: the key is saved, checked, and the old one put back if it doesn't work.
     * Returns the check.
     */
    public ApiKey.Check saveChecked(String name, String value) {
        String before = key(name);
        set(name, value);
        ApiKey.Check c = check(name);
        if (!c.ok()) {
            set(name, before);
        }
        return c;
    }

    /** Tries the saved key. */
    public ApiKey.Check check(String name) {
        try {
            ApiKey.Check c = find(name).check();
            return c == null ? ApiKey.Check.fails("No answer.") : c;
        } catch (RuntimeException e) {
            return ApiKey.Check.fails(String.valueOf(e.getMessage()));
        }
    }

    /**
     * What the pages show for a key: {name, label, getKey, set, key (for its masked box: Show reveals it), ending,
     * preview, uses, plans, plansUrl, checkCost}.
     */
    public Map<String, Object> status(String name) {
        ApiKey k = find(name);
        String key = key(name);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("name", k.name());
        out.put("label", k.label());
        out.put("getKey", k.getKeyUrl());
        out.put("set", !key.isEmpty());
        out.put("key", key);
        out.put("ending", key.length() >= 4 ? key.substring(key.length() - 4) : null);
        // first and last 4 ("7f3a…46f6"), so you can tell keys apart; never more than 8 characters of it
        out.put("preview", key.length() >= 12 ? key.substring(0, 4) + "…" + key.substring(key.length() - 4)
                : key.length() >= 4 ? "…" + key.substring(key.length() - 4) : null);
        out.put("uses", k.uses());
        out.put("plans", k.plans());
        out.put("plansUrl", k.plansUrl());
        out.put("checkCost", k.checkCost());
        return out;
    }
}
