package io.github.freid001.localapp.debug;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import io.github.freid001.localapp.settings.AppSetting;

/**
 * The debug tools' own settings, on Settings' Debugging tab (with local-app.debug.tools on; otherwise they don't exist):
 * Request Tracing, On | Off (Off unless switched on: Tracing does nothing while it's off).
 */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "local-app.debug.tools", havingValue = "true", matchIfMissing = true)
public class DebugSettings {

    @Bean
    public AppSetting localAppRequestTracing() {
        return AppSetting.onOff(Tracing.SETTING, "Request Tracing", false, null).placed();   // drawn in the Debugging tab
    }
}
