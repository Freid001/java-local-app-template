package io.github.clockworkcastle.quartermaster.controller;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** "Restart needed": Java code or config changed since the app started (pages and scripts reload on their own). */
class AppStatusControllerTest {

    @TempDir
    Path tmp;

    @Test
    void aFileChangedSinceTheStartMeansARestartIsNeeded() throws Exception {
        Path code = Files.createDirectories(tmp.resolve("java"));
        Path yaml = Files.writeString(tmp.resolve("application.yaml"), "a: 1");
        Files.setLastModifiedTime(yaml, java.nio.file.attribute.FileTime.fromMillis(System.currentTimeMillis() - 60_000));
        assertThat(new AppStatusController(List.of(code, yaml)).status().data().restartNeeded()).isFalse();

        AppStatusController running = new AppStatusController(List.of(code, yaml));
        Files.writeString(code.resolve("Notes.java"), "class Notes {}");   // saved after the start
        Files.setLastModifiedTime(code.resolve("Notes.java"),
                java.nio.file.attribute.FileTime.fromMillis(System.currentTimeMillis() + 2_000));
        assertThat(running.status().data().restartNeeded()).isTrue();
        assertThat(running.status().data().changed()).contains("Notes.java");
    }
}
