package io.github.clockworkcastle.quartermaster.controller;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.prefs.Preferences;

import org.assertj.core.api.Assertions;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.web.ErrorResponseException;
import org.springframework.jdbc.core.simple.JdbcClient;

import io.github.clockworkcastle.quartermaster.model.SettingsApi;
import io.github.clockworkcastle.quartermaster.model.SettingsValues;
import io.github.clockworkcastle.quartermaster.repository.Store;
import io.github.clockworkcastle.quartermaster.service.ApiKeys;
import io.github.clockworkcastle.quartermaster.service.Settings;
import io.github.clockworkcastle.quartermaster.service.SetupState;
import io.github.clockworkcastle.quartermaster.service.StorageService;
import io.github.clockworkcastle.quartermaster.support.TestApp;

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
        assertThat(controller.saveKey("goal-api", new SettingsApi.NewKey("good-key-123")).data().ready()).isTrue();
        assertThat(controller.page()).isEqualTo("core/settings");
        assertThat(controller.setupPage()).isEqualTo("redirect:/settings");
    }

    @Test
    void aKeyThatDoesntWorkIsNotSaved() {
        var r = Assertions.catchThrowableOfType(ErrorResponseException.class,
                () -> controller.saveKey("goal-api", new SettingsApi.NewKey("bad-key-9999")));
        assertThat(r.getStatusCode().value()).isEqualTo(422);   // (ApiErrors answers with its ProblemDetail)
        assertThat(r.getBody().getDetail()).contains("didn't work").contains("401");
        assertThat(keys.key("goal-api")).isEmpty();
        controller.saveKey("goal-api", new SettingsApi.NewKey("good-key-123")).data();
        SettingsApi.KeyCheck check = controller.checkKey("goal-api").data();
        assertThat(check.ok()).isTrue();
        assertThat(check.left()).isEqualTo("99");
        assertThat(controller.saveKey("goal-api", new SettingsApi.NewKey("")).data().status().set()).isFalse();   // removed
        assertThat(keys.key("goal-api")).isEmpty();
    }

    @Test
    void thePageGetsTheKeysThemesAndTheAppsOwnSettings() {
        var body = controller.get().data();
        @SuppressWarnings("unchecked")
        var keys = (List<SettingsApi.KeyStatus>) body.get("keys");
        assertThat(keys.get(0).name()).isEqualTo("goal-api");
        assertThat(body).containsEntry("theme", "black").containsEntry("sounds", true).containsEntry("ready", false);
        assertThat(body.get("themes").toString()).contains("burgundy");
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
        var moved = controller.moveStorage(new SettingsApi.NewPlace(target.toString())).data();
        assertThat(moved.copied()).isTrue();
        assertThat(moved.status().chosen()).isTrue();
        assertThat(controller.storage().data().file()).contains("app.db");
        JdbcClient db = JdbcClient.create(store.dataSource());
        db.sql("INSERT INTO refreshes VALUES ('x', '2026-01-01T00:00:00Z')").update();
        controller.clearData();
        assertThat(db.sql("SELECT 1 FROM refreshes").query(Integer.class).list()).isEmpty();
        var deleted = controller.deleteStorage().data();
        assertThat(deleted.status().chosen()).isFalse();
        assertThat(deleted.ready()).isFalse();
        assertThat(Files.exists(target)).isFalse();
        assertThat(settings.saved("theme")).as("the empty database gets the defaults").contains("black");
        assertThat(controller.storagePlaces().data().places()).extracting(SettingsApi.Place::name).contains("Documents");
        Files.createDirectories(tmp.resolve("ep/Sub"));
        assertThat(controller.storageFolders(tmp.resolve("ep").toString()).data().folders()).containsExactly("Sub");
        assertThat(controller.newStorageFolder(tmp.resolve("ep").toString(), "New").data().dir()).contains("New");
    }
}
