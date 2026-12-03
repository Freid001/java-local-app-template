package io.github.freid001.localapp.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.prefs.Preferences;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import io.github.freid001.localapp.repository.StorageLocation;
import io.github.freid001.localapp.repository.Store;
import io.github.freid001.localapp.support.TestApp;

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
        Map<String, Object> st = storage.status();
        assertThat(st.get("file")).isEqualTo(tmp.resolve("test.db").toAbsolutePath().normalize().toString());
        assertThat(st).containsEntry("chosen", false).containsEntry("registry", "System Registry").containsEntry("next", null);
        assertThat((String) st.get("registryKey")).isNotBlank();
        assertThat((long) st.get("size")).isPositive();
        assertThat((String) st.get("suggested")).endsWith("Test App" + File.separator + "test-app.db");
        storage.choose(st.get("file").toString());   // Keep it here
        assertThat(storage.chosen()).isTrue();
    }

    @Test
    void aNewFileGetsACopyOfTheDataAndIsUsedStraightAway() {
        Settings settings = TestApp.settings(store);
        settings.setTheme("purple");
        Path target = tmp.resolve("elsewhere").resolve("mine.db");

        assertThat(storage.choose(target.toString())).containsEntry("copied", true).containsEntry("restart", false);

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
        assertThat(storage.choose(other.toString())).containsEntry("copied", false).containsEntry("existing", true)
                .containsEntry("restart", true);
        assertThat(storage.status().get("next")).isEqualTo(other.toAbsolutePath().normalize().toString());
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
            assertThat(s.status()).containsEntry("file", null).containsEntry("chosen", false);
            assertThat(s.choose(old.toString())).containsEntry("opened", true).containsEntry("restart", false);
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
        Map<String, Object> docs = storage.places().get(0);
        assertThat(docs).containsEntry("name", "Documents").containsEntry("exists", false);
        assertThat((String) docs.get("file")).endsWith("Documents" + File.separator + "Test App" + File.separator + "test-app.db");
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
        Map<String, Object> f = storage.folders(dir.toString());
        assertThat(f.get("folders")).isEqualTo(List.of("Bets"));
        assertThat(f.get("files")).isEqualTo(List.of("old.db"));
        assertThat(f.get("parent")).isEqualTo(dir.toAbsolutePath().normalize().getParent().toString());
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
