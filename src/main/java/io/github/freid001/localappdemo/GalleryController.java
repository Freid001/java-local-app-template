package io.github.freid001.localappdemo;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Components (/components): every building block of the UI kit, live, in the theme picked. Only in the template's demo
 * app (this package isn't part of what apps use), so the apps built on it don't show it.
 */
@Controller
public class GalleryController {

    @GetMapping("/components")
    public String gallery() {
        return "demo/gallery";
    }
}
