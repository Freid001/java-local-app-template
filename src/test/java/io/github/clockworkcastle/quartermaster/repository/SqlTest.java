package io.github.clockworkcastle.quartermaster.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.Test;

/** Values are stored one way (true / false as 1 / 0, times as ISO-8601 text), and a first row can be missing or null. */
class SqlTest {

    @Test
    void booleansAndTimesAreStoredTheWayStoreKeepsThem() {
        Instant when = Instant.parse("2026-12-03T18:00:00Z");
        assertThat(Sql.values(true, false, when, 7, "x", null))
                .containsExactly(1, 0, "2026-12-03T18:00:00Z", 7, "x", null);
        assertThat(Sql.values()).isEmpty();
    }

    @Test
    void theFirstRowIsEmptyWhenThereIsNoneOrItIsNull() {
        assertThat(Sql.first(List.of("a", "b"))).contains("a");
        assertThat(Sql.first(List.of())).isEmpty();
        assertThat(Sql.first(Arrays.asList((String) null))).isEmpty();
    }
}
