package io.github.clockworkcastle.quartermaster.api;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** A list as an answer's data: {@code {"items": [...]}} (data is always an object, so more can sit beside the list). */
@Schema(description = "A list")
public record Items<T>(List<T> items) {

    public Items {
        items = items == null ? List.of() : List.copyOf(items);
    }

    public static <T> Items<T> of(List<T> items) {
        return new Items<>(items);
    }
}
