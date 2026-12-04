package io.github.clockworkcastle.quartermaster.steward;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;

/**
 * Steward depends on nothing in Quartermaster (D22): only the JDK and Spring, so it can be split out as a library of
 * its own. Quartermaster may use Steward, never the reverse.
 */
class StewardBoundaryTest {

    @Test
    void stewardImportsNothingFromQuartermaster() throws IOException {
        Path dir = Path.of("src/main/java/io/github/clockworkcastle/quartermaster/steward");
        List<String> found;
        try (Stream<Path> files = Files.list(dir)) {
            found = files.filter(f -> f.toString().endsWith(".java")).flatMap(f -> {
                try {
                    return Files.readAllLines(f).stream()
                            .filter(l -> l.startsWith("import io.github.clockworkcastle.") && !l.contains(".quartermaster.steward."))
                            .map(l -> f.getFileName() + ": " + l);
                } catch (IOException e) {
                    throw new IllegalStateException(e);
                }
            }).toList();
        }
        assertThat(found).as("Steward must stay independent of Quartermaster").isEmpty();
        assertThat(dir.resolve("Steward.java")).exists();
    }
}
