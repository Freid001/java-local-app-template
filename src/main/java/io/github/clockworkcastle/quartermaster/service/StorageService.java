package io.github.clockworkcastle.quartermaster.service;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

import io.github.clockworkcastle.quartermaster.AppInfo;
import io.github.clockworkcastle.quartermaster.model.SettingsApi;
import io.github.clockworkcastle.quartermaster.repository.StorageLocation;
import io.github.clockworkcastle.quartermaster.repository.Store;

/**
 * Storage (Setup's step and Settings' card): which database file everything is kept in, the settings included.
 * <p>
 * The path of the .db file is remembered outside that file, in Java's per-user preferences (the Windows registry;
 * see StorageLocation), and read at startup. Until a location is chosen the app counts as not set up.
 * <p>
 * Choosing a new file copies the data there (a consistent copy of the live database; the old file is left as it
 * is) and carries on in it straight away. Choosing a database that's already there is used as it is: at once on a
 * new install (nothing saved yet), else from the next start.
 */
@Service("localAppStorageService")
public class StorageService {

    private final Store store;
    private final StorageLocation location;
    private final AppInfo app;

    @Autowired
    public StorageService(Store store, AppInfo app) {
        this(store, StorageLocation.forUser(app), app);
    }

    /** {@code location}: where the choice is remembered (tests use a throwaway one). */
    public StorageService(Store store, StorageLocation location, AppInfo app) {
        this.store = store;
        this.location = location;
        this.app = app;
    }

    /** A location has been chosen on the Settings page (a new install asks for one first). */
    public boolean chosen() {
        return saved() != null;
    }

    /**
     * {file (in use now), size, modified, chosen, next (an existing database picked, used from the next start),
     * suggested (a path to offer when nothing's chosen yet)}.
     */
    public SettingsApi.StorageStatus status() {
        Path now = store.file() == null ? null : store.file().toAbsolutePath().normalize();
        String saved = saved();
        Path next = saved == null ? now : Path.of(saved).toAbsolutePath().normalize();
        String modified = now == null ? null : modified(now);
        return new SettingsApi.StorageStatus(
                now == null ? null : now.toString(),                 // null: in memory, nothing saved to a file yet
                now == null ? -1 : size(now),
                modified,
                saved != null,
                location.rememberedIn().get(0),                      // where the location's kept: "System Registry"
                location.rememberedIn().get(1),                      // and its key (or file)
                next == null || next.equals(now) ? null : next.toString(),
                Path.of(System.getProperty("user.home"), "Documents", app.folder(), app.dbFile()).toString());
    }

    private ApplicationEventPublisher events;   // Clear Data: tells the live data to forget

    @Autowired(required = false)
    public void setEvents(ApplicationEventPublisher events) {
        this.events = events;
    }

    /**
     * Clear Data: empties everything but the settings, keys, call counts and what the app keeps (Store.clearData; no
     * backup copy), and tells whatever keeps data in memory (Store.DataCleared). Returns the status.
     */
    public SettingsApi.StorageStatus clear() {
        store.clearData();
        if (events != null) {
            events.publishEvent(new Store.DataCleared(null));
        }
        return status();
    }

    /**
     * Keeps everything in this .db file from now on. The file in use: just remembered. A new file: the data is copied
     * there and the app carries on in it now. An existing database: used as it is from the next start.
     * Returns {file, copied, existing, restart}.
     */
    public SettingsApi.Chosen choose(String to) {
        if (to == null || to.isBlank()) {
            throw new IllegalArgumentException("Type the full path of the database file, ending in .db.");
        }
        Path target;
        try {
            target = Path.of(to.trim().replace("\"", "")).toAbsolutePath().normalize();
        } catch (InvalidPathException e) {
            throw new IllegalArgumentException("That isn't a valid file path: " + e.getMessage());
        }
        if (Files.isDirectory(target)) {
            throw new IllegalArgumentException("That's a folder: add a file name ending in .db, e.g. "
                    + target.resolve(app.dbFile()));
        }
        String name = target.getFileName() == null ? "" : target.getFileName().toString().toLowerCase(Locale.ROOT);
        if (!(name.endsWith(".db") || name.endsWith(".sqlite") || name.endsWith(".sqlite3"))) {
            throw new IllegalArgumentException("Give the full path of the database file, ending in .db.");
        }
        Path now = store.file() == null ? null : store.file().toAbsolutePath().normalize();
        boolean same = target.equals(now);
        boolean existing = !same && Files.exists(target);
        boolean copied = false;
        if (!same && !existing) {
            try {
                Files.createDirectories(target.getParent());
            } catch (IOException e) {
                throw new IllegalArgumentException("Couldn't make the folder " + target.getParent() + ": " + e.getMessage());
            }
            store.update("VACUUM INTO ?", target.toString());   // a consistent copy of the live database
            copied = true;
        }
        location.save(target.toString());
        // nothing saved to a file yet (a new install, or after Delete Local Storage) and an existing database picked:
        // it's opened now, so its data (keys, settings, matches...) is there straight away, no restart
        boolean openNow = existing && now == null;
        if (copied || openNow) {
            store.switchTo(target);   // (copied: the same data, so the app carries on in it with no restart)
        }
        return new SettingsApi.Chosen(target.toString(), copied, existing, existing && !openNow, openNow,
                copied && now != null ? now.toString() : null);
    }

    /**
     * Delete Local Storage: a blank restart, as if the app had just been downloaded. The database file is removed and
     * its location forgotten (the registry entry), so Setup asks again: keys, settings and data all go. Can't be undone.
     */
    public SettingsApi.StorageStatus delete() {
        store.wipe();
        location.forget();
        return status();
    }


    /**
     * The quick places to keep the data, for Storage's choices: Documents (recommended), and OneDrive if this computer
     * has it (synced, so it's backed up). Each: {name, file (the .db's full path), exists (already a database there)}.
     */
    public List<SettingsApi.Place> places() {
        Path home = Path.of(System.getProperty("user.home"));
        List<SettingsApi.Place> out = new ArrayList<>();
        place(out, "Documents", home.resolve("Documents"), true, app);
        String od = System.getenv("OneDrive");
        Path oneDrive = od != null && !od.isBlank() ? Path.of(od) : home.resolve("OneDrive");
        place(out, "OneDrive", oneDrive, false, app);
        return out;
    }

    /** OneDrive's place: its Documents folder (where you'd look for it), or OneDrive itself if it has none. */
    public static Path oneDriveBase(Path oneDrive) {
        Path docs = oneDrive.resolve("Documents");
        return Files.isDirectory(docs) ? docs : oneDrive;
    }

    private static void place(List<SettingsApi.Place> out, String name, Path base, boolean always, AppInfo app) {
        if (!always && !Files.isDirectory(base)) {
            return;   // (no OneDrive on this computer)
        }
        if ("OneDrive".equals(name)) {
            base = oneDriveBase(base);   // OneDrive\Documents\<the app>
        }
        Path file = base.resolve(app.folder()).resolve(app.dbFile());
        out.add(new SettingsApi.Place(name, file.toString(), Files.isRegularFile(file)));
    }

    /**
     * The in-app folder browser ("Somewhere else…"): a folder's subfolders and .db files (hidden ones left out), its
     * parent, and this computer's drives. {@code dir} blank: the home folder. The app only listens on this computer
     * (127.0.0.1), so only you can see these.
     */
    public SettingsApi.Folders folders(String dir) {
        Path d = dir == null || dir.isBlank() ? Path.of(System.getProperty("user.home")) : Path.of(dir.trim()).toAbsolutePath().normalize();
        if (!Files.isDirectory(d)) {
            throw new IllegalArgumentException("That folder doesn't exist: " + d);
        }
        List<String> folders = new ArrayList<>(), files = new ArrayList<>();
        try (var list = Files.list(d)) {
            list.forEach(p -> {
                String n = p.getFileName().toString();
                try {
                    if (n.startsWith(".") || n.startsWith("$") || Files.isHidden(p)) {
                        return;
                    }
                } catch (IOException e) {
                    return;
                }
                if (Files.isDirectory(p)) {
                    folders.add(n);
                } else if (n.toLowerCase(Locale.ROOT).endsWith(".db")) {
                    files.add(n);
                }
            });
        } catch (IOException | SecurityException e) {
            throw new IllegalArgumentException("Couldn't open " + d + ": " + e.getMessage());
        }
        folders.sort(String.CASE_INSENSITIVE_ORDER);
        files.sort(String.CASE_INSENSITIVE_ORDER);
        List<String> roots = new ArrayList<>();
        for (File r : File.listRoots()) {
            roots.add(r.getPath());
        }
        return new SettingsApi.Folders(d.toString(), d.getParent() == null ? null : d.getParent().toString(), folders, files,
                roots, System.getProperty("user.home"));
    }

    /** New folder (the folder browser): {@code name} made in {@code dir}; returns its path. */
    public String newFolder(String dir, String name) {
        String n = name == null ? "" : name.trim();
        if (n.isEmpty() || n.matches(".*[\\\\/:*?\"<>|].*") || n.equals(".") || n.equals("..")) {
            throw new IllegalArgumentException("A folder name can't be empty or have \\ / : * ? \" < > | in it.");
        }
        Path d = Path.of(dir.trim());
        if (!Files.isDirectory(d)) {
            throw new IllegalArgumentException("That folder doesn't exist: " + d);
        }
        try {
            return Files.createDirectories(d.resolve(n)).toString();
        } catch (IOException e) {
            throw new IllegalArgumentException("Couldn't make the folder: " + e.getMessage());
        }
    }

    /** A picked file name without .db (or .sqlite) gets .db added. */
    static String withDb(String path) {
        String low = path.toLowerCase(Locale.ROOT);
        return low.endsWith(".db") || low.endsWith(".sqlite") || low.endsWith(".sqlite3") ? path : path + ".db";
    }

    /** The location remembered, or null if none has been chosen. */
    public String saved() {
        return location.saved();
    }

    private static long size(Path p) {
        try {
            long n = Files.size(p);
            Path wal = Path.of(p + "-wal");
            return n + (Files.exists(wal) ? Files.size(wal) : 0);
        } catch (IOException e) {
            return -1;
        }
    }

    private static String modified(Path p) {
        try {
            Instant a = Files.getLastModifiedTime(p).toInstant();
            Path wal = Path.of(p + "-wal");
            if (Files.exists(wal)) {
                Instant b = Files.getLastModifiedTime(wal).toInstant();
                a = b.isAfter(a) ? b : a;
            }
            return a.toString();
        } catch (IOException e) {
            return null;
        }
    }
}
