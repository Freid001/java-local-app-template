package io.github.clockworkcastle.quartermaster.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;

/**
 * Quartermaster makes Steward's table with its own migration (V2__steward.sql, D22), so it must stay the table Steward's
 * jar describes (steward/schema.sql): the same columns. A Steward that adds one needs a new migration here.
 */
class StewardTableTest {

    @Test
    void ourMigrationMakesStewardsTable() throws IOException {
        assertThat(statement("/db/local-app/V2__steward.sql")).isEqualTo(statement("/steward/schema.sql"));
    }

    /** The SQL without its comments and spacing. */
    private static String statement(String resource) throws IOException {
        try (InputStream in = StewardTableTest.class.getResourceAsStream(resource)) {
            assertThat(in).as(resource).isNotNull();
            return new String(in.readAllBytes(), StandardCharsets.UTF_8).replaceAll("--[^\\n]*", "").replaceAll("\\s+", " ").trim();
        }
    }
}
