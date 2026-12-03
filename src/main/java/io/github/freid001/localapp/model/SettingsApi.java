package io.github.freid001.localapp.model;

import java.util.List;
import java.util.Map;

import com.fasterxml.jackson.annotation.JsonUnwrapped;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * What the Settings and Setup API takes and answers (SettingsController), as records: Jackson writes them as JSON
 * and the API docs (Swagger) show their fields. The JSON is the shape the pages (settings.js, setup.js) read.
 */
public final class SettingsApi {

    private SettingsApi() {
    }

    // ---------------------------------------------------------------- API keys

    @Schema(description = "An API key as the pages show it")
    public record KeyStatus(
            @Schema(example = "goal-api") String name,
            @Schema(example = "GOAL API") String label,
            @Schema(description = "Where to get a key") String getKey,
            @Schema(description = "A key is saved") boolean set,
            @Schema(description = "The key itself, for its masked box (Show reveals it). Local only: the app is on this computer")
            String key,
            @Schema(description = "Its last 4 characters", example = "46f6") String ending,
            @Schema(description = "Its first and last 4, to tell keys apart", example = "7f3a…46f6") String preview,
            @Schema(description = "What the app uses it for") List<String> uses,
            @Schema(description = "The API's plans") List<String> plans,
            String plansUrl,
            @Schema(description = "What checking the key costs", example = "Free") String checkCost) {

        @SuppressWarnings("unchecked")
        public static KeyStatus of(Map<String, Object> m) {
            return new KeyStatus((String) m.get("name"), (String) m.get("label"), (String) m.get("getKey"),
                    Boolean.TRUE.equals(m.get("set")), (String) m.get("key"), (String) m.get("ending"), (String) m.get("preview"),
                    (List<String>) m.get("uses"), (List<String>) m.get("plans"), (String) m.get("plansUrl"), (String) m.get("checkCost"));
        }
    }

    @Schema(description = "A key saved (or removed), and whether the app is set up now")
    public record KeySaved(@JsonUnwrapped KeyStatus status, @Schema(description = "Set up: storage chosen and every key in") boolean ready) {
    }

    @Schema(description = "A new API key: blank removes it")
    public record NewKey(@Schema(example = "your-api-key") String key) {
    }

    @Schema(description = "Whether a saved key works")
    public record KeyCheck(boolean ok, @Schema(example = "Works: 99 calls left today") String message,
                           @Schema(description = "Calls or credits left, if the API says", example = "99") String left) {
    }

    // ---------------------------------------------------------------- theme, mode, reset

    public record ThemePicked(@Schema(example = "black") String theme) {
    }

    public record ModePicked(@Schema(description = "light, dark or auto", example = "auto") String mode) {
    }

    public record Reset(boolean reset) {
    }

    // ---------------------------------------------------------------- storage

    @Schema(description = "Where the data is kept")
    public record StorageStatus(
            @Schema(description = "The database file (null: in memory, nothing saved to a file yet)") String file,
            @Schema(description = "Its size in bytes (-1: none)") long size,
            @Schema(description = "When it last changed") String modified,
            @Schema(description = "A place has been chosen") boolean chosen,
            @Schema(description = "Where the place is remembered", example = "System Registry") String registry,
            @Schema(description = "Its key there (or file)") String registryKey,
            @Schema(description = "The file used from the next start, if it's different") String next,
            @Schema(description = "The suggested place for a new one") String suggested) {

        public static StorageStatus of(Map<String, Object> m) {
            return new StorageStatus((String) m.get("file"), ((Number) m.get("size")).longValue(), text(m.get("modified")),
                    Boolean.TRUE.equals(m.get("chosen")), text(m.get("registry")), text(m.get("registryKey")), (String) m.get("next"),
                    (String) m.get("suggested"));
        }
    }

    @Schema(description = "A .db file to keep the data in")
    public record NewPlace(@Schema(example = "C:\\Users\\me\\Documents\\My App\\my-app.db") String path) {
    }

    @Schema(description = "The data moved to (or opened from) a file; then where it's kept now")
    public record Moved(
            @Schema(description = "The data was copied into a new file") boolean copied,
            @Schema(description = "The file was there already (opened, not overwritten)") boolean existing,
            @Schema(description = "It takes effect after a restart") boolean restart,
            @Schema(description = "Opened now") boolean opened,
            @Schema(description = "The old file (kept), if copied") String old,
            @JsonUnwrapped StorageStatus status,
            boolean ready) {

        public static Moved of(Map<String, Object> chose, StorageStatus status, boolean ready) {
            return new Moved(Boolean.TRUE.equals(chose.get("copied")), Boolean.TRUE.equals(chose.get("existing")),
                    Boolean.TRUE.equals(chose.get("restart")), Boolean.TRUE.equals(chose.get("opened")), (String) chose.get("old"),
                    status, ready);
        }
    }

    @Schema(description = "Everything deleted: where it's kept now (in memory), and Setup again")
    public record Deleted(@JsonUnwrapped StorageStatus status, boolean ready) {
    }

    @Schema(description = "A suggested place for the data")
    public record Place(@Schema(example = "Documents") String name, String file, @Schema(description = "A file's there already") boolean exists) {

        public static Place of(Map<String, Object> m) {
            return new Place((String) m.get("name"), (String) m.get("file"), Boolean.TRUE.equals(m.get("exists")));
        }
    }

    public record Places(List<Place> places) {
    }

    @Schema(description = "A folder's subfolders and .db files (the in-app folder browser)")
    public record Folders(String dir, @Schema(description = "Its parent (null: a drive's top)") String parent, List<String> folders,
                          @Schema(description = "Its .db files") List<String> files, @Schema(description = "The drives") List<String> roots,
                          @Schema(description = "Your home folder") String home) {

        @SuppressWarnings("unchecked")
        public static Folders of(Map<String, Object> m) {
            return new Folders((String) m.get("dir"), (String) m.get("parent"), (List<String>) m.get("folders"),
                    (List<String>) m.get("files"), (List<String>) m.get("roots"), (String) m.get("home"));
        }
    }

    public record NewFolder(@Schema(description = "The new folder") String dir) {
    }

    // ---------------------------------------------------------------- the app's own settings

    @Schema(description = "One of the app's own settings, as it is now")
    public record AppSettingValue(@Schema(example = "live-refresh") String key,
                                  @Schema(description = "On | Off: true / false; one of a few: its value; any of a few: the values picked",
                                          example = "2") Object value) {
    }

    private static String text(Object o) {
        return o == null ? null : String.valueOf(o);
    }
}
