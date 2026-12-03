# setup Specification

## Purpose
A new install's guided steps: what the app needs before it can be used, and the gate that sends its pages to Setup
until then.

## Requirements

### Requirement: When the app counts as set up
The app SHALL count as set up when a storage place is chosen, every `ApiKey` is saved and every `ReadyCheck` passes. Until then its own pages SHALL redirect to `/setup`. The template's own pages, files, `/api` and the API docs (`/v3/api-docs` and its `.yaml`) SHALL NOT redirect.

Checked by: `PagesTest`

#### Scenario: Missing key
- **WHEN** storage is chosen but the app's one API key isn't saved
- **THEN** `GET /notes` redirects to `/setup`, and `GET /api/settings` and `GET /v3/api-docs.yaml` answer 200

#### Scenario: All done
- **WHEN** storage is chosen, the key saved and every ReadyCheck passes
- **THEN** `/notes` opens, and `/setup` redirects to `/settings`

### Requirement: Steps in order
Setup SHALL show General, Storage, API Keys (only if the app has keys), then the app's own `setupSteps` slots in their order.

Checked by: `PagesTest`

#### Scenario: An app with a Profile step
- **WHEN** the app declares one key and a `setupSteps` slot titled Profile
- **THEN** the steps are General, Storage, API Keys, Profile

### Requirement: Welcome
Setup's first page SHALL welcome with `local-app.description` and link to `local-app.about` when it's set.

Checked by: `PagesTest`

#### Scenario: About set
- **WHEN** `local-app.about` is `https://example.com/notes`
- **THEN** Setup shows a Read more link to it
