# CodeMind AI — Platform operations

This document covers the premium workspace experience, analytics, persisted activity, GitHub import behavior, administration and global design management.

## Dark-first design system

- The application opens in **dark** mode. Users can still choose `dark`, `light` or `system` in Settings; that preference is per user and stored in `UserSettings.theme`.
- A complete global design identity is stored centrally in `PlatformTheme` and applied to both themes through CSS custom properties. The default preset is `obsidian-glass`; an admin can publish one of exactly four identities from `/admin/design`.
- All surfaces consume the same centralized token set (`--background`, `--foreground`, `--surface`, `--card`, `--sidebar-background`, `--navbar-background`, `--primary`, `--glass-background`, `--glass-blur`, `--chart-1`…`--chart-7`, `--design-duration` and backwards-compatible `--theme-*` aliases). No third-party UI kit or copied animation assets are used.
- The signature background is an original canvas particle wave drawn with `requestAnimationFrame`, layered depth and theme-reactive blue/cyan sprites. It is pointer-transparent, pauses when the tab is hidden, respects `prefers-reduced-motion: reduce`, scales its particle count to the viewport and is simplified on low-power/coarse-pointer devices.

## Analytics and dashboard

`GET /api/analytics/workspace` returns only data that exists in MongoDB. It does not return placeholder or synthetic trends.

- `period` — actual UTC range derived from `days`, `from` and `to`.
- `metrics` — repositories, indexed repositories, indexed files, chunks, languages, conversations, test plans, architecture reports, dependency records and workspace events. Where a comparable previous period exists, a real `trend` is included; otherwise `trend` is `null`.
- `charts` — real series for indexing activity, files over time, language distribution, repository sizes, conversation activity, test-plan activity, architecture-report activity and category-stacked usage trends. Empty arrays mean no matching records and render explicit empty states.
- `recentActivity` — the latest persisted `ActivityEvent` documents in the range.

The dashboard polls repository status while indexing is active and refetches analytics automatically when an indexing run finishes. The date-range control and manual refresh are also live. System uptime comes from `GET /api/health`; the global Total users card is only requested and shown for administrators because `GET /api/admin/summary` is RBAC-protected. Normal users never receive a fabricated global total. A dedicated `/analytics` page exposes the full chart catalogue, and `/profile` shows live account/service state.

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

There is **no seeded administrator account, default password, or public admin registration**. `/admin/login` authenticates an existing administrator through `POST /api/auth/admin/login`; the backend verifies the bcrypt password and the freshly loaded MongoDB `role: "admin"` / `isActive: true` before issuing a session. `/admin` is a separate protected route that restores an existing session and rechecks `GET /api/admin/session`.

The first administrator is created or promoted through the secure one-time bootstrap script. It accepts credentials only from environment variables or a hidden interactive prompt, hashes passwords with bcrypt, and never prints a secret:

```powershell
$env:MONGODB_URI = "mongodb+srv://<user>:<password>@<cluster>/<database>?retryWrites=true&w=majority"
$env:ADMIN_EMAIL = "admin@example.com"
$env:ADMIN_PASSWORD = "<your-strong-password>"
$env:CONFIRM_ADMIN_BOOTSTRAP = "yes"
cd backend
npm run admin:bootstrap
```

- When the email does not exist, the script creates an active admin with the supplied password.
- When the email exists, omit `ADMIN_PASSWORD` to promote the account while preserving its password.
- `OVERWRITE_ADMIN_PASSWORD=yes` is required before an existing password can be replaced.
- `ALLOW_ADDITIONAL_ADMIN=yes` is required while another active administrator exists.
- `npm run admin:promote` remains a compatibility alias.

After provisioning, sign out and sign in again so the JWT carries the refreshed role. An equivalent direct update is possible only with authorized database access:

```js
db.users.updateOne({ email: 'admin@example.com' }, { $set: { role: 'admin', isActive: true } })
```

Use the deployed database's real collection name if it differs. All `/api/admin/*` routes require `protect` + `authorize('admin')`; normal users are denied by the backend even if they reach an admin URL.

### Admin capabilities

| Area | Capability |
| --- | --- |
| Dashboard | Real user/repository/analysis totals, recent registrations, admin actions, database status and usage charts |
| User management | Search/filter/paginate users, inspect profiles and usage, activate/suspend, change roles, explicit-confirmation deletion |
| Repository management | Search/filter repositories, inspect owner/counts/indexing state, archive or restore safely |
| AI Usage | Persisted requests, tokens, failures, latency, and usage by day/provider/model/user |
| Analytics | Platform-wide metrics and activity charts over a selected period |
| Activity & audit | Platform-wide events plus filtered append-only administrative audit records |
| System Health | Live process uptime, memory, MongoDB state and indexing status |
| Security | Non-secret password/JWT/cookie/rate-limit/CORS posture and recent admin actions |
| Design Studio | Preview, select and publish one of four complete design identities globally |
| Settings | Read-only platform configuration, capabilities and admin API surface |

Safety rules enforced server-side:

- An administrator cannot deactivate their own account, remove their own admin role, or delete their own account.
- At least one active administrator must remain; admin targets cannot be deleted.
- Account deletion requires `{ "confirm": "DELETE" }` and removes owned workspace data without dropping collections.
- Repository removal is archive/restore only; no destructive collection operation is exposed.
- Every role/status change, deletion, archive/restore and design change writes an `AdminAuditLog` record and an activity event.
- Audit logs are append-only from the API; there is no delete endpoint.
- No secrets, tokens, API keys, environment variables or private repository credentials are returned by admin endpoints.

## Global design studio

Exactly four complete platform identities are published:

| Preset | Identity |
| --- | --- |
| `obsidian-glass` | Deep midnight-navy glass, electric blue/cyan lighting, real particle wave, glass-rise motion |
| `crystal-white` | Crystal White Glass: layered pearl-white glass cards, transparent navigation, soft-fade motion |
| `graphite-luxury` | Graphite and warm-metal luxury, editorial typography, section-reveal motion |
| `monochrome-fusion` | High-contrast monochrome, hard geometry, mono-reveal motion |

Each preset defines a complete identity for dark and light: background, surfaces, cards, sidebar, navbar, buttons, typography, borders, shadows, glass blur, chart series, inputs, modals, hover elevation and animation behavior. Older preset ids are readable through a legacy mapping so existing `PlatformTheme` records never break; only the four ids above can be published.

- `GET /api/design/theme` is public and returns the active preset, identity, glass, motion and fully merged dark/light tokens. ThemeContext maps them to global CSS variables immediately and falls back to built-in tokens if the API is unavailable.
- `GET /api/admin/design` returns the four-preset catalogue and available modes.
- `PUT /api/admin/design` accepts only `{ preset, mode, tokens }` where `preset` is one of the four ids. Writable tokens are exactly `primary`, `accent`, `background`, `surface`, `surfaceAlt`, `border`, `text` and `muted`, each a validated hex color. The Design Studio filters the full catalog down to these eight keys before publishing; the previous implementation sent derived catalog keys such as `foreground`, `glassBlur` and `chartSeries` and caused `Unsupported theme token: foreground`. The validator accepts those derived keys for read-only round trips but never persists them and still rejects arbitrary keys such as `secret` and non-hex values. `mode` can be `dark` or `light`; when omitted, the patch applies to both.
- `POST /api/admin/design/reset` removes the stored override and restores `obsidian-glass`.
- Every apply/reset is audited. The **Preview theme** action is local to the administrator only and never writes to MongoDB or publishes to normal users. The user's own `dark|light|system` selection is not overwritten.
- The frontend polls the public theme endpoint every 60 seconds and on tab focus, so other sessions pick up a published change without a hard refresh.

## Data additions

Four non-destructive collections were added: `ActivityEvent`, `TestPlan`, `AdminAuditLog` and `PlatformTheme`. There is no destructive migration and no seeding. Existing users, repositories, files, chunks, conversations and settings continue to work unchanged; new per-user settings default to `dark`.
