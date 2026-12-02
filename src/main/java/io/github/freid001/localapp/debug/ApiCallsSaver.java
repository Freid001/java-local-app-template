package io.github.freid001.localapp.debug;

import java.time.Instant;
import java.util.List;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import io.github.freid001.localapp.store.Store;

import jakarta.annotation.PreDestroy;

/**
 * Keeps the API Map across restarts (table api_map_links): what was saved is read back at the start, and what's noted is
 * saved every 30 seconds and when the app stops. So the map fills in over time, as the app is used, rather than
 * starting empty each time. Clear empties it. (Only paths, counts and times: no keys, queries or bodies.)
 */
@Component("localAppApiCallsSaver")
public class ApiCallsSaver {

    private static final Logger log = LoggerFactory.getLogger(ApiCallsSaver.class);
    private static final String SINCE = "api-map-since";

    private final Store store;
    private final ScheduledExecutorService timer = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread t = new Thread(r, "api-map-save");
        t.setDaemon(true);
        return t;
    });

    public ApiCallsSaver(Store store) {
        this.store = store;
        load();
        timer.scheduleWithFixedDelay(this::save, 30, 30, TimeUnit.SECONDS);
    }

    void load() {
        ApiCalls.quietly(this::read);
    }

    private void read() {
        try {
            List<ApiCalls.Saved> rows = store.query("SELECT * FROM api_map_links", rs -> new ApiCalls.Saved(rs.getString("from_node"),
                    rs.getString("to_node"), rs.getString("route"), rs.getString("type"), rs.getString("from_type"),
                    rs.getString("to_type"), rs.getLong("count"), rs.getLong("errors"), rs.getLong("total_ms"),
                    rs.getString("last_at"), rs.getInt("last_status")));
            ApiCalls.clear();
            ApiCalls.load(rows, store.refreshedAt(SINCE).orElse(null));
        } catch (RuntimeException e) {
            log.debug("API Map not read back: {}", e.getMessage());   // (no storage yet: it starts empty)
        }
    }

    /** Writes what's noted over what was saved (the counts so far, all in one go). */
    public void save() {
        ApiCalls.quietly(this::write);
    }

    private void write() {
        try {
            List<ApiCalls.Saved> rows = ApiCalls.saved();
            store.transaction(() -> {
                store.update("DELETE FROM api_map_links");
                for (ApiCalls.Saved r : rows) {
                    store.update("INSERT INTO api_map_links (from_node, to_node, route, type, from_type, to_type, count, errors, total_ms, "
                            + "last_at, last_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", r.from(), r.to(), r.route(), r.type(),
                            r.fromType(), r.toType(), r.count(), r.errors(), r.totalMs(), r.lastAt(), r.lastStatus());
                }
                store.markRefreshed(SINCE, ApiCalls.since());
            });
        } catch (RuntimeException e) {
            log.debug("API Map not saved: {}", e.getMessage());
        }
    }

    /** Clear: the saved map too. */
    public void clear() {
        ApiCalls.clear();
        save();
    }

    @PreDestroy
    void stop() {
        timer.shutdownNow();
        save();
    }
}
