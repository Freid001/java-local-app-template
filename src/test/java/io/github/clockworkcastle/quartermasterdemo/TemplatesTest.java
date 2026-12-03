package io.github.clockworkcastle.quartermasterdemo;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.web.bind.annotation.GetMapping;

import io.github.clockworkcastle.quartermaster.LocalAppAutoConfiguration;
import io.github.clockworkcastle.quartermaster.controller.GalleryController;
import io.github.clockworkcastle.quartermaster.model.NavItem;

/**
 * The Templates and Components pages: the template's own (in every app built on it, hidden: not in its menu, reached
 * from Settings → Template Overlay), and in the demo app's menu, which opens at Components.
 */
class TemplatesTest {

    @Test
    void thePagesAreTheTemplates_at_ui_andTheDemoHasThemInItsMenu() throws Exception {
        assertThat(GalleryController.class.getMethod("templates").getAnnotation(GetMapping.class).value()).containsExactly("/ui/templates");
        assertThat(new GalleryController().templates()).isEqualTo("core/templates");
        assertThat(GalleryController.class.getMethod("components").getAnnotation(GetMapping.class).value()).containsExactly("/ui/components");
        assertThat(new GalleryController().components()).isEqualTo("core/components");
        // the template's own package: every app built on it has them
        String[] scanned = LocalAppAutoConfiguration.class.getAnnotation(ComponentScan.class).basePackages();
        assertThat(GalleryController.class.getPackageName()).startsWith(scanned[0] + ".");
        assertThat(new DemoApplication().componentsLink()).isEqualTo(new NavItem("Components", "/ui/components", 20));
        NavItem link = new DemoApplication().templatesLink();
        assertThat(link.label()).isEqualTo("Templates");
        assertThat(link.href()).isEqualTo("/ui/templates");
        assertThat(DemoApplication.SETTINGS).containsEntry("local-app.home", "/ui/components").containsEntry("server.port", 8600);
    }

    @Test
    void itsPagesAndScriptAreThere_andSettingsLinksToThem() throws IOException {
        assertThat(read("templates/core/components.html")).contains("id=\"components\"").contains("/core/js/gallery.js")
                .contains("core/parts :: folderPickerModal").contains("/core/js/folder-picker.js");   // (Inputs › Folder Picker)
        String page = read("templates/core/templates.html");
        assertThat(page).contains("id=\"templates\"").contains("/core/js/gallery.js").contains("core/fragments :: navbar");
        assertThat(read("static/core/js/gallery.js")).contains("'Components' : 'Templates'");
        // the card and footer templates: in the parent, on every page (so a child app's pages have them too)
        assertThat(read("templates/core/fragments.html")).contains("/core/js/cards.js");
        assertThat(read("static/core/js/cards.js")).contains("window.Cards").contains("window.Footers");
        // Settings → Template Overlay links to both (a new tab)
        assertThat(read("templates/core/settings.html")).contains("href=\"/ui/templates\"").contains("href=\"/ui/components\"");
    }

    private static String read(String path) throws IOException {
        try (InputStream in = TemplatesTest.class.getClassLoader().getResourceAsStream(path)) {
            assertThat(in).as(path).isNotNull();
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
