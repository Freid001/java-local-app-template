package io.github.clockworkcastle.quartermaster.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * The settings tables (the template's own repository: an example of how an app writes its): settings (one value
 * each) and setting_values (a list's values, in order). Its calls are traced by name, e.g.
 * {@code SettingsRepository.value (0.2 ms)} (RepositorySupport).
 */
@Repository
public class SettingsRepository {

    private final JdbcClient db;

    public SettingsRepository(JdbcClient db) {
        this.db = db;
    }

    /** A setting's saved value (blank counts as none). */
    public Optional<String> value(String name) {
        return db.sql("SELECT value FROM settings WHERE name = ?").param(name).query(String.class).optional()
                .filter(v -> !v.isBlank());
    }

    public void save(String name, String value) {
        db.sql("INSERT OR REPLACE INTO settings (name, value) VALUES (?, ?)").params(name, value).update();
    }

    public void remove(String name) {
        db.sql("DELETE FROM settings WHERE name = ?").param(name).update();
    }

    /** Every setting but the API keys (key/...) and the lists: Reset Default Settings. */
    public void removeAllButKeys() {
        db.sql("DELETE FROM settings WHERE name NOT LIKE 'key/%'").update();
        db.sql("DELETE FROM setting_values").update();
    }

    /** A list setting's values, in order. */
    public List<String> values(String setting) {
        return db.sql("SELECT value FROM setting_values WHERE setting = ? ORDER BY position").param(setting)
                .query(String.class).list();
    }

    /** Replaces a list setting's values (run it in a transaction: Settings does). */
    public void saveValues(String setting, List<String> values) {
        db.sql("DELETE FROM setting_values WHERE setting = ?").param(setting).update();
        int i = 0;
        for (String v : values) {
            db.sql("INSERT INTO setting_values (setting, position, value) VALUES (?, ?, ?)").params(setting, i++, v).update();
        }
    }

    public boolean hasValues(String setting) {
        return db.sql("SELECT 1 FROM setting_values WHERE setting = ? LIMIT 1").param(setting).query(Integer.class)
                .optional().isPresent();
    }
}
