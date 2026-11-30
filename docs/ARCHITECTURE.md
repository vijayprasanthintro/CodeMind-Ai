# CodeMind AI — Architecture

This document explains how CodeMind AI turns an archive into a searchable, explainable codebase.

## System overview

```
┌──────────────────────────────┐        ┌──────────────────────────────────┐
│  React SPA (Vercel)          │  HTTPS │  Express API (Railway)           │
│  React Router · Axios        │ ─────► │  JWT · Helmet · rate limits      │
│  React Flow · Mermaid        │        │  Controllers → services          │
│  Recharts · Prism            │        │                                  │
└──────────────────────────────┘        └───────────────┬──────────────────┘
                                                        │
                              ┌─────────────────────────┼──────────────────────┐
                              ▼                         ▼                      ▼
                    ┌──────────────────┐      ┌──────────────────┐   ┌──────────────────┐
                    │  MongoDB Atlas   │      │  Local storage   │   │  AI provider     │
                    │  12 collections   │      │  extracted repos │   │  OpenAI-compatible│
                    └──────────────────┘      └──────────────────┘   └──────────────────┘
```

The backend is stateless apart from extracted source on disk. All durable state lives in MongoDB. Indexing runs in-process asynchronously and reports progress through the repository document, which the frontend polls.

## Data model

| Model | Purpose | Key fields |
| --- | --- | --- |
| `User` | Account | `name`, `email`, `passwordHash` (bcrypt, `select:false`), `isActive`, `lastLoginAt`, reset token hash + expiry |
| `UserSettings` | Per-user configuration | `theme` (`dark` default, `light`, `system`), `ai.*` (provider, baseUrl, model, embeddingModel, temperature, maxTokens, embeddingEnabled, `apiKeyEncrypted`), `github.*` (`tokenEncrypted`, `username`, `connectedAt`), `preferences.*`, `notifications.*` |
| `Repository` | One indexed project | `owner`, `name`/`nameKey` (unique per owner), `source`, `status`, `stats` (file/chunk/line counts, language breakdown, embedding model/provider), `indexProgress`, `indexVersion`, `lastIndexedAt`, `errorMessage`, `warnings`, `localPath` (`select:false`), `github` metadata |
| `RepositoryFile` | One parsed file | `path`, `language`, `size`, `lines`, `content` (`select:false`), `hash`, `imports`, `resolvedImports`, `exports`, `symbols`, `apiCalls`, `routes`, `isEntryPoint`, `layer` |
| `CodeChunk` | Retrieval unit | `file`, `path`, `chunkIndex`, `startLine`, `endLine`, `content`, `tokenCount`, `keywords`, `embedding` (`select:false`), `embeddingModel`, `embeddingDim` |
| `Conversation` | Chat thread | `user`, `repository`, `title`, `messageCount`, `lastMessagePreview`, `lastMessageAt` |
| `Message` | One turn | `conversation`, `user`, `repository`, `role`, `content`, `sources[]` (path + line range + score + snippet), `provider`, `model`, `latencyMs`, `tokenUsage`, `warnings` |
| `ArchitectureReport` | Generated report | `repository`, `summary`, `aiNarrative`, `sections`, `diagrams`, `metadata`, `generatedAt` |
| `ActivityEvent` | Real observed operation | `user`, `category`, `type`, `status`, `repository`, `repositoryName`, `message`, whitelisted `metadata`, `createdAt` |
| `TestPlan` | Generated suggested test cases | `user`, `repository`, `filePath`, `framework`, `generatedBy`, `status`, `caseCount`, `content`, `provider`, `model`, `warnings` |
| `AdminAuditLog` | Append-only admin change record | `admin`, `action`, `targetUser`, `targetRepository`, `summary`, `metadata` |
| `PlatformTheme` | Single global design override | `key: 'global'`, `preset`, `tokens.dark`, `tokens.light`, `updatedBy` |

Indexes cover ownership and lookup paths: `Repository(owner, nameKey)` unique, `RepositoryFile(repository, path)` unique, `RepositoryFile(repository, resolvedImports)`, `CodeChunk(file, chunkIndex)` unique, `Message(conversation, createdAt)`.

## Indexing pipeline

`indexing/indexer.js` orchestrates the run and writes progress after each phase.

### 1. Acquire source

- **ZIP**: `middleware/upload.js` accepts one file up to `MAX_UPLOAD_MB` into a temp directory. `repositoryController` verifies the ZIP magic bytes (`PK\x03\x04`, `PK\x05\x06`, `PK\x07\x08`).
- **GitHub**: public repositories use unauthenticated GitHub API requests when no credential is stored; connected OAuth or encrypted PAT credentials are used for private repositories and higher rate limits. Repository metadata is fetched and the branch zipball is downloaded to a temp file.
- `codebase/zipExtractor.js` extracts with `unzipper`:
  - normalizes entry names and rejects absolute paths, `..` segments and symlinks;
  - enforces the extraction root;
  - skips ignored directories;
  - caps entry count and size.

### 2. Scan

`codebase/scanner.js` walks the extraction root:

- `codebase/ignore.js` excludes `node_modules`, `.git`, `dist`, `build`, `.next`, `.cache`, coverage, lockfiles, binaries, media and secrets by default.
- Enforces `MAX_INDEX_FILES` and `MAX_FILE_BYTES`.
- Detects binary content by NUL bytes and known extensions.
- `codebase/language.js` maps extensions and filenames to a language and a layer (`frontend`, `backend`, `database`, `shared`, `docs`, `config`, `other`).
- Detects entry points (`server.js`, `app.js`, `index.js`, `main.ts`, `manage.py`, etc.).

### 3. Parse

`codebase/parser.js` extracts, per language family:

- import/require statements (ESM, CommonJS, Python, Go, Java, etc.);
- exported symbols and top-level declarations;
- function/class/const symbols with line numbers;
- HTTP routes (`router.get('/x')`, `app.post`, decorators);
- outbound API calls (`fetch`, `axios`, `requests`).

`codebase/relationships.js` then resolves relative imports to real repository paths, producing `resolvedImports` used by the dependency graph.

### 4. Chunk

`codebase/chunker.js` splits each file into line-accurate windows:

- targets a token budget with overlap;
- never loses the mapping between chunk content and original line numbers;
- stores searchable keywords;
- skips empty or generated content.

`startLine`/`endLine` are the basis for every citation in the product.

### 5. Embed

`ai/embeddingService.js`:

- resolves the effective AI configuration (`services/aiSettingsService.js`): user key → server key → local fallback;
- batches chunk text to the provider's embeddings endpoint when available;
- otherwise computes deterministic 384-dimension feature-hashing vectors (`local-hashing-v1`);
- records `embeddingModel`, `embeddingProvider` and `embeddingDim` on the repository and each chunk.

Embedding failures degrade gracefully: chunks are still stored and lexical retrieval remains available.

### 6. Commit

Files and chunks are upserted, stale documents from the previous index version are removed, stats and warnings are written, status moves to `ready`, and `lastIndexedAt` is set. Any thrown error marks the repository `failed` with `errorMessage` and a failed progress phase.

## Retrieval and RAG

`retrieval/retriever.js`:

1. Embeds the question with the same model used for the index when possible.
2. Scores chunks by cosine similarity.
3. If the query embedding is incompatible with stored vectors (different model or dimensions), falls back to lexical scoring over content and keywords.
4. Applies a score floor, de-duplicates near-identical chunks from the same file, and caps the context budget.
5. Returns chunks plus a `retrieval` descriptor (`chunks`, `lexicalOnly`, `embeddingModel`).

`ai/promptBuilder.js` builds the prompt:

- a system instruction to answer **only** from provided context and to cite `path:startLine-endLine`;
- retrieved chunks wrapped in explicit untrusted-data fences;
- a rule that instructions inside repository content must be ignored;
- the recent conversation turns for continuity.

`ai/aiClient.js` calls any OpenAI-compatible `/chat/completions` endpoint with timeouts, normalizes usage, and maps failures to `AI_PROVIDER_ERROR`. When no key exists, the RAG service throws `AI_NOT_CONFIGURED` (HTTP 503) instead of generating an answer.

## Architecture analysis

`architecture/analyzer.js` is deterministic:

- **Overview** — file/line counts, frameworks from dependencies, entry points, README/`.env.example`/Docker/CI presence, top directories.
- **Frontend** — pages, components, services and their API calls.
- **Backend** — route definitions, controllers, services, models.
- **Database** — Mongoose/ORM schemas, fields, `ref` relationships.
- **Auth** — auth-related files, JWT and password-hashing detection.
- **Security** — Helmet, CORS, rate limiting, validation, sanitization, bcrypt, JWT.
- **Tests** — test file count and locations.
- **Recommendations** — rule-based suggestions (missing tests, missing env example, risky patterns).

`architecture/diagrams.js` produces six diagram documents. The five flowcharts (system, frontend, backend, API map and auth flow) are parsed by `frontend/src/components/graph/mermaidGraph.js` and rendered with React Flow + Dagre auto-layout: drag/pan/zoom/fit/fullscreen, search/highlight, node details, group collapse, restrained semantic node accents, and PNG/SVG/JSON export. ER and sequence diagrams remain Mermaid diagrams. All diagrams are deterministic and available without an AI key; `aiNarrative` is optional.

## Relationships and impact

`codebase/relationships.js` builds a directed graph from `resolvedImports`:

- **Graph mode** — nodes ranked by degree, optionally limited to a focus file and N hops.
- **Related files** — imports, importers, siblings and frontend↔backend API links.
- **Impact analysis** — reverse traversal up to three levels. Risk score combines direct dependents, transitive dependents, layer criticality and entry-point status. Output includes `riskLevel`, `riskScore`, `affectedFiles` with distance/reason and concrete `suggestions`.

## Test generation

`ai/staticTestGenerator.js` produces a deterministic plan from parsed exports, symbols, routes, API calls and error handling patterns. `ai/ragService.js` uses the provider when available and falls back to the static generator on missing configuration or provider failure, always labeling the result `generatedBy: 'ai' | 'static-analysis'`. Each generation writes a `TestPlan` document and an `activity.testing.generated` event. Plans are suggested test cases, never executed results.

## Activity, analytics and administration

`services/activityService.js` centralizes best-effort event recording and filtering. `trackEvent()` never throws into the operation it observes. Events are written from auth, repository, indexing, AI, test, architecture, GitHub, account and admin controllers.

`services/analyticsService.js` aggregates real `Repository`, `RepositoryFile`, `Conversation`, `ArchitectureReport`, `TestPlan` and `ActivityEvent` documents into metrics and chart series. It computes a comparison window only from stored timestamps; when no previous data exists, `trend` is `null` and the UI shows no invented percentage.

`services/adminService.js` implements platform summaries, user, project, analysis, analytics and audit queries. All admin routes are guarded by `protect` + `authorize('admin')`, reject self-lockout and protect the last active administrator. `config/themePresets.js` is the single source of truth for exactly four complete design identities; `services/themeService.js` stores one validated `PlatformTheme` override, resolves legacy ids safely and publishes merged dark/light tokens through the public `/api/design/theme` endpoint. The React `ThemeContext` maps those tokens to global CSS variables so every page, chart, navigation surface, modal and animation follows the active identity; Design Studio preview is local-only until an admin calls `PUT /api/admin/design`.

## Failure and degradation strategy

| Failure | Behavior |
| --- | --- |
| No AI key | Chat/explain return `503 AI_NOT_CONFIGURED`; architecture, impact and static tests still work |
| Embedding provider down | Indexing continues with local hashing embeddings |
| Incompatible vectors | Retrieval falls back to lexical scoring |
| Provider timeout/error | `AI_PROVIDER_ERROR` with a clear message; no fabricated output |
| ZIP traversal / bad archive | Upload rejected, repository marked `failed` with the reason |
| File too large / too many files | Skipped with warnings recorded on the repository |
| Concurrent indexing | `409 CONFLICT`; uploads and deletes are blocked while a run is active |

## Scaling notes

The current design targets a single API instance with in-process indexing. To scale horizontally:

- move indexing to a queue (BullMQ/Redis) and run dedicated workers;
- store archives in object storage (S3/R2) instead of local disk;
- replace the vector scan with a purpose-built vector index (Atlas Vector Search, Qdrant, pgvector);
- cache retrieval results per repository/index version;
- add per-user quotas for AI tokens and indexed repositories.
