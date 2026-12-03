package io.github.clockworkcastle.quartermaster.api;

import com.fasterxml.jackson.annotation.JsonInclude;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Every successful {@code /api} answer: {@code {"data": {...}, "meta": {...}}} (decision D21, docs/api.md).
 * {@code data} is always an object: a record, or {@link Items} / {@link Page} for a list. {@code meta} is left out when
 * there's nothing to say. Errors aren't answers: they're Problem Details. The {@code Api-Answer: 1} header marks it
 * (ApiAnswerHeader), so the kit's {@code App.getJson} hands the page {@code data}.
 * <pre>
 * public ApiAnswer&lt;Quota&gt; quota() { return ApiAnswer.of(new Quota(481, 19)); }
 * </pre>
 */
@Schema(description = "An answer: the data, and what's known about it (meta, if anything)")
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiAnswer<T>(
        @Schema(description = "The answer: always an object (a list is in data.items)") T data,
        @Schema(description = "When the data was fetched, where from, calls spent, warnings: only what applies") Meta meta) {

    public ApiAnswer {
        if (data == null) {
            throw new IllegalArgumentException("An answer needs its data (an empty list is Items.of(List.of()))");
        }
        meta = meta == null || meta.isEmpty() ? null : meta;
    }

    /** Just the data. */
    public static <T> ApiAnswer<T> of(T data) {
        return new ApiAnswer<>(data, null);
    }

    /** The data and what's known about it. */
    public static <T> ApiAnswer<T> of(T data, Meta meta) {
        return new ApiAnswer<>(data, meta);
    }
}
