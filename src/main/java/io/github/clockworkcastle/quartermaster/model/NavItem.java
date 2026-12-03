package io.github.clockworkcastle.quartermaster.model;

/**
 * A link in the top bar (a bean of the app's), shown once the app is set up, in order; Settings (Setup until set
 * up) is always last.
 */
public record NavItem(String label, String href, int order) {
}
