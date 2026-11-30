package io.github.freid001.localapp.settings;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.prefs.Preferences;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.support.StaticListableBeanFactory;

import io.github.freid001.localapp.store.Store;
import io.github.freid001.localapp.support.TestApp;

class SettingsControllerTest {

    @TempDir
    Path tmp;
    Store store;
    Preferences prefs;
    Settings settings;
    ApiKeys keys;
    StorageService storage;
    SettingsController controller;
    List<Object> events = new ArrayList<>();

    @BeforeEach
    void setUp() {
        store = TestApp.store(tmp);
        prefs = TestApp.prefs();
        settings = TestApp.settings(store);
        ApiKeys[] ref = new ApiKeys[1];
        keys = new ApiKeys(settings, List.of(TestApp.key("goal-api", "good-key-123", ref)));
        ref[0] = keys;
        storage = new StorageService(store, TestApp.location(prefs), TestApp.APP);
        SettingsValues app = out -> out.put("sounds", true);
        StaticListableBeanFactory beans = new StaticListableBeanFactory();
        beans.addBean("app", app);
        controller = new SettingsController(settings, keys, storage, new SetupState(storage, keys, List.of()),
                beans.getBeanProvider(SettingsValues.class), events::add);
    }

    @AfterEach
    void close() throws Exception {
        store.close();
        prefs.removeNode();
    }

    @Test
    void aNewInstallGetsSetupAndOnceSetUpItsSettings() {
        assertThat(controller.page()).isEqualTo("redirect:/setup");
        assertThat(controller.setupPage()).isEqualTo("core/setup");
        storage.choose(store.file().toString());
        assertThat(controller.saveKey("goal-api", "{\"key\":\"good-key-123\"}").getBody()).contains("\"ready\":true");
        assertThat(controller.page()).isEqualTo("core/settings");
        assertThat(controller.setupPage()).isEqualTo("redirect:/settings");
    }

    @Test
    void aKeyThatDoesntWorkIsNotSaved() {
        var r = controller.saveKey("goal-api", "{\"key\":\"bad-key-9999\"}");
        assertThat(r.getStatusCode().value()).isEqualTo(422);
        assertThat(r.getBody()).contains("didn't work").contains("401");
        assertThat(keys.key("goal-api")).isEmpty();
        controller.saveKey("goal-api", "{\"key\":\"good-key-123\"}");
        assertThat(controller.checkKey("goal-api").getBody()).contains("\"ok\":true").contains("\"left\":\"99\"");
        controller.saveKey("goal-api", "{\"key\":\"\"}");   // removed
        assertThat(keys.key("goal-api")).isEmpty();
    }

    @Test
    void thePageGetsTheKeysThemesAndTheAppsOwnSettings() {
        String body = controller.get().getBody();
        assertThat(body).contains("\"keys\":[{\"name\":\"goal-api\"").contains("\"theme\":\"black\"")
                .contains("\"key\":\"burgundy\"").contains("\"sounds\":true").contains("\"ready\":false");
    }

    @Test
    void themeAndResetAreSaved() {
        controller.theme("green");
        assertThat(settings.theme().key()).isEqualTo("green");
        controller.reset();
        assertThat(settings.theme().key()).isEqualTo("black");
        assertThat(events).containsExactly(new SettingsController.SettingsReset());
    }

    @Test
    void storageCanBeMovedClearedAndDeleted() throws Exception {
        Path target = tmp.resolve("moved/app.db");
        assertThat(controller.moveStorage("{\"path\":\"" + target.toString().replace("\\", "\\\\") + "\"}").getBody())
                .contains("\"copied\":true").contains("\"chosen\":true");
        assertThat(controller.storage().getBody()).contains("app.db");
        store.update("INSERT INTO refreshes VALUES ('x', '2026-01-01T00:00:00Z')");
        controller.clearData();
        assertThat(store.query("SELECT 1 FROM refreshes", rs -> 1)).isEmpty();
        assertThat(controller.deleteStorage().getBody()).contains("\"chosen\":false").contains("\"ready\":false");
        assertThat(Files.exists(target)).isFalse();
        assertThat(settings.saved("theme")).as("the empty database gets the defaults").contains("black");
        assertThat(controller.storagePlaces().getBody()).contains("\"name\":\"Documents\"");
        Files.createDirectories(tmp.resolve("ep/Sub"));
        assertThat(controller.storageFolders(tmp.resolve("ep").toString()).getBody()).contains("\"folders\":[\"Sub\"]");
        assertThat(controller.newStorageFolder(tmp.resolve("ep").toString(), "New").getBody()).contains("New");
    }
}
