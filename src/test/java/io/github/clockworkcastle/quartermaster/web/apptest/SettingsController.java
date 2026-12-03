package io.github.clockworkcastle.quartermaster.web.apptest;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseBody;

/**
 * An app's own HomeController and SettingsController (PagesTest): the template's beans have names of their own
 * (localApp...), so an app's classes of the same names don't clash with them.
 */
@Controller
public class SettingsController {
    @GetMapping("/api/apptest/settings")
    @ResponseBody
    public String settings() {
        return "the app's own";
    }
}
