# Setup

[← Specs](README.md) · How: [extending.md](../docs/extending.md) · Why: D2, D3

**For:** a new install walks the user through what the app needs before it can be used.

## Requirements

| Id | Requirement | Checked by |
|---|---|---|
| SET-1 | The app is set up when a storage place is chosen, every `ApiKey` is saved, and every `ReadyCheck` passes. | PagesTest |
| SET-2 | Until then, the app's own pages redirect to `/setup`. The template's own pages, files and `/api` don't. | PagesTest |
| SET-3 | Setup's steps are General, Storage, API Keys (only if the app has keys), then the app's own `setupSteps` slots, in order. | PagesTest |
| SET-4 | Setup's first page welcomes with `local-app.description`, and links to `local-app.about` if set. | PagesTest |
| SET-5 | Once set up, `/setup` redirects to Settings, and `/` to `local-app.home`. | PagesTest |
| SET-6 | Everything chosen in Setup can be changed later in Settings. | by hand |
