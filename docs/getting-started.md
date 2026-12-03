# Getting started

[← Contents](../README.md)

You need Java 25 and Maven.

## Try the template on its own

```
mvn spring-boot:run
```

Open http://localhost:8600. It's a blank app with:

- **Setup** and **Settings**;
- **Components** (`/ui/components`): the small pieces (inputs, buttons, badges…);
- **Templates** (`/ui/templates`): what's built from them (notifications, pop-ups, cards, card footers).

Each piece is shown live, with its code to copy. Every app built on the template has these pages too. They aren't in
the app's menu: open them from Settings → Debugging → Template Overlay. They're debug tools, so a deployed app (`local-app.debug.tools: false`) doesn't have them.

## Build an app on it

### 1. Get the jar

**On this computer:**

```
mvn install
```

This puts the template, and its parent pom, in your local Maven repository (`~/.m2`), where your apps find them.
Run it again after changing the template.

If the template and your apps sit side by side under one folder with an aggregator `pom.xml`, a single
`mvn install` from that folder builds the template first and then the apps.

**From GitHub:** use JitPack (public repos) or GitHub Packages.

### 2. Make it the app's parent (pom.xml)

```xml
<parent>
  <groupId>io.github.clockworkcastle</groupId>
  <artifactId>quartermaster-parent</artifactId>
  <version>0.1.0-SNAPSHOT</version>
  <relativePath />
</parent>
<artifactId>my-app</artifactId>
<name>My App</name>
<properties>
  <app.version>1.0.0</app.version>
  <app.upgradeUuid>a UUID of its own, made once</app.upgradeUuid>
</properties>
```

The parent brings the template, Spring Boot (web, Thymeleaf, JDBC, RestClient), SQLite, Flyway and springdoc, and
builds the app. Its packaging profiles are in [Desktop mode and packaging](desktop.md).

(Or add `quartermaster` as an ordinary dependency and build it yourself.)

### 3. Start the app with it

```java
package com.example.notes;

import io.github.clockworkcastle.quartermaster.LocalApp;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class NotesApplication {
    public static void main(String[] args) {
        LocalApp.run(NotesApplication.class, args);
    }
}
```

`LocalApp.run` starts Spring Boot with the template's defaults: listen on 127.0.0.1 only, and desktop mode when the
app is started from its jar. Having the template's jar on the classpath is enough to switch it on, through Spring
Boot auto-configuration (`LocalAppAutoConfiguration`).

### 4. Say who the app is (application.yaml)

```yaml
local-app:
  name: Notes                     # title, top bar, messages; the data goes in Documents/Notes/notes.db
  publisher: yourname             # registry node yourname/notes; log in ~/.yourname/notes/app.log
  home: /notes                    # where the app opens once set up
server:
  port: 8601
```

Every setting is in [Configuration](configuration.md).

### 5. Add the app's own pieces

A page of its own:

```java
@Controller
public class NotesController {
    @GetMapping("/notes")
    public String notes() {
        return "notes/notes";          // src/main/resources/templates/notes/notes.html
    }

    @Bean
    static NavItem notesNav() {
        return new NavItem("Notes", "/notes", 10);   // in the top bar
    }
}
```

```html
<!DOCTYPE html>
<html xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{core/fragments :: pageHead}"></head>
<body>
<nav th:replace="~{core/fragments :: navbar}"></nav>
<main class="container py-4">...</main>
</body>
</html>
```

Its tables, as a Flyway file: `src/main/resources/db/migration/V1__tables.sql`.

```sql
CREATE TABLE notes (id INTEGER PRIMARY KEY, title TEXT NOT NULL, body TEXT, saved_at TEXT NOT NULL);
```

Its SQL, in a repository:

```java
@Repository
public class NoteRepository {
    private final JdbcClient db;

    public NoteRepository(JdbcClient db) {
        this.db = db;
    }

    public List<Note> all() {
        return db.sql("SELECT id, title, body FROM notes ORDER BY saved_at DESC").query(Note.class).list();
    }
}
```

Until the app is set up (a storage place chosen, every API key saved, and each `ReadyCheck` passing), its pages go
to Setup.

Next: [Architecture](architecture.md) for how the pieces fit, or [Extending](extending.md) for every bean an app can add.
