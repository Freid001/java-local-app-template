package io.github.freid001.localappdemo;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.web.bind.annotation.GetMapping;

import io.github.freid001.localapp.LocalAppAutoConfiguration;
import io.github.freid001.localapp.web.NavItem;

/** The demo app's Templates page: where it is, its menu link, that the demo opens at it, and that other apps never get it. */
class TemplatesTest {

    @Test
    void theTemplatesPageIsAt_templates_inTheMenu_andTheDemoOpensAtIt() throws Exception {
        assertThat(TemplatesController.class.getMethod("templates").getAnnotation(GetMapping.class).value()).containsExactly("/templates");
        assertThat(new TemplatesController().templates()).isEqualTo("demo/templates");
        assertThat(TemplatesController.class.getMethod("components").getAnnotation(GetMapping.class).value()).containsExactly("/components");
        assertThat(new TemplatesController().components()).isEqualTo("demo/components");
        assertThat(new DemoApplication().componentsLink()).isEqualTo(new NavItem("Components", "/components", 20));
        NavItem link = new DemoApplication().templatesLink();
        assertThat(link.label()).isEqualTo("Templates");
        assertThat(link.href()).isEqualTo("/templates");
        assertThat(DemoApplication.SETTINGS).containsEntry("local-app.home", "/components").containsEntry("server.port", 8600);
    }

    @Test
    void itsPageAndScriptAreThere() throws IOException {
        assertThat(read("templates/demo/components.html")).contains("id=\"components\"").contains("/demo/templates.js")
                .contains("core/parts :: folderPickerModal").contains("/core/js/folder-picker.js");   // (Inputs › Folder Picker)
        String page = read("templates/demo/templates.html");
        assertThat(page).contains("id=\"templates\"").contains("/demo/templates.js").contains("core/fragments :: navbar");
        assertThat(read("static/demo/templates.js")).contains("'Components' : 'Templates'");
        // the card and footer templates: in the parent, on every page (so a child app's pages have them too)
        assertThat(read("templates/core/fragments.html")).contains("/core/js/cards.js");
        assertThat(read("static/core/js/cards.js")).contains("window.Cards").contains("window.Footers");
    }

    @Test
    void appsBuiltOnTheTemplateNeverGetTheTemplatesPage() {
        // the template scans its own package only: the demo's (io.github.freid001.localappdemo) is not inside it
        String[] scanned = LocalAppAutoConfiguration.class.getAnnotation(ComponentScan.class).basePackages();
        assertThat(scanned).containsExactly("io.github.freid001.localapp");
        assertThat(TemplatesController.class.getPackageName()).doesNotStartWith(scanned[0] + ".");
    }

    private static String read(String path) throws IOException {
        try (InputStream in = TemplatesTest.class.getClassLoader().getResourceAsStream(path)) {
            assertThat(in).as(path).isNotNull();
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
