package io.github.clockworkcastle.quartermaster;

import javax.sql.DataSource;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.core.env.Environment;

import io.github.clockworkcastle.quartermaster.config.DebugProperties;
import io.github.clockworkcastle.quartermaster.repository.Store;

/**
 * Switched on by having the template's jar on the classpath (META-INF/spring/...AutoConfiguration.imports): its
 * pages (Setup, Settings, Home), storage, settings and themes join the app's own beans.
 */
@AutoConfiguration(beforeName = {
        "org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration",            // (Spring Boot 4)
        "org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration"})            // (before 4)
@ComponentScan(basePackages = "io.github.clockworkcastle.quartermaster")
@EnableConfigurationProperties(DebugProperties.class)
public class LocalAppAutoConfiguration {

    @Bean
    public AppInfo appInfo(Environment env) {
        return AppInfo.from(env);
    }

    /**
     * The database, the Spring way: the app's JdbcClient, repositories and transactions use it (Spring Boot makes
     * those from it). It's the file chosen in Setup / Settings (Store), and follows it when Storage switches files.
     */
    @Bean
    public DataSource dataSource(Store store) {
        return store.dataSource();
    }
}
