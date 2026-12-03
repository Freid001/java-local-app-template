package io.github.clockworkcastle.quartermaster.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.env.MockEnvironment;

import io.github.clockworkcastle.quartermaster.repository.Store;
import io.github.clockworkcastle.quartermaster.support.TestApp;
import io.github.clockworkcastle.quartermaster.model.SettingsDefaults;
import io.github.clockworkcastle.quartermaster.model.Theme;

class SettingsTest {

    @TempDir
    Path tmp;
    Store store;

    /** An app's settings: Sounds (on), Refresh (5 minutes), Windows (a list). */
    SettingsDefaults app = new SettingsDefaults() {
        public Map<String, String> values() {
            return Map.of("sounds", "on", "refresh", "5");
        }

        public Map<String, List<String>> lists() {
            return Map.of("windows", List.of("HT", "60"));
        }

        public void afterSaved(Settings s) {
            s.save("windows-picked", "on");
        }
    };

    @BeforeEach
    void setUp() {
        store = TestApp.store(tmp);
    }

    @AfterEach
    void close() {
        store.close();
    }

    @Test
    void aNewDatabaseGetsEveryDefaultSavedIntoIt() {
        Settings s = TestApp.settings(store, app);
        assertThat(s.saved("theme")).contains("black");
        assertThat(s.saved("sounds")).contains("on");
        assertThat(s.saved("refresh")).contains("5");
        assertThat(s.values("windows")).containsExactly("HT", "60");
        assertThat(s.saved("windows-picked")).as("the app's afterSaved").contains("on");
        assertThat(s.defaults()).containsEntry("refresh", "5").containsEntry("windows", List.of("HT", "60"));
    }

    @Test
    void theUsersOwnSettingsArentOverwrittenByTheDefaults() {
        Settings s = TestApp.settings(store, app);
        s.setOn("sounds", false);
        s.saveValues("windows", List.of());
        Settings again = TestApp.settings(store, app);   // (the next start)
        assertThat(again.isOn("sounds")).isFalse();
        assertThat(again.values("windows")).isEmpty();
    }

    @Test
    void theAppsApplicationYamlCanChangeTheDefaults() {
        MockEnvironment env = new MockEnvironment().withProperty("settings.defaults.refresh", "10")
                .withProperty("settings.defaults.sounds", "false")          // YAML's off
                .withProperty("settings.defaults.theme", "green")
                .withProperty("settings.defaults.windows[0]", "80");
        Settings s = new Settings(store, List.of(app), env);
        assertThat(s.get("refresh")).isEqualTo("10");
        assertThat(s.isOn("sounds")).isFalse();
        assertThat(s.theme().key()).isEqualTo("green");
        assertThat(s.values("windows")).containsExactly("80");
    }

    @Test
    void resetPutsEverySettingBackButKeepsTheKeys() {
        Settings s = TestApp.settings(store, app);
        s.setTheme("purple");
        s.save("refresh", "1");
        s.saveValues("windows", List.of("30"));
        s.save("key/some-api", "abcdefgh1234");
        s.resetToDefaults();
        assertThat(s.theme().key()).isEqualTo("black");
        assertThat(s.get("refresh")).isEqualTo("5");
        assertThat(s.values("windows")).containsExactly("HT", "60");
        assertThat(s.saved("key/some-api")).contains("abcdefgh1234");
    }

    @Test
    void listsKeepTheirOrderAndNoRepeats() {
        Settings s = TestApp.settings(store);
        s.saveValues("x", List.of("b", "a", "b"));
        assertThat(s.values("x")).containsExactly("b", "a");
    }

    @Test
    void modeIsLightDarkOrAutoAndStartsAuto() {
        Settings s = TestApp.settings(store);
        assertThat(s.mode()).as("as the computer is set, to start with").isEqualTo("auto");
        s.setMode("dark");
        assertThat(s.mode()).isEqualTo("dark");
        assertThat(s.saved("mode")).contains("dark");
        assertThatThrownBy(() -> s.setMode("dim")).isInstanceOf(IllegalArgumentException.class);
        assertThat(s.mode()).isEqualTo("dark");
    }

    @Test
    void onlyAThemeThereIsCanBePicked() {
        Settings s = TestApp.settings(store);
        s.setTheme("yellow");
        assertThat(s.theme().name()).isEqualTo("Sunflower");
        assertThat(s.theme().ink()).as("darker text on a light colour").isEqualTo("#7a5c00");
        assertThatThrownBy(() -> s.setTheme("pink")).isInstanceOf(IllegalArgumentException.class);
        assertThat(Theme.of("nope").key()).isEqualTo("black");
        assertThat(Theme.ALL).hasSize(7);
        assertThat(Theme.of("blue").toMap()).containsKeys("color", "hover", "rgb", "text", "textRgb", "ink", "accent");
    }

    @Test
    void anOnOffSettingIsOnUnlessSwitchedOffOrItsDefaultIsOff() {
        Settings s = new Settings(store, List.of(() -> Map.of("quiet", "off")), null);
        assertThat(s.isOn("anything")).isTrue();
        assertThat(s.isOn("quiet")).isFalse();
        s.setOn("quiet", true);
        assertThat(s.isOn("quiet")).isTrue();
    }
}
