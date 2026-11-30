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

/** The demo app's Gallery: where it is, its menu link, that the demo opens at it, and that other apps never get it. */
class GalleryTest {

    @Test
    void theGalleryIsAt_gallery_inTheMenu_andTheDemoOpensAtIt() throws Exception {
        assertThat(GalleryController.class.getMethod("gallery").getAnnotation(GetMapping.class).value()).containsExactly("/gallery");
        assertThat(new GalleryController().gallery()).isEqualTo("demo/gallery");
        NavItem link = new DemoApplication().galleryLink();
        assertThat(link.label()).isEqualTo("Gallery");
        assertThat(link.href()).isEqualTo("/gallery");
        assertThat(DemoApplication.SETTINGS).containsEntry("local-app.home", "/gallery").containsEntry("server.port", 8600);
    }

    @Test
    void itsPageAndScriptAreThere() throws IOException {
        String page = read("templates/demo/gallery.html");
        assertThat(page).contains("id=\"gallery\"").contains("/demo/gallery.js").contains("core/fragments :: navbar")
                .contains("core/parts :: folderPickerModal").contains("/core/js/folder-picker.js");   // (Inputs › Folder Picker)
        assertThat(read("static/demo/gallery.js")).contains("UI.page('Gallery'");
        // the card and footer templates: in the parent, on every page (so a child app's pages have them too)
        assertThat(read("templates/core/fragments.html")).contains("/core/js/cards.js");
        assertThat(read("static/core/js/cards.js")).contains("window.Cards").contains("window.Footers");
    }

    @Test
    void appsBuiltOnTheTemplateNeverGetTheGallery() {
        // the template scans its own package only: the demo's (io.github.freid001.localappdemo) is not inside it
        String[] scanned = LocalAppAutoConfiguration.class.getAnnotation(ComponentScan.class).basePackages();
        assertThat(scanned).containsExactly("io.github.freid001.localapp");
        assertThat(GalleryController.class.getPackageName()).doesNotStartWith(scanned[0] + ".");
    }

    private static String read(String path) throws IOException {
        try (InputStream in = GalleryTest.class.getClassLoader().getResourceAsStream(path)) {
            assertThat(in).as(path).isNotNull();
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
