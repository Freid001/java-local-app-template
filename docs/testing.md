# Testing

[← Contents](../README.md)

Every change comes with a test that would have caught the problem.

## Running them

```
mvn test                        # Java
node --test "src/test/js/*.test.js"   # the page scripts, in a small fake browser (no npm install needed)
```

If the template and the apps sit side by side with an aggregator `pom.xml` (and `run.cmd`), one command builds and
tests everything in order:

```
.\run test
```

## Java

Tests mirror the main code's packages (`controller`, `service`, `repository`...).

### A database for a test

`support/TestApp` gives a real SQLite database in JUnit's temporary folder, with Flyway run:

```java
class NoteRepositoryTest {
    @TempDir
    Path tmp;

    @Test
    void savesAndReadsBack() {
        try (Store store = TestApp.store(tmp)) {
            NoteRepository notes = new NoteRepository(JdbcClient.create(store.dataSource()));
            notes.save(new Note(1, "Shopping", "milk", "2026-12-03T09:00:00Z"));

            assertThat(notes.find(1)).map(Note::title).contains("Shopping");
        }
    }
}
```

An app usually has a helper like this of its own (the betting app's `support/TempStore`). To point a test at
migrations somewhere else, use `new Store(file, schema, "classpath:db/test-app")`.

Other helpers in `TestApp`: `APP` (an `AppInfo`), `settings(store, defaults...)`, and `prefs()` / `location(prefs)`
(a throwaway registry node, so tests never touch the real one).

### A whole app

`PagesTest` starts a small app with pieces of its own (in `web/apptest`) and checks that the template's pages draw
them. Use `@SpringBootTest` with `MockMvc` the same way for an app's controllers:

```java
@SpringBootTest(properties = "store.file=target/test-data/notes.db")   // never the real database
@AutoConfigureMockMvc
class NotesApiTest {
    @Autowired MockMvc mvc;

    @Test
    void unknownNoteIsA404() throws Exception {
        mvc.perform(get("/api/notes/999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("No note 999"));
    }
}
```

### External APIs

Never call a real API from a test. Fake the client (override the method that makes the call), or use Spring's
`MockRestServiceServer` with a `RestClient.Builder`:

```java
RestClient.Builder builder = RestClient.builder();
MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
server.expect(requestTo("https://weather.example.com/v1/forecast?key=k"))
      .andRespond(withSuccess("{\"temp\": 4}", MediaType.APPLICATION_JSON));
```

## JavaScript

`src/test/js/load-scripts.js` loads page scripts into a sandbox with a fake DOM (`fake-dom.js`), so they run under
Node alone:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load-scripts');

test('the notes page lists the newest first', () => {
  const page = load(['pages/notes.js'], {
    dir: 'src/main/resources/static/js',          // the app's scripts
    kit: ['app.js', 'ui.js', 'cards.js'],          // the template's kit, loaded first
  });
  // ...drive it and assert on page.document
});
```

An app's tests use the template's loader the same way. Keep a `regressions.test.js` for things that were fixed and
must stay fixed. Each test names what it protects.
