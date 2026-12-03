package io.github.clockworkcastle.quartermaster.controller;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * The template's own Components (/ui/components: the small pieces) and Templates (/ui/templates: what's built from
 * them) pages, live in the theme picked, each with its code. In every app built on the template, but not in its menu:
 * reached from Settings → Debugging → Template Overlay (and its labels, which open the example they name). A debug
 * tool: with local-app.debug.tools: false (a deployed app) these pages aren't there at all.
 */
@Controller
@ConditionalOnProperty(name = "local-app.debug.tools", havingValue = "true", matchIfMissing = true)
public class GalleryController {

    public static final String COMPONENTS = "/ui/components";
    public static final String TEMPLATES = "/ui/templates";

    @GetMapping(COMPONENTS)
    public String components() {
        return "core/components";
    }

    @GetMapping(TEMPLATES)
    public String templates() {
        return "core/templates";
    }
}
