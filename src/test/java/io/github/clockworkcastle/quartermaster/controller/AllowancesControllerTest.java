package io.github.clockworkcastle.quartermaster.controller;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.FilteredClassLoader;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import io.github.clockworkcastle.steward.MemoryAllowanceStore;
import io.github.clockworkcastle.steward.Steward;

/** Steward is optional (D22): an app with it gets GET /api/allowances, an app without it starts fine without. */
class AllowancesControllerTest {

    @Test
    void anAppWithStewardGetsItsAllowances() {
        new ApplicationContextRunner()
                .withBean(Steward.class, () -> new Steward(List.of(), new MemoryAllowanceStore()))
                .withUserConfiguration(AllowancesController.class)
                .run(context -> assertThat(context).hasSingleBean(AllowancesController.class));
    }

    @Test
    void anAppWithoutStewardHasNoAllowances() {
        new ApplicationContextRunner()
                .withClassLoader(new FilteredClassLoader("io.github.clockworkcastle.steward"))
                .withUserConfiguration(AllowancesController.class)
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context).doesNotHaveBean(AllowancesController.class);
                });
    }
}
