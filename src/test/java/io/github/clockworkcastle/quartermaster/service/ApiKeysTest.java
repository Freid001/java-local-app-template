package io.github.clockworkcastle.quartermaster.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Path;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import io.github.clockworkcastle.quartermaster.repository.Store;
import io.github.clockworkcastle.quartermaster.model.SettingsApi;
import io.github.clockworkcastle.quartermaster.support.TestApp;
import io.github.clockworkcastle.quartermaster.model.ApiKey;

class ApiKeysTest {

    @TempDir
    Path tmp;
    Store store;
    ApiKeys keys;

    @BeforeEach
    void setUp() {
        store = TestApp.store(tmp);
        ApiKeys[] ref = new ApiKeys[1];
        keys = new ApiKeys(TestApp.settings(store), List.of(TestApp.key("odds-api", "good-key-123", ref),
                TestApp.key("goal-api", "other-key-456", ref)));
        ref[0] = keys;
    }

    @AfterEach
    void close() {
        store.close();
    }

    @Test
    void aKeyIsTriedFirstAndOnlyKeptIfItWorks() {
        assertThat(keys.saveChecked("odds-api", "bad-key-999").ok()).isFalse();
        assertThat(keys.key("odds-api")).as("not kept").isEmpty();
        keys.set("odds-api", "good-key-123");
        assertThat(keys.saveChecked("odds-api", "bad-key-999").message()).contains("401");
        assertThat(keys.key("odds-api")).as("the old one put back").isEqualTo("good-key-123");
        assertThat(keys.check("odds-api").left()).isEqualTo("99");
    }

    @Test
    void theAppIsSetUpOnceEveryKeyIsSaved() {
        assertThat(keys.allSet()).isFalse();
        keys.set("odds-api", "good-key-123");
        assertThat(keys.allSet()).isFalse();
        keys.set("goal-api", "other-key-456");
        assertThat(keys.allSet()).isTrue();
        keys.set("goal-api", " ");   // removed
        assertThat(keys.allSet()).isFalse();
        assertThat(new ApiKeys(TestApp.settings(store), List.of()).allSet()).as("an app with no keys").isTrue();
    }

    @Test
    void onlySomethingThatLooksLikeAKeyIsSaved() {
        assertThatThrownBy(() -> keys.set("odds-api", "short")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> keys.set("odds-api", "has spaces in it")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> keys.set("nope", "good-key-123")).hasMessageContaining("Unknown API");
    }

    @Test
    void thePagesGetTheKeyAndWhatTheApiIsFor() {
        keys.set("odds-api", "abcd12345678wxyz");
        SettingsApi.KeyStatus st = keys.status("odds-api");
        assertThat(st.set()).isTrue();
        assertThat(st.key()).isEqualTo("abcd12345678wxyz");
        assertThat(st.ending()).isEqualTo("wxyz");
        assertThat(st.preview()).isEqualTo("abcd…wxyz");
        assertThat(st.label()).isEqualTo("ODDS-API");
        assertThat(st.uses()).isEqualTo(List.of("Testing"));
        assertThat(st.checkCost()).isEqualTo("free: nothing used");
        assertThat(keys.status("goal-api").set()).isFalse();
        assertThat(keys.status("goal-api").preview()).isNull();
    }

    @Test
    void aCheckThatThrowsCountsAsNotWorking() {
        ApiKey broken = new ApiKey() {
            public String name() { return "x"; }
            public String label() { return "X"; }
            public String getKeyUrl() { return "https://x"; }
            public Check check() { throw new IllegalStateException("down"); }
        };
        ApiKeys k = new ApiKeys(TestApp.settings(store), List.of(broken));
        assertThat(k.saveChecked("x", "abcdefgh1234")).isEqualTo(ApiKey.Check.fails("down"));
        assertThat(k.key("x")).isEmpty();
    }

    @Test
    void aNewKeyIsUsedAtOnceWithNoRestart() {
        keys.set("odds-api", "first-key-1234");
        assertThat(keys.key("odds-api")).isEqualTo("first-key-1234");
        keys.set("odds-api", "second-key-5678");   // e.g. pasted into Settings while the app runs
        assertThat(keys.key("odds-api")).as("read on each use, not kept from the start").isEqualTo("second-key-5678");
    }
}
