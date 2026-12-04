package io.github.clockworkcastle.quartermaster.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;

/**
 * Quartermaster makes Steward's tables with its own migrations (V2__steward.sql, V3__steward_runs.sql, D22), so together
 * they must stay the tables Steward's jar describes (steward/schema.sql). A Steward that adds to it needs a new
 * migration here.
 */
class StewardTableTest {

    @Test
    void ourMigrationsMakeStewardsTables() throws IOException {
        assertThat(statement("/db/local-app/V2__steward.sql") + " " + statement("/db/local-app/V3__steward_runs.sql"))
                .isEqualTo(statement("/steward/schema.sql"));
    }

    /** The SQL without its comments and spacing. */
    private static String statement(String resource) throws IOException {
        try (InputStream in = StewardTableTest.class.getResourceAsStream(resource)) {
            assertThat(in).as(resource).isNotNull();
            return new String(in.readAllBytes(), StandardCharsets.UTF_8).replaceAll("--[^\\n]*", "").replaceAll("\\s+", " ").trim();
        }
    }
}
