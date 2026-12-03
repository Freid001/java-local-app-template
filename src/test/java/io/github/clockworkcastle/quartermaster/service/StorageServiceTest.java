package io.github.clockworkcastle.quartermaster.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.prefs.Preferences;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import io.github.clockworkcastle.quartermaster.repository.StorageLocation;
import io.github.clockworkcastle.quartermaster.model.SettingsApi;
import io.github.clockworkcastle.quartermaster.repository.Store;
import io.github.clockworkcastle.quartermaster.support.TestApp;

class StorageServiceTest {

    @TempDir
    Path tmp;
    Store store;
    Preferences prefs;
    StorageLocation location;
    StorageService storage;

    @BeforeEach
    void setUp() {
        store = TestApp.store(tmp);
        prefs = TestApp.prefs();
        location = TestApp.location(prefs);
        storage = new StorageService(store, location, TestApp.APP);
    }

    @AfterEach
    void stop() throws Exception {
        store.close();
        prefs.removeNode();
    }

    @Test
    void nothingIsChosenAtFirst() {
        SettingsApi.StorageStatus st = storage.status();
        assertThat(st.file()).isEqualTo(tmp.resolve("test.db").toAbsolutePath().normalize().toString());
        assertThat(st.chosen()).isFalse();
        assertThat(st.registry()).isEqualTo("System Registry");
        assertThat(st.next()).isNull();
        assertThat(st.registryKey()).isNotBlank();
        assertThat(st.size()).isPositive();
        assertThat(st.suggested()).endsWith("Test App" + File.separator + "test-app.db");
        storage.choose(st.file());   // Keep it here
        assertThat(storage.chosen()).isTrue();
    }

    @Test
    void aNewFileGetsACopyOfTheDataAndIsUsedStraightAway() {
        Settings settings = TestApp.settings(store);
        settings.setTheme("purple");
        Path target = tmp.resolve("elsewhere").resolve("mine.db");

        SettingsApi.Chosen moved = storage.choose(target.toString());
        assertThat(moved.copied()).isTrue();
        assertThat(moved.restart()).isFalse();

        assertThat(store.file()).isEqualTo(target);   // carrying on in the new file
        settings.setTheme("yellow");
        try (Store copy = new Store(target)) {
            assertThat(TestApp.settings(copy).theme().key()).isEqualTo("yellow");
        }
        try (Store old = new Store(tmp.resolve("test.db"))) {   // the old file is kept as it was
            assertThat(TestApp.settings(old).theme().key()).isEqualTo("purple");
        }
        assertThat(location.saved()).isEqualTo(target.toString());
    }

    @Test
    void anExistingDatabaseIsUsedAsItIsFromTheNextStart() {
        Path other = tmp.resolve("other.db");
        try (Store s = new Store(other)) {
            TestApp.settings(s).setTheme("yellow");
        }
        SettingsApi.Chosen picked = storage.choose(other.toString());
        assertThat(picked.copied()).isFalse();
        assertThat(picked.existing()).isTrue();
        assertThat(picked.restart()).isTrue();
        assertThat(storage.status().next()).isEqualTo(other.toAbsolutePath().normalize().toString());
        try (Store s = new Store(other)) {   // not overwritten
            assertThat(TestApp.settings(s).theme().key()).isEqualTo("yellow");
        }
    }

    @Test
    void aNewInstallKeepsEverythingInMemoryThenAnExistingDatabaseIsOpenedAtOnce() {
        Path old = tmp.resolve("old/existing.db");
        try (Store before = new Store(old)) {
            TestApp.settings(before).setTheme("purple");
        }
        try (Store memory = new Store((Path) null)) {
            StorageService s = new StorageService(memory, location, TestApp.APP);
            assertThat(s.status().file()).isNull();
            assertThat(s.status().chosen()).isFalse();
            SettingsApi.Chosen opened = s.choose(old.toString());
            assertThat(opened.opened()).isTrue();
            assertThat(opened.restart()).isFalse();
            assertThat(memory.file()).isEqualTo(old.toAbsolutePath().normalize());
            assertThat(TestApp.settings(memory).theme().key()).isEqualTo("purple");
        }
    }

    @Test
    void deletingIsABlankRestart() {
        Settings settings = TestApp.settings(store);
        settings.setTheme("purple");
        storage.choose(store.file().toString());
        Path file = store.file();

        storage.delete();

        assertThat(Files.exists(file)).as("the file's gone").isFalse();
        assertThat(storage.chosen()).as("Setup asks again").isFalse();
        assertThat(store.file()).as("in memory, like a new install").isNull();
        settings.reread();
        assertThat(settings.theme().key()).isEqualTo("black");
    }

    @Test
    void onlyADatabaseFilePathIsTaken() {
        assertThatThrownBy(() -> storage.choose(tmp.resolve("notes.txt").toString())).hasMessageContaining(".db");
        assertThatThrownBy(() -> storage.choose(tmp.toString())).hasMessageContaining("folder").hasMessageContaining("test-app.db");
        assertThatThrownBy(() -> storage.choose(" ")).isInstanceOf(IllegalArgumentException.class);
        assertThat(location.saved()).isNull();
        assertThat(StorageService.withDb("C:/x/data")).isEqualTo("C:/x/data.db");
        assertThat(StorageService.withDb("C:/x/data.sqlite")).isEqualTo("C:/x/data.sqlite");
    }

    @Test
    void thePlacesAreTheAppsFolderInDocumentsAndOneDrivesDocuments() throws Exception {
        SettingsApi.Place docs = storage.places().get(0);
        assertThat(docs.name()).isEqualTo("Documents");
        assertThat(docs.exists()).isFalse();
        assertThat(docs.file()).endsWith("Documents" + File.separator + "Test App" + File.separator + "test-app.db");
        Path od = tmp.resolve("OneDrive");
        Files.createDirectories(od);
        assertThat(StorageService.oneDriveBase(od)).isEqualTo(od);
        Files.createDirectories(od.resolve("Documents"));
        assertThat(StorageService.oneDriveBase(od)).isEqualTo(od.resolve("Documents"));
    }

    @Test
    void theFolderBrowserListsFoldersAndDbFilesAndMakesNewFolders() throws Exception {
        Path dir = tmp.resolve("browse");
        Files.createDirectories(dir.resolve("Bets"));
        Files.createDirectories(dir.resolve(".hidden"));
        Files.writeString(dir.resolve("old.db"), "");
        Files.writeString(dir.resolve("notes.txt"), "");
        SettingsApi.Folders f = storage.folders(dir.toString());
        assertThat(f.folders()).isEqualTo(List.of("Bets"));
        assertThat(f.files()).isEqualTo(List.of("old.db"));
        assertThat(f.parent()).isEqualTo(dir.toAbsolutePath().normalize().getParent().toString());
        assertThat(storage.newFolder(dir.toString(), "Mine")).endsWith("Mine");
        assertThat(Files.isDirectory(dir.resolve("Mine"))).isTrue();
        assertThatThrownBy(() -> storage.newFolder(dir.toString(), "a/b")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> storage.folders(dir.resolve("nope").toString())).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void theAppIsSetUpOnceStorageIsChosenEveryKeySavedAndEveryCheckReady() {
        ApiKeys[] ref = new ApiKeys[1];
        Settings settings = TestApp.settings(store);
        ApiKeys keys = new ApiKeys(settings, List.of(TestApp.key("x-api", "abcdefgh1234", ref)));
        ref[0] = keys;
        boolean[] extra = {false};
        SetupState setup = new SetupState(storage, keys, List.of(() -> extra[0]));
        keys.set("x-api", "abcdefgh1234");
        assertThat(setup.ready()).as("storage first").isFalse();
        storage.choose(store.file().toString());
        assertThat(setup.ready()).as("the app's own check").isFalse();
        extra[0] = true;
        assertThat(setup.ready()).isTrue();
    }
}
