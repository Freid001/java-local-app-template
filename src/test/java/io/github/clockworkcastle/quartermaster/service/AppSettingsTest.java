package io.github.clockworkcastle.quartermaster.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import io.github.clockworkcastle.quartermaster.repository.Store;
import io.github.clockworkcastle.quartermaster.support.TestApp;
import io.github.clockworkcastle.quartermaster.model.AppSetting;

/** Declared settings (AppSetting): one line each, and the template saves, serves, resets and checks them. */
class AppSettingsTest {

    @TempDir
    Path tmp;
    Store store;
    Settings settings;
    AppSettings app;

    final List<AppSetting> declared = List.of(
            AppSetting.onOff("sounds", "Sounds", true, "Plays a sound."),
            AppSetting.choice("refresh", "Refresh", "5", null, "1", "1'", "5", "5'", "0", "Off").order(10),
            AppSetting.many("days", "Days", List.of("mon", "wed"), null, "mon", "Mon", "tue", "Tue", "wed", "Wed").placed());

    @BeforeEach
    void setUp() {
        store = TestApp.store(tmp);
        settings = TestApp.settings(store, new AppSettings.Defaults(declared));
        app = new AppSettings(settings, declared);
    }

    @AfterEach
    void close() {
        store.close();
    }

    @Test
    void theirDefaultsAreSavedIntoANewDatabase() {
        assertThat(app.isOn("sounds")).isTrue();
        assertThat(app.choice("refresh")).isEqualTo("5");
        assertThat(app.many("days")).containsExactly("mon", "wed");
        assertThat(settings.saved("refresh")).contains("5");
    }

    @Test
    void changesAreSavedAndResetDefaultSettingsPutsThemBack() {
        app.set("sounds", "false");
        app.set("refresh", "0");
        app.set("days", "wed,tue");
        assertThat(app.isOn("sounds")).isFalse();
        assertThat(app.choice("refresh")).isEqualTo("0");
        assertThat(app.many("days")).as("in the options' order").containsExactly("tue", "wed");
        settings.resetToDefaults();
        assertThat(app.isOn("sounds")).isTrue();
        assertThat(app.choice("refresh")).isEqualTo("5");
        assertThat(app.many("days")).containsExactly("mon", "wed");
    }

    @Test
    void noneIsAChoiceForMany() {
        app.set("days", "");
        assertThat(app.many("days")).isEmpty();
    }

    @Test
    void onlyItsOptionsAreSaved() {
        assertThatThrownBy(() -> app.set("refresh", "3")).hasMessageContaining("Refresh can't be 3");
        assertThatThrownBy(() -> app.set("sounds", "maybe")).hasMessageContaining("On or Off");
        assertThatThrownBy(() -> app.set("days", "sun")).hasMessageContaining("can't include sun");
        assertThatThrownBy(() -> app.set("nope", "on")).hasMessageContaining("No setting nope");
        assertThatThrownBy(() -> AppSetting.onOff("Bad Key", "x", true, null)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void aBadSavedChoiceReadsAsItsDefault() {
        settings.save("refresh", "7");
        assertThat(app.choice("refresh")).isEqualTo("5");
    }

    @Test
    void theGeneralCardHasTheUnplacedOnesInOrder() {
        assertThat(app.general()).extracting(AppSetting::key).containsExactly("refresh", "sounds");
    }

    @Test
    void getApiSettingsHasEachWithItsValue() {
        Map<String, Object> out = new LinkedHashMap<>();
        app.addTo(out);
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> list = (List<Map<String, Object>>) out.get("appSettings");
        assertThat(list).hasSize(3);
        assertThat(list.get(0)).containsEntry("key", "sounds").containsEntry("kind", "ON_OFF").containsEntry("value", true);
        assertThat(list.get(1)).containsEntry("value", "5").containsEntry("options", List.of(List.of("1", "1'"), List.of("5", "5'"), List.of("0", "Off")));
        assertThat(list.get(2)).containsEntry("value", List.of("mon", "wed")).containsEntry("general", false);
    }

    @Test
    void aChangeIsAnnouncedSoWhateverKeepsItInMemoryCanUpdate() {
        List<Object> heard = new java.util.ArrayList<>();
        app.setEvents(heard::add);
        app.change("refresh", "1");
        assertThat(heard).containsExactly(new AppSettings.Changed("refresh"));
        assertThat(app.choice("refresh")).isEqualTo("1");
    }
}
