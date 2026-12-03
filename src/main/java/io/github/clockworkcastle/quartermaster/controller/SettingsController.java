package io.github.clockworkcastle.quartermaster.controller;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Controller;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;

import io.github.clockworkcastle.quartermaster.model.ApiKey;
import io.github.clockworkcastle.quartermaster.api.ApiAnswer;
import io.github.clockworkcastle.quartermaster.model.SettingsApi;
import io.github.clockworkcastle.quartermaster.model.SettingsValues;
import io.github.clockworkcastle.quartermaster.model.Theme;
import io.github.clockworkcastle.quartermaster.service.ApiKeys;
import io.github.clockworkcastle.quartermaster.service.Settings;
import io.github.clockworkcastle.quartermaster.service.SetupState;
import io.github.clockworkcastle.quartermaster.service.StorageService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.tags.Tag;


/**
 * The Setup and Settings pages, and what they read and save:
 * <pre>
 * GET  /setup, /settings                    the pages (each redirects to the other: Setup until the app is set up)
 * GET  /api/settings                        keys (for the masked boxes), theme, themes, ready, the app's own (SettingsValues)
 * POST /api/settings/keys/{name}            {"key":"..."} tried first, saved only if it works; "" removes it
 * POST /api/settings/keys/{name}/check      tries the saved key
 * POST /api/settings/theme?key=black        picks a theme
 * POST /api/settings/reset                  Reset Default Settings (keys and data stay)
 * GET  /api/settings/storage                the database file in use, its size, where it's remembered
 * POST /api/settings/storage                {"path":"..."} keep everything in this .db file
 * POST /api/settings/storage/clear          Clear Data (settings and keys stay)
 * POST /api/settings/storage/delete         Delete Local Storage (everything, then Setup again)
 * GET  /api/settings/storage/places         Setup's quick places: Documents, OneDrive
 * GET  /api/settings/storage/folders?dir=   the folder browser: a folder's folders and .db files
 * POST /api/settings/storage/folders?dir=&amp;name=   New Folder
 * </pre>
 */
@Tag(name = "Settings", description = "Setup and Settings: API keys, theme and mode, where the data is kept, and the app's own settings.")
@Controller("localAppSettingsController")
public class SettingsController {

    private final Settings settings;
    private final ApiKeys keys;
    private final StorageService storage;
    private final SetupState setup;
    private final List<SettingsValues> extras;
    private final ApplicationEventPublisher events;

    public SettingsController(Settings settings, ApiKeys keys, StorageService storage, SetupState setup,
            ObjectProvider<SettingsValues> extras, ApplicationEventPublisher events) {
        this.settings = settings;
        this.keys = keys;
        this.storage = storage;
        this.setup = setup;
        this.extras = extras.orderedStream().toList();
        this.events = events;
    }

    /** Settings; a new install (not set up yet) gets the Setup page instead. */
    @GetMapping("/settings")
    public String page() {
        return setup.ready() ? "core/settings" : "redirect:/setup";
    }

    /** Setup: a new install's steps (General, Storage, API Keys, the app's); once set up, it's Settings. */
    @GetMapping("/setup")
    public String setupPage() {
        return setup.ready() ? "redirect:/settings" : "core/setup";
    }

    @Operation(summary = "Everything Settings shows", description = "The API keys (set or not: never the keys themselves), whether the app is set up, the theme and mode, the themes to pick from, and the app's own settings (appSettings).")
    @GetMapping("/api/settings")
    @ResponseBody
    public ApiAnswer<Map<String, Object>> get() {
        // (a map: the app adds its own parts to it, SettingsValues)
        List<SettingsApi.KeyStatus> list = new ArrayList<>();
        keys.all().forEach(k -> list.add(keys.status(k.name())));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("keys", list);
        out.put("ready", setup.ready());
        out.put("keysSet", keys.allSet());
        out.put("theme", settings.theme().key());
        out.put("mode", settings.mode());
        List<Map<String, Object>> themes = new ArrayList<>();
        Theme.ALL.forEach(t -> themes.add(t.toMap()));
        out.put("themes", themes);
        extras.forEach(e -> e.addTo(out));
        return ApiAnswer.of(out);
    }

    @Operation(summary = "Save or remove an API key", description = "The key is tried first: one that doesn't work isn't saved (422 with the reason). A blank key removes it.", parameters = {@Parameter(name = "name", description = "The API, as listed in GET /api/settings keys", example = "goal-api")}, requestBody = @io.swagger.v3.oas.annotations.parameters.RequestBody(description = "The key (blank: remove it)", content = @Content(mediaType = "application/json", examples = @ExampleObject(value = "{\"key\": \"your-api-key\"}"))))
    @PostMapping("/api/settings/keys/{name}")
    @ResponseBody
    public ApiAnswer<SettingsApi.KeySaved> saveKey(@PathVariable String name, @RequestBody SettingsApi.NewKey body) {
        String key = body == null ? null : body.key();
        if (key != null && !key.isBlank()) {
            ApiKey.Check works = keys.saveChecked(name, key);   // a key that doesn't work isn't kept
            if (!works.ok()) {
                throw new ErrorResponseException(HttpStatus.UNPROCESSABLE_ENTITY,
                        ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_ENTITY,
                                "That key didn't work, so it wasn't saved: " + works.message()), null);
            }
        } else {
            keys.set(name, key);   // removed
        }
        return ApiAnswer.of(new SettingsApi.KeySaved(keys.status(name), setup.ready()));
    }

    @Operation(summary = "Check a saved API key works", description = "One cheap call to the API with the saved key: whether it works, why not, and the calls or credits left if the API says.", parameters = {@Parameter(name = "name", description = "The API", example = "odds-api")})
    @PostMapping("/api/settings/keys/{name}/check")
    @ResponseBody
    public ApiAnswer<SettingsApi.KeyCheck> checkKey(@PathVariable String name) {
        ApiKey.Check c = keys.check(name);
        return ApiAnswer.of(new SettingsApi.KeyCheck(c.ok(), c.message(), c.left()));
    }

    @Operation(summary = "Pick the theme", description = "The colour every page uses.", parameters = {@Parameter(name = "key", description = "A theme's key, from GET /api/settings themes", example = "black")})
    @PostMapping("/api/settings/theme")
    @ResponseBody
    public ApiAnswer<SettingsApi.ThemePicked> theme(@RequestParam String key) {
        settings.setTheme(key);
        return ApiAnswer.of(new SettingsApi.ThemePicked(key));
    }

    /** Light, dark or auto (as the computer is set): every page. */
    @Operation(summary = "Pick light, dark or auto", description = "Auto follows the computer's setting.", parameters = {@Parameter(name = "key", description = "light, dark or auto", example = "auto")})
    @PostMapping("/api/settings/mode")
    @ResponseBody
    public ApiAnswer<SettingsApi.ModePicked> mode(@RequestParam String key) {
        settings.setMode(key);
        return ApiAnswer.of(new SettingsApi.ModePicked(key));
    }

    /** Reset Default Settings: every setting back to its default (the API keys and data stay). */
    @Operation(summary = "Reset Default Settings", description = "Every setting back to its default. The API keys and data stay.")
    @PostMapping("/api/settings/reset")
    @ResponseBody
    public ApiAnswer<SettingsApi.Reset> reset() {
        settings.resetToDefaults();
        events.publishEvent(new SettingsReset());
        return ApiAnswer.of(new SettingsApi.Reset(true));
    }

    /** Published after Reset Default Settings: whatever keeps a setting in memory reads it again. */
    public record SettingsReset() {
    }

    // ---------------------------------------------------------------- Storage

    @Operation(summary = "Where the data is kept", description = "The database file in use, whether it exists, its size, and the suggested place for a new one.")
    @GetMapping("/api/settings/storage")
    @ResponseBody
    public ApiAnswer<SettingsApi.StorageStatus> storage() {
        return ApiAnswer.of(storage.status());
    }

    /** Keep everything in this .db file ({"path": "..."}): a new one gets a copy of the data and is used now. */
    @Operation(summary = "Keep the data in this file", description = "A .db file: a new one gets a copy of the data and is used from now on.", requestBody = @io.swagger.v3.oas.annotations.parameters.RequestBody(description = "The file's full path", content = @Content(mediaType = "application/json", examples = @ExampleObject(value = "{\"path\": \"C:\\\\Users\\\\me\\\\Documents\\\\My App\\\\my-app.db\"}"))))
    @PostMapping("/api/settings/storage")
    @ResponseBody
    public ApiAnswer<SettingsApi.Moved> moveStorage(@RequestBody SettingsApi.NewPlace body) {
        SettingsApi.Chosen chose = storage.choose(body == null ? null : body.path());
        if (chose.opened()) {
            settings.reread();   // an existing database opened now: its theme, keys... from it
            settings.saveDefaultsIfNew();
        }
        return ApiAnswer.of(SettingsApi.Moved.of(chose, storage.status(), setup.ready()));
    }

    /** Clear Data: empties the data now, but not the settings, keys or what the app keeps. */
    @Operation(summary = "Clear Data", description = "Empties the data now. Settings, API keys and what the app keeps (e.g. favourites) stay.")
    @PostMapping("/api/settings/storage/clear")
    @ResponseBody
    public ApiAnswer<SettingsApi.StorageStatus> clearData() {
        return ApiAnswer.of(storage.clear());
    }

    /** Delete Local Storage: everything goes (the page asks first); Setup again. */
    @Operation(summary = "Delete Local Storage", description = "Everything goes, settings and API keys too, and Setup starts again. The page asks first.")
    @PostMapping("/api/settings/storage/delete")
    @ResponseBody
    public ApiAnswer<SettingsApi.Deleted> deleteStorage() {
        SettingsApi.StorageStatus st = storage.delete();
        settings.reread();
        settings.saveDefaultsIfNew();   // the empty database gets the defaults
        return ApiAnswer.of(new SettingsApi.Deleted(st, setup.ready()));
    }

    /** Setup's quick places: Documents (recommended) and OneDrive (if this computer has it). */
    @Operation(summary = "Quick places for the data", description = "Setup's suggestions: Documents (recommended) and OneDrive if this computer has it.")
    @GetMapping("/api/settings/storage/places")
    @ResponseBody
    public ApiAnswer<SettingsApi.Places> storagePlaces() {
        return ApiAnswer.of(new SettingsApi.Places(storage.places()));
    }

    /** The in-app folder browser: a folder's subfolders and .db files ({@code dir} blank: home). */
    @Operation(summary = "Browse folders", description = "A folder's subfolders and .db files, for the in-app folder browser.", parameters = {@Parameter(name = "dir", description = "The folder (blank: your home folder)")})
    @GetMapping("/api/settings/storage/folders")
    @ResponseBody
    public ApiAnswer<SettingsApi.Folders> storageFolders(@RequestParam(defaultValue = "") String dir) {
        return ApiAnswer.of(storage.folders(dir));
    }

    /** The folder browser's New Folder. */
    @Operation(summary = "Make a new folder", description = "The folder browser's New Folder.")
    @PostMapping("/api/settings/storage/folders")
    @ResponseBody
    public ApiAnswer<SettingsApi.NewFolder> newStorageFolder(@RequestParam String dir, @RequestParam String name) {
        return ApiAnswer.of(new SettingsApi.NewFolder(storage.newFolder(dir, name)));
    }
}
