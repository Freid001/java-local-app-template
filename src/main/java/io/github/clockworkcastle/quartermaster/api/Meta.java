package io.github.clockworkcastle.quartermaster.api;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonInclude;

import io.github.clockworkcastle.quartermaster.steward.Steward;
import io.swagger.v3.oas.annotations.media.Schema;

/**
 * What's known about an answer's data, each part only when it applies: when it was fetched ({@code asOf}), where from
 * ({@code source}), the calls it spent and has left ({@code usage}), and why it's only part of what was asked
 * ({@code warnings}).
 * <pre>
 * Meta.none().asOf(fetchedAt).source("The Odds API").usage(Usage.of(2, 478L, null)).warn("Stopped: no credits left")
 * </pre>
 */
@Schema(description = "What's known about the data: only the parts that apply")
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record Meta(
        @Schema(description = "When the data was fetched (ISO-8601 UTC)", example = "2026-12-03T09:00:00Z") String asOf,
        @Schema(description = "Where it came from", example = "The Odds API") String source,
        Usage usage,
        @Schema(description = "Why it's only part of what was asked", example = "[\"Stopped: no credits left this month\"]")
        List<String> warnings) {

    /** Calls (or credits) this answer spent, how many are left, and when the allowance resets. */
    @Schema(description = "Calls spent and left")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Usage(@Schema(example = "2") Integer spent, @Schema(example = "478") Long left,
                        @Schema(description = "ISO-8601 UTC", example = "2027-01-01T00:00:00Z") String resetsAt) {

        public static Usage of(Integer spent, Long left, Instant resetsAt) {
            return new Usage(spent, left, resetsAt == null ? null : resetsAt.toString());
        }

        /** Steward's usage for an answer (D22). */
        public static Usage of(Steward.Usage usage) {
            return of((int) usage.spent(), usage.left(), usage.resetsAt());
        }
    }

    public Meta {
        warnings = warnings == null ? List.of() : List.copyOf(warnings);
    }

    /** Nothing known yet: add to it with asOf, source, usage and warn. */
    public static Meta none() {
        return new Meta(null, null, null, List.of());
    }

    public Meta asOf(Instant when) {
        return new Meta(when == null ? null : when.toString(), source, usage, warnings);
    }

    public Meta source(String name) {
        return new Meta(asOf, name, usage, warnings);
    }

    public Meta usage(Usage spent) {
        return new Meta(asOf, source, spent, warnings);
    }

    /** Adds a warning (a blank one is ignored). */
    public Meta warn(String warning) {
        if (warning == null || warning.isBlank()) {
            return this;
        }
        List<String> more = new ArrayList<>(warnings);
        more.add(warning);
        return new Meta(asOf, source, usage, more);
    }

    /** Nothing to say: the answer leaves meta out. */
    @JsonIgnore
    public boolean isEmpty() {
        return asOf == null && source == null && usage == null && warnings.isEmpty();
    }
}
