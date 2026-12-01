# CodeMind AI — API Reference

Base URL: `http://localhost:5000/api` in development, or `https://<your-api-host>/api` in production.

## Conventions

### Response envelope

Success:

```json
{
  "success": true,
  "data": { }
}
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human readable explanation",
    "details": [{ "field": "email", "message": "Enter a valid email" }]
  }
}
```

### Authentication

Send the JWT either as a header or rely on the httpOnly cookie set at login:

```
Authorization: Bearer <token>
```

All endpoints except `POST /auth/register`, `POST /auth/login`, `POST /auth/admin/login`, `GET /auth/google`, `GET /auth/google/callback`, `GET /auth/github`, `GET /auth/github/callback`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /api/health`, `GET /api` and `GET /api/design/theme` require authentication. `POST /auth/admin/login` is public but independently verifies the MongoDB admin role before issuing a session.

### Error codes

| Code | Meaning |
| --- | --- |
| `VALIDATION_ERROR` | Request failed express-validator rules |
| `UNAUTHORIZED` | Missing, invalid or expired token |
| `FORBIDDEN` | Authenticated but not allowed (or CORS origin blocked) |
| `NOT_FOUND` | Resource does not exist or is not owned by the caller |
| `CONFLICT` | Duplicate name, concurrent indexing, etc. |
| `AI_NOT_CONFIGURED` | No usable AI provider/key is configured |
| `AI_PROVIDER_ERROR` | The upstream model call failed |
| `GITHUB_NOT_CONNECTED` | No GitHub token stored for this user |
| `GITHUB_OAUTH_NOT_CONFIGURED` | `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` are not set on the server |
| `INVALID_GITHUB_TOKEN` | GitHub rejected the supplied token (invalid, expired or revoked) |
| `REPORT_NOT_FOUND` | No architecture report has been generated yet |

### Rate limits

| Scope | Limit |
| --- | --- |
| `/auth/login`, `/auth/register`, password reset | Strict, per IP |
| `/ai/*` | Per user/IP AI budget |
| All `/api/*` | General API budget |

Exceeding a limit returns `429` with `RATE_LIMITED`.

---

## Health

### `GET /api/health`

Public. Returns service and database state.

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "service": "codemind-ai-api",
    "version": "1.0.0",
    "environment": "development",
    "database": "connected",
    "uptimeSeconds": 42,
    "timestamp": "2026-01-01T00:00:00.000Z"
  }
}
```

---

## Auth

### `POST /auth/register`

```json
{ "name": "Ada Lovelace", "email": "ada@example.com", "password": "supersecret" }
```

`201` response:

```json
{
  "success": true,
  "data": {
    "user": { "_id": "…", "name": "Ada Lovelace", "email": "ada@example.com", "createdAt": "…" },
    "token": "<jwt>"
  }
}
```

Also sets the httpOnly `cm_token` cookie.

### `POST /auth/login`

```json
{ "email": "ada@example.com", "password": "supersecret" }
```

Returns the same `user` + `token` payload. Invalid credentials return `401 UNAUTHORIZED` with the generic message `Invalid email or password`. The optional `rememberMe` boolean controls auth storage lifetime; it is not required.

### `POST /auth/admin/login`

```json
{ "email": "admin@example.com", "password": "supersecret", "rememberMe": true }
```

Authenticates an existing administrator against the same MongoDB `User` collection. Both a non-admin account and bad credentials return `401 UNAUTHORIZED` with the generic message `Invalid administrator credentials`; no role information is leaked. Valid credentials for an active admin return the `user` + `token` payload and set the httpOnly `cm_token` cookie.

### `GET /auth/google` and `GET /auth/google/callback`

Public provider-login flow. `/auth/google` redirects to Google using `GOOGLE_CALLBACK_URL`. `/auth/google/callback` verifies single-use OAuth state, exchanges the code, creates or safely links the MongoDB user by verified email, sets the httpOnly `cm_token` cookie, and redirects to `FRONTEND_URL/login?auth=success&provider=google`. Errors redirect to `/login?auth=error&message=…`; no token is placed in the URL.

Production callback to register in Google Cloud Console:

```
https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api/auth/google/callback
```

### `GET /auth/github` and `GET /auth/github/callback`

Public provider-login flow, separate from `GET /api/github/oauth/start`. Uses `GITHUB_CALLBACK_URL`, scopes `read:user user:email`, verified primary email selection through `/user/emails`, the same JWT/cookie session, and redirects to `/login?auth=success&provider=github`.

Production callback to register in GitHub Developer Settings:

```
https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api/auth/github/callback
```

### `GET /auth/me`

Returns the current user plus settings and integration status.

```json
{
  "success": true,
  "data": {
    "user": { "_id": "…", "name": "Ada", "email": "ada@example.com" },
    "settings": {
      "theme": "light",
      "ai": {
        "provider": "openai",
        "baseUrl": "https://api.openai.com/v1",
        "model": "gpt-4o-mini",
        "embeddingModel": "text-embedding-3-small",
        "temperature": 0.2,
        "maxTokens": 1800,
        "embeddingEnabled": true,
        "apiKeySet": true,
        "keySource": "user"
      },
      "github": { "connected": true, "username": "ada", "connectedAt": "…" },
      "notifications": { "indexingAlerts": true, "productUpdates": false, "weeklyDigest": false }
    },
    "aiConfigured": true,
    "githubConnected": true
  }
}
```

`ai.apiKeySet` is `true` when a user or server key exists. `keySource` is `user`, `server` or `none`. Secrets are never returned.

### `POST /auth/logout`

Clears the auth cookie.

```json
{ "success": true, "data": { "message": "Signed out" } }
```

### `POST /auth/forgot-password`

```json
{ "email": "ada@example.com" }
```

Always returns the same message to avoid account enumeration. In non-production environments it also returns `resetToken` and `resetUrl` for convenience.

```json
{
  "success": true,
  "data": {
    "message": "If an account with that email exists, a password reset link has been created.",
    "resetToken": "…",
    "resetUrl": "http://localhost:5173/reset-password?token=…"
  }
}
```

### `POST /auth/reset-password`

```json
{ "token": "<reset token>", "password": "newpassword" }
```

```json
{ "success": true, "data": { "message": "Password updated. You can now sign in with your new password." } }
```

---

## Repositories

### `GET /repositories`

Query: `page`, `limit`, `search`, `status`.

```json
{
  "success": true,
  "data": {
    "repositories": [
      {
        "_id": "…",
        "name": "acme-service",
        "description": "…",
        "source": "zip",
        "status": "ready",
        "stats": {
          "fileCount": 120,
          "chunkCount": 640,
          "totalLines": 8400,
          "totalBytes": 420000,
          "languages": [{ "name": "javascript", "files": 90, "lines": 7000 }],
          "embeddingModel": "local-hashing-v1",
          "embeddingProvider": "local"
        },
        "indexProgress": { "phase": "complete", "percent": 100, "message": "Index ready" },
        "lastIndexedAt": "…",
        "createdAt": "…",
        "updatedAt": "…"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "pages": 1 }
  }
}
```

### `POST /repositories`

Create a repository shell before uploading or importing.

ZIP:

```json
{ "source": "zip", "name": "acme-service", "description": "Optional" }
```

GitHub:

```json
{
  "source": "github",
  "github": { "owner": "acme", "repo": "service", "branch": "main" },
  "name": "acme-service"
}
```

`201`:

```json
{ "success": true, "data": { "repository": { "_id": "…", "name": "acme-service", "status": "pending" } } }
```

### `POST /repositories/:id/upload`

`multipart/form-data`, field name **`file`**, `.zip` only, limited by `MAX_UPLOAD_MB` (default 50 MB).

`202`:

```json
{
  "success": true,
  "data": {
    "repository": { "_id": "…", "status": "pending" },
    "indexing": true,
    "message": "Archive extracted. Indexing started in the background."
  }
}
```

The ZIP signature is validated, extraction rejects path traversal, and indexing runs in the background.

### `POST /repositories/:id/connect-github`

Requires a stored GitHub token from OAuth or a personal access token.

```json
{ "owner": "acme", "repo": "service", "branch": "main", "name": "Optional display name" }
```

`202` with `{ repository, indexing: true, message }`.

### `POST /repositories/:id/index`

Re-run indexing using stored extracted files. `202`:

```json
{ "success": true, "data": { "repositoryId": "…", "indexing": true, "message": "Indexing started" } }
```

Returns `409 CONFLICT` if indexing is already running, or `400` if the source files are missing.

### `GET /repositories/:id/index-status`

```json
{
  "success": true,
  "data": {
    "repositoryId": "…",
    "status": "indexing",
    "active": true,
    "progress": { "phase": "embedding", "percent": 62, "processed": 310, "total": 500, "message": "Embedding chunks" },
    "stats": { "fileCount": 120, "chunkCount": 310, "languages": [] },
    "lastIndexedAt": null,
    "indexVersion": 1,
    "errorMessage": "",
    "warnings": [],
    "source": "zip",
    "github": null
  }
}
```

Status values: `pending`, `queued`, `extracting`, `scanning`, `indexing`, `ready`, `failed`.

### `GET /repositories/:id`

Full detail including `summary`, `activity`, `recentConversations`, `languages` and the repository itself.

### `DELETE /repositories/:id`

Deletes the repository, indexed files, chunks, architecture report and conversations. Returns `{ deleted: true, id }`. Returns `409` while indexing is active.

---

## Files

### `GET /repositories/:id/files`

Query: `search`, `language`, `layer`, `limit` (max 5000).

```json
{
  "success": true,
  "data": {
    "repositoryId": "…",
    "total": 120,
    "returned": 120,
    "truncated": false,
    "files": [
      {
        "id": "…",
        "path": "src/server.js",
        "name": "server.js",
        "extension": ".js",
        "language": "javascript",
        "size": 1200,
        "lines": 48,
        "layer": "backend",
        "isEntryPoint": true,
        "exports": ["app"],
        "symbolCount": 4,
        "routeCount": 0,
        "apiCallCount": 0
      }
    ],
    "tree": { "name": "", "path": "", "type": "folder", "children": [] },
    "languages": ["javascript"]
  }
}
```

When `search` is supplied, `tree` is `null` and the flat `files` array is filtered by path.

### `GET /repositories/:id/files/content?path=src/server.js`

```json
{
  "success": true,
  "data": {
    "file": {
      "path": "src/server.js",
      "content": "…",
      "hash": "…",
      "language": "javascript",
      "layer": "backend",
      "lines": 48,
      "isEntryPoint": true,
      "imports": ["./app"],
      "resolvedImports": ["src/app.js"],
      "exports": ["start"],
      "symbols": [{ "name": "start", "kind": "function", "line": 12 }],
      "apiCalls": [],
      "routes": []
    },
    "related": {
      "imports": [{ "path": "src/app.js" }],
      "importedBy": [],
      "siblings": [],
      "apiLinks": []
    }
  }
}
```

### `GET /repositories/:id/files/search?q=auth`

```json
{
  "success": true,
  "data": {
    "query": "auth",
    "count": 2,
    "results": [
      {
        "id": "…",
        "path": "src/middleware/auth.js",
        "name": "auth.js",
        "language": "javascript",
        "layer": "backend",
        "lines": 64,
        "line": 18,
        "snippet": "…context around the first match…",
        "matchType": "content"
      }
    ]
  }
}
```

### `GET /repositories/:id/files/relationships?path=src/app.js&depth=2`

`path` and `depth` are optional. Without `path`, the response contains only `graph`. With `path`, it also includes `related` and `impact`.

```json
{
  "success": true,
  "data": {
    "repositoryId": "…",
    "graph": {
      "nodes": [{ "id": "src/app.js", "path": "src/app.js", "layer": "backend", "degree": 4 }],
      "edges": [{ "source": "src/app.js", "target": "src/routes/auth.js" }],
      "stats": { "nodes": 12, "edges": 18 }
    },
    "related": { "file": { "path": "src/app.js" }, "imports": [], "importedBy": [], "siblings": [], "apiLinks": [] },
    "impact": {
      "file": { "path": "src/app.js" },
      "riskLevel": "high",
      "riskScore": 82,
      "summary": "…",
      "directDependents": [{ "path": "src/server.js", "reason": "imports this file" }],
      "dependencies": [],
      "affectedFiles": [{ "path": "src/server.js", "distance": 1, "layer": "backend", "reason": "direct import" }],
      "apiLinks": [],
      "suggestions": ["Run the backend test suite", "…"]
    }
  }
}
```

---

## AI

All AI endpoints require the repository to be `ready`. When no provider is configured, they return `503` with code `AI_NOT_CONFIGURED` — never a fabricated answer.

### `POST /ai/chat`

```json
{
  "repositoryId": "…",
  "message": "How does login work end to end?",
  "conversationId": "optional-existing-conversation"
}
```

```json
{
  "success": true,
  "data": {
    "conversation": { "_id": "…", "title": "How does login work end to end?", "messageCount": 2 },
    "messages": [
      { "_id": "…", "role": "user", "content": "How does login work end to end?", "createdAt": "…" },
      {
        "_id": "…",
        "role": "assistant",
        "content": "The login flow starts in `src/routes/auth.js`…",
        "sources": [{ "path": "src/controllers/authController.js", "startLine": 41, "endLine": 60 }],
        "warnings": [],
        "model": "gpt-4o-mini",
        "provider": "openai",
        "tokenUsage": { "prompt": 2100, "completion": 320, "total": 2420 },
        "latencyMs": 2400
      }
    ],
    "sources": [{ "path": "src/controllers/authController.js", "startLine": 41, "endLine": 60 }],
    "citations": ["src/controllers/authController.js:41-60"],
    "warnings": [],
    "model": "gpt-4o-mini",
    "provider": "openai",
    "usage": { "prompt": 2100, "completion": 320, "total": 2420 },
    "latencyMs": 2400,
    "retrieval": { "chunks": 8, "lexicalOnly": false, "embeddingModel": "text-embedding-3-small" }
  }
}
```

### `GET /ai/conversations?repositoryId=…&page=1&limit=30`

```json
{
  "success": true,
  "data": {
    "conversations": [
      {
        "_id": "…",
        "title": "How does login work?",
        "messageCount": 6,
        "lastMessagePreview": "…",
        "lastMessageAt": "…",
        "repository": { "_id": "…", "name": "acme-service", "status": "ready" }
      }
    ],
    "pagination": { "page": 1, "limit": 30, "total": 1, "pages": 1 }
  }
}
```

### `GET /ai/conversations/:id`

Returns `{ conversation, messages }` with messages sorted oldest first, including sources and usage.

### `DELETE /ai/conversations/:id`

```json
{ "success": true, "data": { "deleted": true, "id": "…" } }
```

### `POST /ai/explain-file`

```json
{
  "repositoryId": "…",
  "path": "src/services/repositoryService.js",
  "question": "Optional specific question"
}
```

Returns `{ answer, sources, warnings, model, provider, usage, latencyMs }`.

### `POST /ai/analyse-project`

```json
{ "repositoryId": "…" }
```

`201` with `{ report }` — generates and stores the architecture report (see below).

### `POST /ai/generate-tests`

```json
{ "repositoryId": "…", "path": "src/utils/format.js", "framework": "jest" }
```

`framework`: `jest`, `vitest`, `mocha`, `pytest`.

```json
{
  "success": true,
  "data": {
    "path": "src/utils/format.js",
    "framework": "jest",
    "generatedBy": "static-analysis",
    "cases": [{ "name": "formatNumber returns a valid result for normal input", "type": "happy path", "expected": "…" }],
    "content": "```js\n// runnable test skeleton\n```",
    "warnings": ["AI provider is not configured — generated a deterministic static test plan."],
    "model": "",
    "provider": "",
    "latencyMs": 12
  }
}
```

`generatedBy` is `ai` or `static-analysis`.

### `POST /ai/impact-analysis`

```json
{ "repositoryId": "…", "path": "src/middleware/auth.js" }
```

```json
{
  "success": true,
  "data": {
    "impact": { "riskLevel": "high", "riskScore": 82, "affectedFiles": [] },
    "explanation": "Changing this middleware affects…",
    "warnings": [],
    "model": "gpt-4o-mini",
    "provider": "openai"
  }
}
```

`explanation` may be empty when AI is not configured; the deterministic `impact` object is still returned.

---

## Architecture

### `GET /architecture/:repositoryId`

Returns the stored report, or `404 REPORT_NOT_FOUND`.

```json
{
  "success": true,
  "data": {
    "report": {
      "_id": "…",
      "summary": "A MERN application with 120 files…",
      "aiNarrative": "…",
      "sections": {
        "overview": { "files": 120, "lines": 8400, "frameworks": ["react", "express"], "entryPoints": ["src/server.js"], "readme": true, "envExample": true, "docker": false, "ci": false, "topDirectories": [{ "name": "src", "files": 90 }] },
        "frontend": { "pages": [], "components": [], "services": [] },
        "backend": { "routes": [{ "method": "POST", "fullPath": "/api/auth/login", "file": "src/routes/auth.js" }], "controllers": [], "models": [] },
        "database": { "models": [{ "name": "User", "path": "src/models/User.js", "fields": [{ "name": "email", "type": "String" }], "refs": [] }] },
        "auth": { "files": [], "jwt": true, "passwordHashing": true },
        "security": { "helmet": true, "cors": true, "rateLimit": true, "validation": true, "sanitization": true, "bcrypt": true, "jwt": true },
        "tests": { "count": 6, "files": [] },
        "recommendations": ["…"]
      },
      "diagrams": {
        "system": "flowchart TD\n…",
        "frontend": "flowchart TD\n…",
        "backend": "flowchart TD\n…",
        "database": "erDiagram\n…",
        "api": "flowchart LR\n…",
        "auth": "sequenceDiagram\n…"
      },
      "metadata": { "generatedBy": "static-analysis", "fileCount": 120, "chunkCount": 640, "model": "" },
      "generatedAt": "…"
    }
  }
}
```

### `POST /architecture/:repositoryId/generate`

Regenerates the report from the current index and stores it. Returns `201` with `{ report }`.

---

## Settings

### `GET /settings`

```json
{
  "success": true,
  "data": {
    "settings": {
      "theme": "light",
      "ai": {
        "provider": "openai",
        "baseUrl": "https://api.openai.com/v1",
        "model": "gpt-4o-mini",
        "embeddingModel": "text-embedding-3-small",
        "temperature": 0.2,
        "maxTokens": 1800,
        "embeddingEnabled": true,
        "apiKeySet": true,
        "keySource": "user"
      },
      "github": { "connected": true, "username": "ada", "connectedAt": "…" },
      "notifications": { "indexingAlerts": true, "productUpdates": false, "weeklyDigest": false }
    },
    "aiConfigured": true,
    "githubConnected": true
  }
}
```

### `PUT /settings`

All fields optional. Profile, password, theme, AI and GitHub can be combined.

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "theme": "light",
  "currentPassword": "old",
  "newPassword": "new-and-long",
  "ai": {
    "provider": "openai",
    "baseUrl": "https://api.openai.com/v1",
    "model": "gpt-4o-mini",
    "embeddingModel": "text-embedding-3-small",
    "temperature": 0.2,
    "maxTokens": 1800,
    "embeddingEnabled": true,
    "apiKey": "sk-…"
  },
  "githubToken": "ghp_…",
  "notifications": {
    "indexingAlerts": true,
    "productUpdates": false,
    "weeklyDigest": false
  }
}
```

Special flags:

- `ai.clearApiKey: true` removes the stored key.
- `disconnectGithub: true` removes the stored token.
- Theme accepts `light`, `dark` or `system`; `light` is the default. Notification preferences are persisted but do not send email.

Returns the refreshed `settings`, updated `user`, `aiConfigured` and `githubConnected`.

### `POST /settings/ai/test`

Performs a minimal chat completion against the resolved provider.

```json
{ "success": true, "data": { "ok": true, "model": "gpt-4o-mini", "latencyMs": 640 } }
```

Returns `400 AI_NOT_CONFIGURED` if no provider is available, or `AI_PROVIDER_ERROR` if the upstream call fails.

---

## GitHub

### `GET /github/status`

Checks the stored token against GitHub, refreshes the username, and clears the token when GitHub reports it invalid or revoked.

```json
{
  "success": true,
  "data": {
    "connected": true,
    "username": "ada",
    "connectedAt": "…",
    "validationError": "",
    "oauthConfigured": true
  }
}
```

### `GET /github/oauth/start`

Authenticated. Returns an authorize URL containing a signed, purpose-scoped `state` token that expires in 10 minutes. Returns `400 GITHUB_OAUTH_NOT_CONFIGURED` when the server has no OAuth client credentials.

```json
{ "success": true, "data": { "url": "https://github.com/login/oauth/authorize?…", "configured": true } }
```

### `GET /github/oauth/callback`

Public GitHub redirect target. Exchanges the code, encrypts the token server-side, then redirects to `${FRONTEND_URL}/github?github=connected&username=…`. Failures redirect with `github=error&message=…`. Tampered or expired state is rejected.

### `POST /github/disconnect`

Authenticated. Removes the stored GitHub token and username.

```json
{ "success": true, "data": { "connected": false } }
```

### `GET /github/account`

Returns the authenticated GitHub profile for the stored token.

### `GET /github/repos?page=1`

```json
{
  "success": true,
  "data": {
    "repositories": [
      {
        "fullName": "acme/service",
        "owner": "acme",
        "name": "service",
        "private": true,
        "defaultBranch": "main",
        "description": "…",
        "stars": 12,
        "updatedAt": "…"
      }
    ]
  }
}
```

### `GET /github/repos/:owner/:repo`

Returns repository metadata (`full_name`, `default_branch`, `private`, `html_url`, `description`, `stargazers_count`, …).

### `GET /github/repos/:owner/:repo/branches`

```json
{ "success": true, "data": { "branches": [{ "name": "main", "sha": "…" }] } }
```

### `GET /github/parse-url?url=…`

Authenticated. Parses a GitHub repository URL or `owner/repo` shorthand. Invalid URLs and invalid owner/repo segments return `400 VALIDATION_ERROR`.

```json
{
  "success": true,
  "data": {
    "repository": {
      "owner": "octocat",
      "repo": "Hello-World",
      "branch": "main",
      "url": "https://github.com/octocat/Hello-World/tree/main"
    }
  }
}
```

### `GET /github/public/:owner/:repo`

Authenticated. Fetches public repository metadata and branches without requiring a stored GitHub token. A connected token is used when available. GitHub rate-limit and not-found errors are returned as meaningful API errors.

---

## Persisted test plans

### `GET /ai/test-plans?repositoryId=…`

Authenticated and owner-scoped. Returns up to 50 generated plans, newest first. Generated plans are suggestions; they are not executed test results.

```json
{
  "success": true,
  "data": {
    "plans": [
      {
        "_id": "…",
        "filePath": "src/utils/math.js",
        "framework": "jest",
        "generatedBy": "static-analysis",
        "status": "generated",
        "title": "Test plan for math.js",
        "caseCount": 5,
        "content": "…",
        "warnings": [],
        "createdAt": "…"
      }
    ]
  }
}
```

`POST /ai/generate-tests` keeps its original response fields and adds `testPlanId` and `caseCount`.

---

## Activity and analytics

### `GET /activity`

Authenticated and user-scoped. Query parameters: `page`, `limit`, `category`, `status`, `days`, `from`, `to`, `search`, `repositoryId`.

```json
{
  "success": true,
  "data": {
    "events": [
      {
        "_id": "…",
        "category": "indexing",
        "type": "indexing.completed",
        "status": "success",
        "repositoryName": "api-service",
        "message": "Indexed 42 files into 168 chunks",
        "metadata": { "fileCount": 42 },
        "createdAt": "…"
      }
    ],
    "pagination": { "page": 1, "limit": 30, "total": 12, "pages": 1 },
    "range": { "from": "…", "to": "…" },
    "summary": { "total": 12, "failures": 1, "categories": { "indexing": 4 }, "range": {} }
  }
}
```

### `GET /analytics/workspace`

Authenticated and scoped to the caller's workspace. Query parameters: `days` (1–365), `from`, `to`. All values are derived from stored data; empty arrays mean no records in the range.

```json
{
  "success": true,
  "data": {
    "period": { "from": "…", "to": "…", "days": 30 },
    "metrics": [
      { "key": "repositories", "label": "Total repositories", "value": 3, "trend": null }
    ],
    "charts": {
      "indexingActivity": [],
      "filesOverTime": [],
      "languageDistribution": [],
      "repositorySizes": [],
      "conversationActivity": [],
      "testActivity": [],
      "architectureActivity": [],
      "usageTrends": []
    },
    "recentActivity": []
  }
}
```

---

## Design management

### `GET /design/theme`

Public. Returns the single active global identity, its full presentation tokens and no secrets.

```json
{
  "success": true,
  "data": {
    "preset": "obsidian-glass",
    "activeTheme": "obsidian-glass",
    "label": "Obsidian Glass",
    "description": "Deep midnight-navy glass with electric blue and cyan ambient lighting.",
    "identity": {
      "style": "Deep midnight-navy glass",
      "surfaceStyle": "Transparent navy glass panels with electric-blue reflections",
      "navigation": "Dark translucent navigation with glowing blue active states",
      "typography": "Crisp professional typography on deep navy",
      "buttonStyle": "Electric-blue gradient actions with soft cyan glow",
      "inputStyle": "Smoked navy fields with glowing blue focus ring",
      "modalStyle": "Layered midnight glass dialog with thin cyan hairline",
      "hoverStyle": "Smooth elevated glass lift with cyan border highlight",
      "animationStyle": "Flowing particle wave, glass border glow and elegant page reveals",
      "palette": ["#030712", "#0b1220", "#111c30", "#38bdf8", "#22d3ee"]
    },
    "glass": { "blur": "22px", "background": "rgba(8, 17, 32, 0.68)", "border": "rgba(56, 189, 248, 0.20)", "opacity": 0.72 },
    "motion": { "duration": 520, "easing": "cubic-bezier(0.22, 1, 0.36, 1)", "reveal": "glass-rise", "hoverLift": -4 },
    "updatedAt": null,
    "tokens": {
      "dark": { "primary": "#38bdf8", "background": "#030712", "surface": "#0b1220", "card": "rgba(9, 18, 33, 0.72)", "chartSeries": "#38bdf8, #22d3ee, #60a5fa, #818cf8, #34d399, #93c5fd" },
      "light": { "primary": "#0284c7", "background": "#f4f9ff", "surface": "#ffffff" }
    }
  }
}
```

---

## Administration

All `/admin/*` endpoints require authentication **and** a freshly loaded MongoDB user with `role: 'admin'` and `isActive: true`. A non-admin receives `403 FORBIDDEN`; an anonymous request receives `401 UNAUTHORIZED`. There is no seeded credential and no public self-promotion. The first administrator is provisioned with `CONFIRM_ADMIN_BOOTSTRAP=yes npm run admin:bootstrap` from the backend (see `README.md` for the complete Windows PowerShell commands and safety flags).

### `GET /admin/session`

Returns the freshly loaded MongoDB user for an active administrator session. The frontend calls this after restoring `/auth/me` so the admin layout is only rendered after a backend role check.

### `GET /admin/summary`

Returns real platform totals and a generation timestamp.

### `GET /admin/users`

Query parameters: `page`, `limit`, `search`, `role`, `status`. Returns users with repository/conversation/activity counts and pagination.

### `GET /admin/users/:id`

Returns one user with usage counts and up to 12 recent activity events.

### `PATCH /admin/users/:id`

Body: `{ "role": "user" | "admin", "isActive": true | false }`. At least one field is required. An admin cannot change their own role/status or remove the last active administrator. Every successful change writes an audit record.

### `GET /admin/activity`

Same shape as `/activity`, but platform-wide. Supports `userId` in addition to the normal filters.

### `GET /admin/audit-logs`

Returns append-only administrative audit records with pagination. Validated filters: `action`, `admin`, `targetUser`, `from`, `to`, `page` and `limit` (maximum 100). The response is `{ logs, pagination }`.

### `GET /admin/projects`

Query parameters: `page`, `limit`, `search`, `status`, `source`. Returns all indexed projects with owner, source, health, file counts and pagination.

### `GET /admin/analysis`

Query parameters: `page`, `limit`, `type`, `search`, `days`. Returns real AI conversations, architecture reports and test plans from the selected period.

### `GET /admin/analytics`

Query parameter: `days`. Returns platform metrics plus activity-by-day, activity-by-category and activity-by-status series derived from stored records.

### `GET /admin/settings`

Returns the active theme identity, enabled capabilities and the admin API surface. Never includes environment variables or secrets.

### `GET /admin/design`

Returns the current theme plus exactly four preset definitions (`obsidian-glass`, `crystal-white`, `graphite-luxury`, `monochrome-fusion`) and available modes.

### `PUT /admin/design`

Body: `{ "preset": "obsidian-glass", "mode": "dark", "tokens": { "primary": "#38bdf8" } }`. `preset` must be one of the four published ids. `mode` is optional; when omitted, the flat token patch applies to both themes. To patch both modes with different values in one atomic write, send `{ "tokens": { "dark": { "primary": "#38bdf8" }, "light": { "primary": "#0284c7" } } }`.

The only writable keys are the eight hex colors `primary`, `accent`, `background`, `surface`, `surfaceAlt`, `border`, `text` and `muted`. The Design Studio filters the full catalog down to these keys before publishing. The validator also accepts the catalog's derived keys for read-only round trips, but never persists them; arbitrary keys such as `secret` and non-hex values such as `glassBlur` or `chartSeries` are rejected with `422 VALIDATION_ERROR` before any write, so the previous theme remains active. Every successful change is audited.

### `POST /admin/design/reset`

Deletes the stored override and restores `obsidian-glass`. User-level `dark|light|system` preferences are unaffected.

### `GET /admin/ai-usage`

Returns only persisted AI activity. Assistant `Message` records, AI-generated `TestPlan` records, AI-backed `ArchitectureReport` records and provider-bearing `ActivityEvent` records are deduplicated by identity. Shape:

```js
{
  totals: { requests, successful, failed, promptTokens, completionTokens, totalTokens, avgLatencyMs },
  byDay: [{ date, requests, tokens, failures }],
  byProvider: [{ provider, requests, tokens }],
  byModel: [{ provider, model, requests, tokens }],
  byUser: [{ userId, name, email, requests, tokens }],
  recent: [{ id, source, user, repository, provider, model, status, latencyMs, tokens, createdAt }]
}
```

No API key, access token, environment variable or private repository credential is included.

### `GET /admin/system/health`

Returns live process, database and indexing health:

```js
{
  status: 'operational' | 'degraded',
  uptimeSeconds, timestamp,
  database: { status, state, host },
  indexing: { ready, failed, processing, total },
  memory: { rssMb, heapUsedMb, heapTotalMb },
  environment, version
}
```

The database host is reported without credentials.

### `GET /admin/security`

Returns a non-secret posture summary:

```js
{
  passwordHashing: 'bcrypt',
  bcryptRounds,
  jwt: { expiresIn, cookieHttpOnly: true, cookieSameSite, secureCookies },
  rateLimits: { global, auth, ai },
  corsOrigins: { count, list },
  adminAccounts: { total, active, suspended },
  userAccounts: { total, active, suspended },
  sessionPolicy: { remoteRevocation: false, note: '...' },
  recentAdminActions: [{ id, action, summary, admin, targetUser, targetRepository, metadata, createdAt }]
}
```

### `GET /admin/projects/:id`

Returns one repository with its owner and real workspace counts. Invalid ids return `400`; missing repositories return `404`.

```js
{
  project: {
    id, name, description, source, status, archived,
    owner: { id, name, email, role },
    counts: { files, chunks, conversations, messages, testPlans, architectureReports },
    indexing: { status, progress, error, lastIndexedAt },
    github: { /* safe metadata only */ } | null,
    createdAt, updatedAt
  }
}
```

### `PATCH /admin/projects/:id`

Body: `{ "archived": true | false }`. This is the safe alternative to destructive removal: it archives or restores a repository and writes `repository.archived` / `repository.restored` audit records plus an activity event. It never drops collections.

### `DELETE /admin/users/:id`

Body: `{ "confirm": "DELETE" }`. Explicit confirmation is required. The backend blocks self-deletion, admin targets and removal of the last active administrator. It removes the target's owned workspace data in dependency order and writes an audit record. Missing confirmation or an invalid id returns `400`; forbidden targets return `403`.
