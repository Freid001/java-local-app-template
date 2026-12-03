package io.github.clockworkcastle.quartermaster.api;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * One page of a list as an answer's data, with Google's paging names: {@code items}, {@code totalItems},
 * {@code itemsPerPage}, {@code pageIndex} (from 1) and {@code totalPages}. Asked for with
 * {@code ?pageIndex=&itemsPerPage=}.
 */
@Schema(description = "One page of a list")
public record Page<T>(List<T> items,
                      @Schema(example = "240") long totalItems,
                      @Schema(example = "50") int itemsPerPage,
                      @Schema(description = "From 1", example = "2") int pageIndex,
                      @Schema(example = "5") int totalPages) {

    /** The most a page may hold, so one request can't ask for everything at once. */
    public static final int MAX_ITEMS_PER_PAGE = 500;

    public Page {
        items = items == null ? List.of() : List.copyOf(items);
    }

    /** Page {@code pageIndex} (from 1) of {@code all}, {@code itemsPerPage} at a time. */
    public static <T> Page<T> of(List<T> all, int pageIndex, int itemsPerPage) {
        check(pageIndex, itemsPerPage);
        int from = (int) Math.min(all.size(), (long) (pageIndex - 1) * itemsPerPage);
        int to = Math.min(all.size(), from + itemsPerPage);
        return of(all.subList(from, to), all.size(), pageIndex, itemsPerPage);
    }

    /** A page already read (e.g. with LIMIT and OFFSET), out of {@code totalItems}. */
    public static <T> Page<T> of(List<T> items, long totalItems, int pageIndex, int itemsPerPage) {
        check(pageIndex, itemsPerPage);
        int pages = (int) Math.max(1, (totalItems + itemsPerPage - 1) / itemsPerPage);
        return new Page<>(items, totalItems, itemsPerPage, pageIndex, pages);
    }

    /** The checks a page request gets: an IllegalArgumentException (400) for a page under 1 or a size out of range. */
    public static void check(int pageIndex, int itemsPerPage) {
        if (pageIndex < 1) {
            throw new IllegalArgumentException("pageIndex starts at 1");
        }
        if (itemsPerPage < 1 || itemsPerPage > MAX_ITEMS_PER_PAGE) {
            throw new IllegalArgumentException("itemsPerPage must be 1 to " + MAX_ITEMS_PER_PAGE);
        }
    }
}
