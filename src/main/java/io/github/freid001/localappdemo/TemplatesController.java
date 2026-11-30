package io.github.freid001.localappdemo;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Components (/components: the small pieces) and Templates (/templates: what's built from them), live in the theme
 * picked, each with its code. Only in the template's demo app (this package isn't part of what apps use), so the apps
 * built on it don't show them.
 */
@Controller
public class TemplatesController {

    @GetMapping("/components")
    public String components() {
        return "demo/components";
    }

    @GetMapping("/templates")
    public String templates() {
        return "demo/templates";
    }
}
