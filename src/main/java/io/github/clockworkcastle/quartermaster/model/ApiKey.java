package io.github.clockworkcastle.quartermaster.model;

import java.util.List;

/**
 * An outside API the app needs a key for (a bean of the app's). Setup gets an API Keys step and Settings an API Keys
 * card; the app counts as set up once every key is saved. The key is read with {@code apiKeys.key(name())}.
 */
public interface ApiKey {

    /** Its id, e.g. "odds-api" (the setting key/odds-api). */
    String name();

    /** Its name on the page, e.g. "The Odds API". */
    String label();

    /** Where to get or manage a key (the ⓘ pop-up's Request API Key). */
    String getKeyUrl();

    /** The ⓘ pop-up's Used for. */
    default List<String> uses() {
        return List.of();
    }

    /** The ⓘ pop-up's Plans. */
    default List<String> plans() {
        return List.of();
    }

    /** The ⓘ pop-up's See the plans link (none: no link). */
    default String plansUrl() {
        return null;
    }

    /** What checking a key costs, for Save's tooltip, e.g. "1 call" (default: free). */
    default String checkCost() {
        return "free: nothing used";
    }

    /**
     * Tries the key now saved (Save saves it, checks it, and puts the old one back if it doesn't work). Throw, or
     * return ok false, if it doesn't work.
     */
    Check check();

    /** A check's answer: ok, a message, and the calls left (if the API says). */
    record Check(boolean ok, String message, String left) {
        public static Check works(String left) {
            return new Check(true, "Key works.", left);
        }

        public static Check fails(String message) {
            return new Check(false, message, null);
        }
    }
}
