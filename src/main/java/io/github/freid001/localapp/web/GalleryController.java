package io.github.freid001.localapp.web;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * The template's own Components (/ui/components: the small pieces) and Templates (/ui/templates: what's built from
 * them) pages, live in the theme picked, each with its code. In every app built on the template, but not in its menu:
 * reached from Settings → General → Template Overlay (and its labels, which open the example they name).
 */
@Controller
public class GalleryController {

    public static final String COMPONENTS = "/ui/components";
    public static final String TEMPLATES = "/ui/templates";
    /** The API Map: which page asks which endpoint, and which external API each calls (Settings → Debugging). */
    public static final String API_MAP = "/ui/api-map";

    @GetMapping(COMPONENTS)
    public String components() {
        return "core/components";
    }

    @GetMapping(TEMPLATES)
    public String templates() {
        return "core/templates";
    }

    @GetMapping(API_MAP)
    public String apiMap() {
        return "core/api-map";
    }
}
