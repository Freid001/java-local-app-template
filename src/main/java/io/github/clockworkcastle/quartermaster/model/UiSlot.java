package io.github.clockworkcastle.quartermaster.model;

/**
 * A piece of an app's page put into one of the template's pages (a bean of the app's): a Thymeleaf fragment
 * ({@code template :: fragment}, e.g. "betting/settings :: generalRows") in a named slot, in order. The slots:
 * <pre>
 * head           the page head of every page (scripts, styles)
 * navEnd         the right of the top bar
 * generalRows    Settings' General card and Setup's first step: rows of the table (tr) after Theme
 * settingsCards  Settings: cards after Storage (and API Keys)
 * setupSteps     Setup: a step each after the template's (title: the step's name; the fragment: its card body)
 * keysIntro      Setup's API Keys step: what the keys are for (an info block)
 * keysCard       Settings: in place of the template's API Keys card (it must have an element with id="keys")
 * clearBoxes, resetBoxes, deleteBoxes   the Clear Data / Reset / Delete pop-ups: boxes under their block
 * pageEnd        Setup and Settings: the app's scripts and pop-ups (after the template's scripts)
 * </pre>
 */
public record UiSlot(String slot, String template, String fragment, int order, String title) {

    public UiSlot(String slot, String template, String fragment, int order) {
        this(slot, template, fragment, order, null);
    }
}
