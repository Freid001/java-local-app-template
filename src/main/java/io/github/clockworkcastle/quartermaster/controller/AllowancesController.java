package io.github.clockworkcastle.quartermaster.controller;

import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import io.github.clockworkcastle.quartermaster.api.ApiAnswer;
import io.github.clockworkcastle.quartermaster.api.Items;
import io.github.clockworkcastle.steward.Steward;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Each outside API's allowance now (Steward, D22): for the Settings page's usage bars. Only in an app that has
 * Steward (it's optional: the app adds it to its own pom.xml).
 */
@ConditionalOnClass(name = "io.github.clockworkcastle.steward.Steward")
@Tag(name = "Allowances", description = "What each outside API's allowance gives, what's spent and left, and when it starts again.")
@RestController
public class AllowancesController {

    private final Steward steward;

    public AllowancesController(Steward steward) {
        this.steward = steward;
    }

    @Operation(summary = "Each API's allowance now", description = "Limit, spent, left, kept spare and when it resets. No calls.")
    @GetMapping("/api/allowances")
    public ApiAnswer<Items<Steward.Now>> allowances() {
        return ApiAnswer.of(Items.of(steward.all()));
    }
}
