package io.github.clockworkcastle.quartermaster.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.json.JsonMapper;

/** The API's format as Spring's Jackson writes it (docs/api.md): data always there, meta only when it says something. */
class ApiAnswerTest {

    static final JsonMapper JSON = JsonMapper.builder().build();

    record Quota(int remaining, int used) {
    }

    @Test
    void justTheDataLeavesMetaOut() {
        assertThat(JSON.writeValueAsString(ApiAnswer.of(new Quota(481, 19))))
                .isEqualTo("{\"data\":{\"remaining\":481,\"used\":19}}");
        assertThat(JSON.writeValueAsString(ApiAnswer.of(new Quota(1, 2), Meta.none()))).doesNotContain("meta");
        assertThatThrownBy(() -> ApiAnswer.of(null)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void metaHasOnlyThePartsThatApply() {
        Meta meta = Meta.none().asOf(Instant.parse("2026-12-03T09:00:00Z")).source("The Odds API")
                .usage(Meta.Usage.of(2, 478L, null)).warn("Stopped: no credits left this month").warn(" ");
        assertThat(JSON.writeValueAsString(ApiAnswer.of(new Quota(478, 22), meta))).isEqualTo("{\"data\":{\"remaining\":478,\"used\":22},"
                + "\"meta\":{\"asOf\":\"2026-12-03T09:00:00Z\",\"source\":\"The Odds API\",\"usage\":{\"spent\":2,\"left\":478},"
                + "\"warnings\":[\"Stopped: no credits left this month\"]}}");
        assertThat(JSON.writeValueAsString(ApiAnswer.of(new Quota(1, 2), Meta.none().source("GOAL API"))))
                .endsWith("\"meta\":{\"source\":\"GOAL API\"}}");
    }

    @Test
    void aListIsInDataItemsAndAPageHasGooglesPagingNames() {
        assertThat(JSON.writeValueAsString(ApiAnswer.of(Items.of(List.of("a", "b"))))).isEqualTo("{\"data\":{\"items\":[\"a\",\"b\"]}}");
        List<Integer> all = java.util.stream.IntStream.rangeClosed(1, 240).boxed().toList();
        Page<Integer> two = Page.of(all, 2, 50);
        assertThat(two.items()).hasSize(50).startsWith(51);
        assertThat(JSON.writeValueAsString(ApiAnswer.of(two))).contains("\"totalItems\":240,\"itemsPerPage\":50,\"pageIndex\":2,\"totalPages\":5}");
        assertThat(Page.of(all, 9, 50).items()).isEmpty();                  // past the end: an empty page
        assertThat(Page.of(List.of(), 1, 50).totalPages()).isEqualTo(1);
        assertThatThrownBy(() -> Page.of(all, 0, 50)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Page.of(all, 1, 501)).isInstanceOf(IllegalArgumentException.class);
    }
}
