package io.github.clockworkcastle.quartermaster.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

import io.github.clockworkcastle.quartermaster.AppInfo;
import io.github.clockworkcastle.quartermaster.service.SetupState;

/** "/": the app's home (local-app.home) once set up, else Setup. "/home": the template's own home page. */
@Controller("localAppHomeController")
public class HomeController {

    private final AppInfo app;
    private final SetupState setup;

    public HomeController(AppInfo app, SetupState setup) {
        this.app = app;
        this.setup = setup;
    }

    @GetMapping("/")
    public String index() {
        return setup.ready() ? "redirect:" + app.home() : "redirect:/setup";
    }

    @GetMapping("/home")
    public String home() {
        return "core/home";
    }
}
