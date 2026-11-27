# CodeMind AI — Platform operations

This document covers the premium workspace experience, analytics, persisted activity, GitHub import behavior, administration and global design management.

## Dark-first design system

- The application opens in **dark** mode. Users can still choose `dark`, `light` or `system` in Settings; that preference is per user and stored in `UserSettings.theme`.
- A global platform palette is stored centrally in `PlatformTheme` and applied to both themes through CSS custom properties. The default preset is `premium-dark`.
- All surfaces use the same token set (`--theme-primary`, `--theme-accent`, `--theme-background`, `--theme-surface`, `--theme-surface-alt`, `--theme-border`, `--theme-text`, `--theme-muted`). No third-party UI kit or copied animation assets are used.
- Ambient waves, particles and light trails are original CSS/SVG effects built with transform and opacity only. They pause under `prefers-reduced-motion: reduce` and are simplified on low-power/coarse-pointer devices.

## Analytics and dashboard

`GET /api/analytics/workspace` returns only data that exists in MongoDB. It does not return placeholder or synthetic trends.

- `period` — actual UTC range derived from `days`, `from` and `to`.
- `metrics` — repositories, indexed repositories, indexed files, chunks, languages, conversations, test plans, architecture reports, dependency records and workspace events. Where a comparable previous period exists, a real `trend` is included; otherwise `trend` is `null`.
- `charts` — real series for indexing activity, files over time, language distribution, repository sizes, conversation activity, test-plan activity, architecture-report activity and category-stacked usage trends. Empty arrays mean no matching records and render explicit empty states.
- `recentActivity` — the latest persisted `ActivityEvent` documents in the range.

The dashboard polls repository status while indexing is active. Analytics is refetched when the date-range filter changes.

## Persisted activity

`ActivityEvent` records real operations: authentication, repository create/import/delete, indexing start/complete/fail, AI chat, test-plan generation, architecture generation, GitHub connect/disconnect, account settings changes and administrative actions. Tracking is best-effort and never fails the operation it observes.

`GET /api/activity` is user-scoped and supports `category`, `status`, `days`, `from`, `to`, `search` and pagination. It returns both events and a summary derived from the same query. Failed sign-ins are recorded without exposing whether an email exists.

Test plans are persisted in `TestPlan` when generated. They represent **generated suggested cases**, never executed results. The generation response keeps its original fields and adds `testPlanId` and `caseCount`.

## GitHub import

- Public GitHub repositories can be imported **without** a stored token using unauthenticated GitHub API requests. Rate-limit errors are surfaced to the user.
- If a user has connected OAuth or stored an encrypted PAT, that credential is used for private repositories and higher rate limits.
- `GET /api/github/parse-url?url=...` parses common GitHub URL forms and `owner/repo` shorthand. Owner and repository segments are validated before any upstream request.
- `GET /api/github/public/:owner/:repo` fetches public repository metadata and branches without exposing credentials.
- The repository selection panel appears **below** the repository list. Connecting an account, changing selection, loading branches and importing are state-driven; they do not force a reload or auto-scroll.
- Import progress is visible at the repository level through `indexProgress`, which the UI polls.

## Administration

There is **no seeded administrator account and no admin password**. Administrator access is assigned server-side by setting `role: "admin"` on an existing `User` document:

```js
db.users.updateOne({ email: 'admin@example.com' }, { $set: { role: 'admin' } })
```

Use the deployed database's real collection name if it differs. After assignment, the user signs in again (or refreshes) and sees an **Administration** section in the sidebar. All `/api/admin/*` routes require `protect` + `authorize('admin')`.

### Admin capabilities

| Area | Capability |
| --- | --- |
| Overview | Real platform totals, repository health and recent platform events |
| User management | Search/filter users, inspect counts and recent activity, change role and active status |
| Activity monitoring | Platform-wide event filters and a separate administrative audit log |
| Design management | Apply one of seven presets, edit palette tokens, preview dark/light, reset globally |

Safety rules enforced server-side:

- An administrator cannot deactivate their own account or remove their own admin role.
- At least one active administrator must remain.
- Every role/status change writes an `AdminAuditLog` record and an `admin.*` activity event.
- Audit logs are append-only from the API; there is no delete endpoint.
- No secrets, tokens or API keys are returned by admin endpoints.

## Global design management

The seven presets are `premium-dark`, `premium-light`, `midnight-blue`, `aurora`, `cyber-purple`, `emerald` and `minimal-professional`.

- `GET /api/design/theme` is public and returns the current effective tokens. ThemeContext applies them immediately, falling back to built-in tokens if the API is unavailable.
- `GET /api/admin/design` includes preset definitions and modes.
- `PUT /api/admin/design` accepts `{ preset, mode, tokens }`. `mode` can be `dark` or `light`; when omitted, the token patch applies to both.
- `POST /api/admin/design/reset` removes the stored override and restores `premium-dark`.
- Every apply/reset is audited. The user's own `dark|light|system` selection is not overwritten.

## Data additions

Four non-destructive collections were added: `ActivityEvent`, `TestPlan`, `AdminAuditLog` and `PlatformTheme`. There is no destructive migration and no seeding. Existing users, repositories, files, chunks, conversations and settings continue to work unchanged; new per-user settings default to `dark`.
