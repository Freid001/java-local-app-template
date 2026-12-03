package io.github.clockworkcastle.quartermaster.controller;

import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.github.clockworkcastle.quartermaster.api.ApiAnswer;
import io.github.clockworkcastle.quartermaster.model.SettingsApi;
import io.github.clockworkcastle.quartermaster.service.AppSettings;

/** Changes one of the app's own settings (its AppSetting beans) from the Settings page. */
@Tag(name = "Settings")
@RestController
public class AppSettingsController {

    private final AppSettings app;

    public AppSettingsController(AppSettings app) {
        this.app = app;
    }

    @Operation(summary = "Change one of the app's own settings", description = "A setting the app declares (listed in GET /api/settings appSettings).",
            parameters = {@Parameter(name = "key", description = "The setting's key", example = "live-refresh"),
                          @Parameter(name = "value", description = "on / off, or one of its options (several: comma-separated)", example = "2")})
    @PostMapping("/api/settings/app/{key}")
    public ApiAnswer<SettingsApi.AppSettingValue> change(@PathVariable String key, @RequestParam(defaultValue = "") String value) {
        return ApiAnswer.of(app.change(key, value));
    }
}
