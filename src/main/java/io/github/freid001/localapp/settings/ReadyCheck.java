package io.github.freid001.localapp.settings;

/**
 * Something else the app needs before it's set up (a bean of the app's): until every one is ready (and storage is
 * chosen and every API key saved) the app's pages go to Setup.
 */
public interface ReadyCheck {
    boolean ready();
}
