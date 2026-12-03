# Specs

What the template must do, one file per feature. Each is short: what the feature is for, its requirements as
checkable statements (with the test that checks each one, where there is one), and what's not done yet. The "Why" ids (D1...) are in [decisions.md](../docs/decisions.md).

| Feature | Spec |
|---|---|
| Running locally and as a desktop app | [running.md](running.md) |
| Setup | [setup.md](setup.md) |
| Storage | [storage.md](storage.md) |
| Settings and API keys | [settings-and-keys.md](settings-and-keys.md) |
| REST API and errors | [api.md](api.md) |
| Debug tools and tracing | [debug-tools.md](debug-tools.md) |
| UI: pages, slots and the kit | [ui.md](ui.md) |
| Extending: what an app plugs in | [extending.md](extending.md) |
| Outside APIs: vendors and capabilities *(planned)* | [vendors.md](vendors.md) |

## Rules for these files

- **Requirements only.** A requirement must be checkable, by a test or by looking. How things work goes in
  `docs/`, why goes in `docs/decisions.md`, and the working rules go in `CLAUDE.md`.
- **Change the spec in the same commit as the code.** If a requirement changes, edit its line. If a test checks it,
  name the test.
- **Ids stay put.** A removed requirement is struck through, not renumbered, so references to it stay valid.
- **A new feature gets a new file before it's built**, with its requirements marked *(planned)* until done. For a big
  one, a folder (`specs/<feature>/spec.md`, then `plan.md` and `tasks.md`) in the GitHub Spec Kit style.
