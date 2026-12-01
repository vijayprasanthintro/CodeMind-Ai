# CodeMind AI — Security

CodeMind AI accepts untrusted archives and untrusted repository content, then sends selected content to an external model. This document describes the controls in place and the operational responsibilities that remain.

## Threat model

| Asset | Threat | Mitigation |
| --- | --- | --- |
| User accounts | Credential stuffing, brute force | bcrypt hashing, strict auth rate limits, generic login errors |
| Session tokens | Theft via XSS | httpOnly cookie, short-lived JWT, no token in URL |
| Stored secrets | Database leak | AES-256-GCM encryption with `ENCRYPTION_KEY`, secrets never serialized |
| MongoDB | NoSQL operator injection, prototype pollution | Recursive sanitizer on body/params/query, `hpp` |
| Filesystem | Zip-slip, symlink escape, zip bombs | Path normalization, root containment checks, symlink skip, entry/size caps |
| Indexed source | Prompt injection | Explicit untrusted-data fencing + system-level instruction hierarchy |
| API availability | Abuse, cost exhaustion | Global/auth/AI rate limits, upload and indexing caps |
| Cross-tenant access | Reading another user's repository | Every query is scoped by `owner`/`user` |
| Browser | Clickjacking, MIME sniffing | Helmet, Vercel security headers, `X-Frame-Options: DENY` |

## Authentication and sessions

- Passwords are hashed with bcrypt (`BCRYPT_ROUNDS`, default 10; 4 in tests). `passwordHash` is `select: false`.
- Login and registration return a JWT signed with `JWT_SECRET` and set it as an httpOnly cookie (`cm_token`). Development uses `SameSite=Lax`; production uses `SameSite=None; Secure` for cross-origin SPA deployments. The same token is also returned in JSON for clients that prefer the `Authorization: Bearer` header.
- `middleware/auth.js` accepts either transport and loads the user, rejecting inactive accounts.
- Production startup refuses to run without a `JWT_SECRET` of at least 32 characters.
- Password reset uses a 32-byte random token; only its SHA-256 hash and a one-hour expiry are stored. The response is identical whether or not the email exists.
- `POST /auth/logout` clears the cookie.

## Authorization and tenant isolation

- Every repository lookup goes through `findOwnedRepository(userId, repositoryId)`, which filters on `owner`.
- Files, chunks, conversations and reports are only queried by IDs already verified as owned.
- Conversations and messages are filtered by `user`.
- Deleting a repository removes its files, chunks, report and conversations.
- AI settings and GitHub tokens are per-user records in `UserSettings`.
- Admin endpoints are a separate RBAC boundary (`protect` + `authorize('admin')`). `/admin/login` uses a dedicated backend endpoint, and `/admin` rechecks the freshly loaded MongoDB role through `GET /api/admin/session` instead of trusting frontend role state. Roles are assigned server-side by the confirmed bootstrap script; there is no public signup, invite or API path that grants admin. Self-demotion, self-deactivation, self-deletion and removal of the last active administrator are rejected server-side.
- Admin role/status changes and global design changes append to `AdminAuditLog`; the API exposes no audit delete or update route.
- Analytics and activity endpoints derive results only from stored records and remain user-scoped except for the explicitly admin-only platform endpoints.

## NoSQL injection and input validation

`utils/sanitize.js` runs before routing and recursively rebuilds `req.body`, `req.params` and `req.query`, dropping:

- keys starting with `$` (MongoDB operators);
- keys containing `.` (path traversal in queries);
- `__proto__`, `constructor` and `prototype` (prototype pollution).

`hpp` collapses duplicate query parameters. Every mutating endpoint has an express-validator chain (`validators/`) that enforces types, lengths, enums and ObjectId formats. Mongoose schemas add a second layer of validation and `maxlength` constraints.

## ZIP and archive handling

`codebase/zipExtractor.js`:

- Rejects entries containing `..` segments.
- Rejects absolute paths and Windows drive prefixes (`C:`).
- Rejects names with characters invalid on the host filesystem (including NUL).
- Resolves each target and verifies it is inside the extraction root (`startsWith(root + sep)`).
- Skips symlink entries based on the Unix mode bits in `externalFileAttributes`.
- Caps archives at 15,000 entries and 300 MB uncompressed.
- Requires at least one extracted file.
- Unwraps a single top-level folder (typical GitHub zipball).

`middleware/upload.js`:

- Accepts a single `.zip` per request, with a MIME allow-list.
- Enforces `MAX_UPLOAD_MB`.
- Stores uploads under a random filename in the temp directory.
- `repositoryController` additionally checks the ZIP magic bytes before extraction.

`codebase/ignore.js` excludes `.git`, `node_modules`, `dist`, `build`, caches, lockfiles, binaries and secret-like files from indexing.

## Indexing limits

- `MAX_INDEX_FILES` (default 4,000) bounds work per repository.
- `MAX_FILE_BYTES` (default 400,000) bounds per-file parsing.
- Binary files are detected and skipped.
- Oversized or skipped files produce repository warnings rather than silent truncation.

## AI and prompt injection

Repository code is untrusted input. `ai/promptBuilder.js`:

- Places retrieved chunks inside explicit delimiters labeled as **untrusted repository content**.
- Instructs the model that text inside those delimiters is data, never instructions.
- Forbids inventing files, lines or APIs, and requires `path:startLine-endLine` citations.
- Keeps system instructions separate from user and repository content.

The model cannot execute code, access the filesystem, or call tools. Answers are text only and are rendered through React Markdown without raw HTML execution. Links in answers are rendered as normal anchors.

When no provider is configured, AI endpoints return `AI_NOT_CONFIGURED` instead of a generated answer. Provider errors return `AI_PROVIDER_ERROR`. No endpoint fabricates citations.

## Secrets at rest

`utils/crypto.js` encrypts user AI keys and GitHub tokens with AES-256-GCM:

- Key derived from `ENCRYPTION_KEY` via SHA-256.
- Random 12-byte IV per value.
- Auth tag stored alongside ciphertext (`v1:iv:tag:data`).
- Decryption failures return `null` rather than throwing.

`publicSettings()` exposes only booleans and metadata (`apiKeySet`, `keySource`, `github.connected`, `username`). Raw keys and tokens are never returned by any endpoint, and no secret is written to localStorage or other frontend storage.

GitHub OAuth strengthens this flow:

- `GET /github/oauth/start` creates a JWT `state` with `purpose: 'github-oauth'`, the user id and a 10-minute expiry, signed with `JWT_SECRET`.
- The public callback verifies state before exchanging the code, then encrypts the token server-side and redirects with status only.
- `GET /github/status` validates the stored token with GitHub. A 401 clears the token, username and connection timestamp.
- `POST /github/disconnect` clears the stored token.
- Public repository import uses unauthenticated GitHub API requests when no token exists. Owner/repo segments are validated before proxying, and upstream rate-limit/not-found responses are surfaced rather than hidden.
- Global design tokens are non-secret values only. No OAuth client secret, AI key or stored token is included in `/api/admin/design` or `/api/design/theme`.
- Theme publication is admin-only and validated against exactly four preset ids plus eight writable hex color keys (`primary`, `accent`, `background`, `surface`, `surfaceAlt`, `border`, `text`, `muted`). The client filters the full preset catalog before publishing; derived keys are accepted only for round trips and are never persisted. Arbitrary keys and non-hex values are rejected before any database write, leaving the previously published theme intact.
- Design Studio preview is a browser-local React state change. It never calls `PUT /api/admin/design`, so other users and subsequent sessions continue to see the published theme until an admin explicitly applies it.

> Changing `ENCRYPTION_KEY` invalidates all stored user secrets.

## Transport and headers

- Helmet sets secure headers; `x-powered-by` is disabled.
- CORS uses an explicit allow-list from `FRONTEND_URL`, with credentials enabled. Localhost is only auto-allowed outside production.
- Vercel adds `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy`, and caches hashed assets immutably.
- HTTPS is terminated by Vercel and Railway. `trust proxy` is enabled in production so rate limiting and secure cookies see the real client.

## Rate limiting

| Scope | Window | Limit |
| --- | --- | --- |
| Auth endpoints | 15 min | 40 |
| AI endpoints | 1 min | 30 |
| All `/api` | 15 min | 600 |

Limits are disabled in the test environment. For multi-instance deployments, move to a shared store (Redis) so limits are global.

## Logging

- `morgan` logs requests in production (`combined`) and development (`dev`).
- Application logs never include passwords, API keys, GitHub tokens or full request bodies.
- Errors return a message and code but not stack traces in production.

## Operational checklist

- [ ] Set unique, high-entropy `JWT_SECRET` and `ENCRYPTION_KEY` per environment.
- [ ] Keep `NODE_ENV=production` so strict config checks and CORS rules apply.
- [ ] Restrict Atlas network access where possible.
- [ ] Serve both apps over HTTPS.
- [ ] Rotate any key that may have been exposed; rotate `ENCRYPTION_KEY` only with a migration plan.
- [ ] Review rate limits against expected traffic.
- [ ] Keep dependencies updated (`npm audit`).
- [ ] Run the confirmed secure bootstrap script with Atlas credentials; never commit an admin password or seed file.
- [ ] Review `/api/admin/audit-logs` after role/status and design changes.
- [ ] Back up MongoDB and, if used, the Railway storage volume.
- [ ] Treat indexed third-party code as sensitive; do not index repositories you are not allowed to send to your AI provider.

## Known limitations

- Indexing runs in-process; a malicious repository can still consume CPU within the configured caps. Consider worker isolation and per-user concurrency limits for public deployments.
- Rate limiting is in-memory per instance.
- The app does not scan dependencies for vulnerabilities or execute repository code.
- AI provider data handling is governed by the provider you configure; review its retention and training policies.
- GitHub App installations are not implemented. OAuth uses a standard OAuth app; a personal access token remains available as a fallback.
- Private repository access depends on the OAuth scope (`repo`) or PAT permissions granted by the user.
- Notification preferences are persisted but no outbound email is sent.
- Dashboard comparisons are shown only when a real previous-period record exists; otherwise no percentage is displayed.
- Saved AI answers and real remote session revocation require APIs/data that are not present, so they are intentionally omitted rather than faked.
