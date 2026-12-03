package io.github.clockworkcastle.quartermaster.repository;

import java.util.List;
import java.util.Locale;
import java.util.prefs.BackingStoreException;
import java.util.prefs.Preferences;

import io.github.clockworkcastle.quartermaster.AppInfo;

/**
 * Where the database file is, as chosen in Setup / Settings (Storage). It can't be kept in the database it points
 * to, so it's kept in Java's per-user preferences under the app's node (publisher/id, e.g. freid001/sportsbettingassistant):
 * on Windows the registry (HKEY_CURRENT_USER\Software\JavaSoft\Prefs\publisher\id, value store.file), on a Mac the
 * user's Java preferences (~/Library/Preferences), on Linux ~/.java/.userPrefs. Read at every start.
 */
public final class StorageLocation {

    private static final String KEY = "store.file";

    private final Preferences prefs;
    private final String node;

    /** {@code prefs}: where it's kept (tests use a throwaway node). */
    public StorageLocation(Preferences prefs) {
        this.prefs = prefs;
        this.node = prefs.absolutePath().replaceFirst("^/", "");
    }

    /** This computer user's location setting for the app (moved across from its old node once, if it had one). */
    public static StorageLocation forUser(AppInfo app) {
        Preferences now = Preferences.userRoot().node(app.registryNode());
        if (app.oldRegistryNode() != null) {
            moveFrom(Preferences.userRoot(), app.oldRegistryNode(), now);
        }
        return new StorageLocation(now);
    }

    /** Moves the location from the old place to {@code now} once (if it has none yet), then removes the old place. */
    public static void moveFrom(Preferences root, String oldPath, Preferences now) {
        try {
            if (!root.nodeExists(oldPath)) {
                return;
            }
            Preferences old = root.node(oldPath);
            String v = old.get(KEY, null);
            if (v != null && now.get(KEY, null) == null) {
                now.put(KEY, v);
                now.flush();
            }
            old.remove(KEY);
            if (old.keys().length == 0 && old.childrenNames().length == 0) {
                Preferences parent = old.parent();
                old.removeNode();
                if (parent != null && parent != root && parent.keys().length == 0 && parent.childrenNames().length == 0) {
                    parent.removeNode();   // (its publisher's node, if nothing else is in it)
                }
            }
            root.flush();
        } catch (BackingStoreException | IllegalStateException e) {
            // not moved: a location chosen again in Settings works the same
        }
    }

    /** The location chosen, or null if none has been. */
    public String saved() {
        String v = prefs.get(KEY, null);
        return v == null || v.isBlank() ? null : v.trim();
    }

    /**
     * Where the location is remembered, for the Settings page: ["System Registry", where], e.g. ["System Registry",
     * "HKEY_CURRENT_USER\\Software\\JavaSoft\\Prefs\\freid001\\sportsbettingassistant"] (a Mac's or Linux's
     * preferences file).
     */
    public List<String> rememberedIn() {
        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        return os.contains("win") ? List.of("System Registry", "HKEY_CURRENT_USER\\Software\\JavaSoft\\Prefs\\" + node.replace('/', '\\'))
                : os.contains("mac") ? List.of("System Registry", "~/Library/Preferences/com.apple.java.util.prefs.plist")
                : List.of("System Registry", "~/.java/.userPrefs/" + node + "/prefs.xml");
    }

    /** Forgets the location (Delete Local Storage): the next start is like a new install's. */
    public void forget() {
        prefs.remove(KEY);
        try {
            prefs.flush();
        } catch (BackingStoreException e) {
            throw new IllegalStateException("Couldn't forget the database location: " + e.getMessage(), e);
        }
    }

    /** Remembers the database file's location (used from now on, and at every start). */
    public void save(String file) {
        prefs.put(KEY, file);
        try {
            prefs.flush();
        } catch (BackingStoreException e) {
            throw new IllegalStateException("Couldn't remember the database location: " + e.getMessage(), e);
        }
    }
}
