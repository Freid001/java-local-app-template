package io.github.clockworkcastle.quartermaster.controller;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import io.github.clockworkcastle.steward.MemoryAllowanceStore;
import io.github.clockworkcastle.steward.Steward;

/** Every app has Steward (D22), so GET /api/allowances is always there. */
class AllowancesControllerTest {

    @Test
    void anAppWithStewardGetsItsAllowances() {
        new ApplicationContextRunner()
                .withBean(Steward.class, () -> new Steward(List.of(), new MemoryAllowanceStore()))
                .withUserConfiguration(AllowancesController.class)
                .run(context -> assertThat(context).hasSingleBean(AllowancesController.class));
    }
}
