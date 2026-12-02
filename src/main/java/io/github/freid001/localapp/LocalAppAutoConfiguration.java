package io.github.freid001.localapp;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.core.env.Environment;

import io.github.freid001.localapp.debug.DebugProperties;

/**
 * Switched on by having the template's jar on the classpath (META-INF/spring/...AutoConfiguration.imports): its
 * pages (Setup, Settings, Home), storage, settings and themes join the app's own beans.
 */
@AutoConfiguration
@ComponentScan(basePackages = "io.github.freid001.localapp")
@EnableConfigurationProperties(DebugProperties.class)
public class LocalAppAutoConfiguration {

    @Bean
    public AppInfo appInfo(Environment env) {
        return AppInfo.from(env);
    }
}
