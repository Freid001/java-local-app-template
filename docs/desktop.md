# Desktop mode and packaging

[← Contents](../README.md)

## Desktop mode

Started from its jar (double-clicked) or from the `.exe` made from it, an app runs as a desktop program
(`DesktopMode`):

- once it's started, it **opens the browser** at itself;
- it puts an **icon by the clock**, with Open and Quit;
- it writes its **log to a file**: `~/.<publisher>/<app>/app.log`;
- **started again** while it's running, it just opens the browser rather than starting a second copy.

The browser opens at `http://<host>.localhost:<port>/`. Chrome, Edge and Firefox send any name ending in `.localhost`
to this computer with no setup, so each app gets its own name. Safari doesn't, so on a Mac it's plain `localhost`.

Run with `mvn spring-boot:run` (from the classes, not a jar), it's an ordinary Spring Boot app: none of the above
happens. To override the guess:

```
java -Dlocal-app.desktop=true  -jar "My App.jar"
java -Dlocal-app.desktop=false -jar "My App.jar"
```

## Packaging

The parent pom builds the app. Its icon comes from `packaging/icon.ico` in the app's folder.

| Command | What you get |
|---|---|
| `mvn package` | `target/My App.jar`: double-click it to run (needs Java) |
| `mvn package -Pwindows` | `target/dist/My App/My App.exe`: a folder to zip and give to anyone (has its own Java) |
| `mvn package -Pinstaller` | `target/dist/My App-1.0.0.msi`: installs with a desktop shortcut and a Start menu entry (needs the [WiX Toolset](https://wixtoolset.org)) |

These use the JDK's own `jpackage` (run by Apache's antrun plugin), so build the Windows ones on Windows.

The app's pom sets:

```xml
<properties>
  <app.version>1.0.0</app.version>                       <!-- the installer's version -->
  <app.upgradeUuid>a UUID of its own, made once</app.upgradeUuid>   <!-- lets a new .msi replace the old one -->
</properties>
```

Make `app.upgradeUuid` once and never change it, or Windows will treat each new installer as a different app.

## Upgrades and data

Installing a new version keeps the user's data, because the database lives where they chose, not inside the
install folder. On the first start after an upgrade, pending migrations run, with a copy of the file made first.
