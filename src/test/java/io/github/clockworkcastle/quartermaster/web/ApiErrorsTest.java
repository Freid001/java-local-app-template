package io.github.clockworkcastle.quartermaster.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.ProblemDetail;

/** Errors are ProblemDetail with the message only: no stack trace, exception name or anything else. */
class ApiErrorsTest {

    @Test
    void anErrorCarriesItsMessageAndNothingElse() {
        ApiErrors errors = new ApiErrors();
        ProblemDetail bad = errors.badRequest(new IllegalArgumentException("Invalid id: ../x"));
        assertThat(bad.getStatus()).isEqualTo(400);
        assertThat(bad.getDetail()).isEqualTo("Invalid id: ../x");
        assertThat(bad.getProperties()).as("no stack trace or exception added").isNullOrEmpty();
        ProblemDetail down = errors.unavailable(new IllegalStateException("GOAL API 500: down"));
        assertThat(down.getStatus()).isEqualTo(503);
        assertThat(down.getDetail()).isEqualTo("GOAL API 500: down").doesNotContain("IllegalStateException").doesNotContain("at io.");
    }
}
