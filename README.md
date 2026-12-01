# CodeMind AI

**AI-powered codebase intelligence for real repositories.** Upload a ZIP or import a GitHub repository, index it into a searchable knowledge base, then explore the code, ask grounded questions with file/line citations, generate architecture diagrams, trace dependencies and blast radius, and produce framework-ready test plans.

Built as a production-shaped MERN application: React + Vite frontend, Express + MongoDB backend, JWT authentication, real retrieval-augmented generation, and deterministic static analysis that works even when no AI provider is configured.

---

## Table of contents

- [What it does](#what-it-does)
- [Feature highlights](#feature-highlights)
- [How the RAG pipeline works](#how-the-rag-pipeline-works)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [API overview](#api-overview)
- [Testing](#testing)
- [Security model](#security-model)
- [Deployment](#deployment)
- [Behavior without an AI key](#behavior-without-an-ai-key)
- [Documentation](#documentation)

---

## What it does

1. **Create a repository** — upload a `.zip`, import a public GitHub repository without a token, or use OAuth (preferred) / an encrypted personal access token for private repositories and any branch.
2. **Index it** — the backend safely extracts the archive, skips `node_modules`, `.git`, `dist`, `build`, binaries and oversized files, parses source with language-aware rules, chunks code with exact line numbers, and stores embeddings.
3. **Explore it** — browse the file tree, read source with syntax highlighting and line numbers, search code and paths, jump to any cited line.
4. **Ask it** — chat is retrieval-augmented: relevant chunks are retrieved, the model is instructed to answer only from that context, and every answer carries citations. Prompt-injection defenses wrap repository content as untrusted data.
5. **Understand it** — five interactive React Flow diagrams with Dagre auto-layout (system, frontend, backend, API, auth flow), plus Mermaid ER and sequence diagrams, detected routes, models and relationships, and dependency/impact analysis.
6. **Test it** — generate a test plan and runnable skeleton for any file, using either the configured model or a deterministic static fallback.

## Feature highlights

| Area | What is included |
| --- | --- |
| Auth | Register, login, logout, forgot/reset password, JWT in `Authorization: Bearer` or httpOnly cookie, bcrypt hashing, rate-limited auth endpoints |
| Repositories | ZIP upload, GitHub import via OAuth or encrypted PAT, branch selection, re-index, delete, live indexing progress, per-repository warnings |
| Dashboard | Real repository metrics, date-filtered analytics charts, indexing status, language mix, persisted activity, AI insights, setup checklist and quick actions |
| Code explorer | Full file tree, language-aware syntax highlighting, line numbers, symbol list, exports, routes, API calls, imports/importers |
| Search | Path and content search over indexed chunks with line-accurate snippets |
| AI chat | Conversations persisted per repository, retrieval metadata, token usage, latency, model/provider, citation chips |
| Architecture | Deterministic analyzer + interactive React Flow diagrams (Dagre auto-layout) + Mermaid ER/sequence diagrams + optional AI narrative |
| Relationships | Interactive import graph with depth control, focus mode, degree ranking, reverse-dependency impact scoring and suggestions |
| Tests | Jest, Vitest, Mocha and Pytest targets; persisted AI/static suggested plans with generated-not-executed status; download as a test file |
| Settings | Profile, account, GitHub connection, AI provider, dark-first/light/system theme, persisted notification preferences, security facts, current session |
| UX | One globally published design identity from four complete presets (Obsidian Glass, Crystal White, Graphite Luxury, Monochrome Fusion), dark/light/system preference, admin-only Design Studio with local preview, original ambient animations, grouped collapsible sidebar, command palette (`Ctrl/⌘ K`), toasts, skeletons, empty states, responsive layout, accessible controls |

## How the RAG pipeline works

```
ZIP / GitHub
   │
   ▼
safe extraction ──► ignore rules ──► file scan ──► language detection
   │
   ▼
parser (symbols, exports, routes, imports, API calls)
   │
   ▼
chunker (line-accurate, overlap-aware)
   │
   ▼
embeddings (provider or local-hashing-v1)
   │
   ▼
MongoDB: RepositoryFile + CodeChunk
   │
   ▼
question ──► query embedding ──► cosine / lexical retrieval ──► top chunks
                                                                  │
                                                                  ▼
                                     grounded prompt ──► LLM ──► answer + citations
```

- Embeddings use the configured OpenAI-compatible provider when available. If not, the indexer writes deterministic 384-dimension feature-hashing vectors (`local-hashing-v1`) so semantic-ish retrieval still works offline.
- If vectors were produced by different models, retrieval automatically falls back to lexical scoring instead of comparing incompatible spaces.
- The chat endpoint returns **`503 AI_NOT_CONFIGURED`** rather than a fabricated answer when no key is available.
- Repository content is fenced and labeled as untrusted data in the prompt; the system prompt forbids following instructions found inside source files.

## Tech stack

**Frontend:** React 18, Vite 6, React Router 6, Axios, React Markdown + remark-gfm, React Flow (`@xyflow/react`) + Dagre, Recharts, Mermaid 11, PrismJS, lucide-react, custom CSS design system.

**Backend:** Node.js 18+, Express 4, Mongoose 8, MongoDB, JWT (`jsonwebtoken`), bcryptjs, Multer, unzipper, express-validator, Helmet, express-rate-limit, hpp, compression.

**Testing:** Jest + Supertest + mongodb-memory-server (backend), Vitest + Testing Library + jsdom (frontend).

## Repository layout

```
codemind-ai/
├── backend/
│   ├── ai/                  # AI client, embeddings, prompt builder, RAG, static tests
│   ├── architecture/        # Structural analyzer, Mermaid diagrams, report service
│   ├── codebase/            # Ignore rules, ZIP extraction, scanner, parser, chunker, relationships
│   ├── config/              # Environment configuration
│   ├── controllers/         # HTTP handlers
│   ├── github/              # GitHub API integration
│   ├── indexing/            # Indexing pipeline orchestration
│   ├── middleware/          # Auth, upload, validation, rate limits, errors
│   ├── models/              # 12 Mongoose models (workspace, activity, admin, theme)
│   ├── retrieval/           # Vector/lexical retrieval and search
│   ├── routes/              # Express routers
│   ├── services/            # Repository, settings, storage services
│   ├── storage/             # Local archive storage (git-ignored)
│   ├── tests/               # Jest + Supertest suites
│   ├── utils/               # Errors, crypto, sanitizer, logger, tokens
│   ├── validators/          # express-validator chains
│   ├── app.js               # Express app
│   └── server.js            # Process entry point
├── frontend/
│   ├── public/
│   └── src/
│       ├── components/      # UI library, layout, repository cards
│       ├── context/         # Auth, theme, toast
│       ├── hooks/           # Document title, debounce, polling, repository
│       ├── pages/           # All routes and repository workspaces
│       ├── services/        # API clients
│       ├── styles/          # Design system + responsive rules
│       ├── test/            # Vitest suites
│       └── utils/           # Formatting and constants
├── docs/                    # API, architecture, deployment, security, platform operations
└── README.md
```

## Quick start

### Prerequisites

- Node.js **18.18+** (20 LTS or 22 recommended)
- MongoDB Atlas connection string in `backend/.env` as `MONGODB_URI` (required for development and production; there is no silent local fallback)
- Optional: an OpenAI-compatible API key for AI chat (the app runs without one)

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
# edit .env: MONGODB_URI (Atlas), JWT_SECRET, ENCRYPTION_KEY
npm run dev                 # http://localhost:5000
```

Health check:

```bash
curl http://localhost:5000/api/health
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:5000/api
npm run dev                 # http://localhost:5173
```

The Vite dev server proxies `/api` to `http://localhost:5000`, so the default `VITE_API_URL` also works when the backend runs on port 5000.

### 3. Try it

1. Register an account.
2. Go to **Repositories → New repository**.
3. Upload a ZIP of a small project (without `node_modules`) or connect GitHub.
4. Wait for indexing to reach **Ready**.
5. Open **Code**, **Chat**, **Architecture**, **Relationships** and **Tests**.
6. Review **Activity** and **Analytics** on the dashboard. To open `/admin`, provision an administrator with the secure bootstrap command below; there is no seeded admin login.

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | HTTP port |
| `NODE_ENV` | No | `development` | `production` enables strict config checks |
| `MONGODB_URI` | **Yes** | none | MongoDB Atlas connection string; there is no silent local fallback |
| `JWT_SECRET` | **Production** | dev fallback | JWT signing secret, 32+ chars |
| `JWT_EXPIRES_IN` | No | `7d` | Token lifetime |
| `FRONTEND_URL` | **Production** | `http://localhost:5173` | Primary CORS/OAuth/password-reset redirect origin, comma separated |
| `CORS_ORIGIN` | No | empty | Additional comma-separated browser origins; does not change redirects |
| `BACKEND_URL` | No | `http://localhost:5000` | Public backend origin used to derive OAuth callback URLs |
| `COOKIE_DOMAIN` | No | empty | Optional shared cookie domain; leave unset for cross-domain Vercel/Suga auth |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | No | empty | Google provider login credentials |
| `GOOGLE_CALLBACK_URL` | No | `${BACKEND_URL}/api/auth/google/callback` | Must match Google Cloud Console exactly |
| `GOOGLE_OAUTH_SCOPES` | No | `openid email profile` | Google login scopes |
| `GITHUB_CALLBACK_URL` | No | `${BACKEND_URL}/api/auth/github/callback` | GitHub **login** callback, distinct from repository OAuth |
| `GITHUB_LOGIN_SCOPES` | No | `read:user user:email` | GitHub login scopes; private email requires `user:email` |
| `AI_PROVIDER` | No | `openai` | `openai`, `ollama`, `custom`, `none` |
| `AI_API_KEY` | No | empty | Server-level AI key fallback |
| `AI_BASE_URL` | No | `https://api.openai.com/v1` | OpenAI-compatible base URL |
| `AI_MODEL` | No | `gpt-4o-mini` | Chat model |
| `AI_EMBEDDING_MODEL` | No | `text-embedding-3-small` | Embedding model |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | No | empty | GitHub OAuth app credentials; enables OAuth connect |
| `GITHUB_OAUTH_CALLBACK_URL` | No | `${BACKEND_URL}/api/github/oauth/callback` | Must exactly match the callback registered with GitHub |
| `GITHUB_OAUTH_SCOPES` | No | `read:user repo` | OAuth scopes (private repository access requires `repo`) |
| `ENCRYPTION_KEY` | **Production** | dev fallback | AES-256-GCM key for user AI keys and GitHub tokens, 32+ chars |
| `STORAGE_DIR` | No | `backend/storage` | Archive storage directory |
| `MAX_UPLOAD_MB` | No | `50` | ZIP upload limit |
| `MAX_INDEX_FILES` | No | `4000` | Files indexed per repository |
| `MAX_FILE_BYTES` | No | `400000` | Per-file indexing limit |
| `BCRYPT_ROUNDS` | No | `10` | Password hashing cost |
| `LOG_LEVEL` | No | `info` | Logger verbosity |

Generate secrets:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # JWT_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # ENCRYPTION_KEY
```

### Frontend (`frontend/.env`)

| Variable | Required | Example | Purpose |
| --- | --- | --- | --- |
| `VITE_API_URL` | Yes | `http://localhost:5000/api` | API base URL **including** `/api`; use `https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api` for the current production build |

### Provider sign-in (Google / GitHub)

Provider login is separate from GitHub repository connection. Register these exact production callbacks:

| Provider | Callback URL |
| --- | --- |
| Google | `https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api/auth/google/callback` |
| GitHub login | `https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api/auth/github/callback` |
| GitHub repository authorization | `https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api/github/oauth/callback` |

Successful provider sign-in sets the httpOnly `cm_token` cookie and redirects to `/login?auth=success`; the SPA restores the session with `/api/auth/me`. No token is placed in the URL. See `docs/DEPLOYMENT.md` for the complete Suga/Vercel variable list and provider setup steps.

### GitHub connection

- **Public import:** paste a GitHub URL or `owner/repo`; public repositories can be imported without a stored token. The UI shows parsed details, branches and import progress.
- **Method A — OAuth (preferred):** create a GitHub OAuth app with Homepage URL `FRONTEND_URL` and Callback URL `GITHUB_OAUTH_CALLBACK_URL`, set `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` on the backend, then use **Connect with GitHub** in Settings or the GitHub page. OAuth is required for private repository access unless a PAT is supplied. This repository authorization flow is separate from the **Continue with GitHub** login button, which uses `GITHUB_CALLBACK_URL`.
- **Method B — PAT fallback:** use a classic personal access token with `repo` for private repositories (or minimum required public scopes). Tokens are validated and AES-256-GCM encrypted server-side; they are never stored in the browser or returned by the API.
- The exact 17-step PAT guide, official documentation link and warning are shown inline wherever a token is requested and documented in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md#5-github-oauth-and-personal-access-tokens).

### Administrator access

There is no seeded admin account, default password, or public admin registration. Open `/admin/login` to sign in with an existing administrator account, or `/admin` to restore an existing admin session. The backend rechecks `role: "admin"` and `isActive: true` from MongoDB on every admin request.

Create the **first** administrator from Windows PowerShell with the secure one-time bootstrap. Use the same Atlas URI already configured for the backend:

```powershell
$env:MONGODB_URI = "mongodb+srv://<user>:<password>@<cluster>/<database>?retryWrites=true&w=majority"
$env:ADMIN_EMAIL = "admin@example.com"
$env:ADMIN_PASSWORD = "<your-strong-password>"
$env:CONFIRM_ADMIN_BOOTSTRAP = "yes"
cd backend
npm run admin:bootstrap
```

- If the email does not exist, the script creates a bcrypt-hashed `User` with `role: "admin"` and `isActive: true`.
- If the email already exists, omit `ADMIN_PASSWORD` to promote that account while preserving its existing password.
- The script refuses to overwrite an existing password unless `OVERWRITE_ADMIN_PASSWORD=yes` is explicitly set, and refuses to add another administrator while one is active unless `ALLOW_ADDITIONAL_ADMIN=yes` is explicitly set.
- Passwords are never hardcoded, printed, sent to React, or accepted through a public API.
- After provisioning, sign out and sign in again so the JWT is issued with the refreshed MongoDB role.

The old `npm run admin:promote` remains as a compatibility alias. Full instructions are in [`docs/PLATFORM.md`](docs/PLATFORM.md#administration).

## Scripts

### Backend

| Command | Description |
| --- | --- |
| `npm run dev` | Start with nodemon |
| `npm start` | Start production process |
| `npm test` | Run Jest + Supertest with an in-memory MongoDB |
| `npm run test:watch` | Watch mode |
| `npm run admin:bootstrap` | Secure one-time admin create/promote (requires `CONFIRM_ADMIN_BOOTSTRAP=yes`) |
| `npm run admin:promote` | Compatibility alias for `admin:bootstrap` |

### Frontend

| Command | Description |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm test` | Run Vitest suites once |
| `npm run test:watch` | Vitest watch mode |

## API overview

All responses use a consistent envelope:

```json
{ "success": true, "data": { } }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [] } }
```

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service and database health |
| `POST` | `/api/auth/register` | Create account, returns token |
| `POST` | `/api/auth/login` | Sign in, returns token |
| `POST` | `/api/auth/admin/login` | Admin-only sign-in; verifies MongoDB role before issuing a session |
| `GET` | `/api/auth/me` | Current user, settings, AI/GitHub status |
| `POST` | `/api/auth/logout` | Clear auth cookie |
| `POST` | `/api/auth/forgot-password` | Request reset token |
| `POST` | `/api/auth/reset-password` | Reset with token |
| `GET/POST` | `/api/repositories` | List / create repository |
| `POST` | `/api/repositories/:id/upload` | Upload ZIP (`multipart/form-data`, field `file`) |
| `POST` | `/api/repositories/:id/connect-github` | Import from GitHub |
| `POST` | `/api/repositories/:id/index` | Start/re-run indexing |
| `GET` | `/api/repositories/:id/index-status` | Poll progress |
| `GET` | `/api/repositories/:id` | Repository detail |
| `DELETE` | `/api/repositories/:id` | Delete repository and indexed data |
| `GET` | `/api/repositories/:id/files` | File tree + metadata |
| `GET` | `/api/repositories/:id/files/content` | File source + relationships |
| `GET` | `/api/repositories/:id/files/search` | Path/content search |
| `GET` | `/api/repositories/:id/files/relationships` | Dependency graph + impact |
| `POST` | `/api/ai/chat` | Grounded RAG chat |
| `GET` | `/api/ai/conversations` | List conversations |
| `GET` | `/api/ai/conversations/:id` | Conversation with messages |
| `DELETE` | `/api/ai/conversations/:id` | Delete conversation |
| `POST` | `/api/ai/explain-file` | Explain a file |
| `POST` | `/api/ai/analyse-project` | Project-level analysis |
| `POST` | `/api/ai/generate-tests` | Generate and persist a suggested test plan |
| `GET` | `/api/ai/test-plans?repositoryId=…` | List persisted test plans |
| `POST` | `/api/ai/impact-analysis` | AI impact narrative |
| `GET` | `/api/activity` | Persisted, user-scoped activity with filters |
| `GET` | `/api/analytics/workspace` | Real workspace metrics and chart series |
| `GET` | `/api/design/theme` | Public effective global theme tokens |
| `GET` | `/api/architecture/:repositoryId` | Stored architecture report |
| `POST` | `/api/architecture/:repositoryId/generate` | Generate report + diagrams |
| `GET/PUT` | `/api/settings` | Read / update settings |
| `POST` | `/api/settings/ai/test` | Test the configured AI connection |
| `GET` | `/api/github/status` | Connection status, live token validation, OAuth availability |
| `GET` | `/api/github/oauth/start` | Create signed OAuth state and return the authorize URL |
| `GET` | `/api/github/oauth/callback` | Public OAuth callback; redirects to `/github` |
| `POST` | `/api/github/disconnect` | Remove the stored token |
| `GET` | `/api/github/account` | GitHub account |
| `GET` | `/api/github/repos` | List repositories |
| `GET` | `/api/github/repos/:owner/:repo` | Repository detail |
| `GET` | `/api/github/repos/:owner/:repo/branches` | Branches |
| `GET` | `/api/github/parse-url?url=…` | Parse a GitHub URL or `owner/repo` |
| `GET` | `/api/github/public/:owner/:repo` | Public repository details and branches without a token |
| `GET` | `/api/admin/session` | Admin-only session verification |
| `GET` | `/api/admin/summary` | Admin-only platform overview |
| `GET` | `/api/admin/ai-usage` | Persisted AI totals and usage by day/provider/model/user |
| `GET` | `/api/admin/system/health` | Live process, database and indexing health |
| `GET` | `/api/admin/security` | Non-secret security posture and recent admin actions |
| `GET` | `/api/admin/analytics` | Admin-only real platform analytics |
| `GET` | `/api/admin/settings` | Admin-only read-only platform settings |
| `GET` | `/api/admin/users` | Admin-only user list with filters and pagination |
| `GET` | `/api/admin/users/:id` | Individual user profile and real usage counts |
| `PATCH` | `/api/admin/users/:id` | Admin-only role and status update |
| `DELETE` | `/api/admin/users/:id` | Explicit, audited account deletion (`confirm: "DELETE"`) |
| `GET` | `/api/admin/projects` | Admin-only project management list |
| `GET` | `/api/admin/projects/:id` | Repository detail with owner, counts and indexing state |
| `PATCH` | `/api/admin/projects/:id` | Safe archive/restore (`{ "archived": true \| false }`) |
| `GET` | `/api/admin/analysis` | Admin-only AI/architecture/test-plan history |
| `GET` | `/api/admin/activity` | Admin-only platform activity |
| `GET` | `/api/admin/audit-logs` | Admin-only audit log with action/admin/target/date filters |
| `GET/PUT` | `/api/admin/design` | Admin-only four-preset Design Studio |
| `POST` | `/api/admin/design/reset` | Restore the default published identity |

Full request/response examples: [`docs/API.md`](docs/API.md).

## Testing

```bash
cd backend && npm test     # 82 tests: auth, repositories, AI, architecture, settings, GitHub, admin endpoints/RBAC, four-preset design, activity, analytics, tenant scoping
cd frontend && npm test    # 72 tests: formatting, graphs, charts, UI primitives, routing, login/admin login, motion, admin/theme, Design Studio, GitHub guide, file tree
```

Backend tests use `mongodb-memory-server` (no external database required) and exercise a real ZIP upload + indexing run. Frontend tests use jsdom and Testing Library.

## Security model

- Helmet secure headers; `x-powered-by` disabled; compression.
- CORS allow-list driven by `FRONTEND_URL`; localhost is only auto-allowed outside production.
- Rate limiting on auth, AI and general API routes.
- NoSQL-injection sanitizer strips `$`-prefixed keys and dangerous prototype keys from body/query/params.
- `hpp` parameter-pollution protection.
- ZIP path-traversal protection: entries are normalized and rejected if they escape the extraction root; absolute paths, `..` segments and symlinks are refused.
- Ignore rules exclude `.git`, `node_modules`, `dist`, `build`, binaries and oversized files.
- Passwords hashed with bcrypt; JWT accepted via Bearer header or httpOnly cookie.
- User AI keys and GitHub tokens encrypted with AES-256-GCM using `ENCRYPTION_KEY`; secrets are never returned by the API or stored in frontend/browser storage.
- GitHub OAuth uses a signed, purpose-scoped state token (10-minute expiry); revoked or invalid tokens are cleared on the next status check.
- Prompt-injection defense: retrieved code is delimited and explicitly labeled as untrusted data.
- Notification preferences are persisted per user; outbound email delivery is not implemented.
- Repository access is scoped to the owning user on every query.
- Admin routes require a server-assigned `role: 'admin'`; there is no seeded admin credential. Self-demotion/self-deactivation and removal of the last active administrator are rejected.
- Administrative role/status changes and design changes are written to an append-only audit log.
- Global theme tokens are non-secret design values; no API key, OAuth secret or token is exposed through design/admin responses. The Design Studio submits only the eight writable hex keys (`primary`, `accent`, `background`, `surface`, `surfaceAlt`, `border`, `text`, `muted`). The validator accepts catalog-derived keys for read-only round trips but rejects arbitrary keys and non-hex values before any write.

See [`docs/SECURITY.md`](docs/SECURITY.md) for details and operational guidance.

## Deployment

- **Frontend → Vercel**: `frontend/vercel.json` provides SPA rewrites and asset caching.
- **Backend → Railway**: `backend/railway.json` configures the Node build, health check and restart policy.
- **Database → MongoDB Atlas**.
- **GitHub → OAuth app (optional)**: callback URL points to the backend `/api/github/oauth/callback`; PAT remains available as a fallback.

Step-by-step instructions, including environment variables, GitHub setup and CORS configuration, are in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Behavior without an AI key

CodeMind AI never invents answers:

- **Chat / explain / project analysis** return `503 AI_NOT_CONFIGURED` with a clear message and a link to Settings.
- **Architecture diagrams and structural analysis** are fully deterministic and always available after indexing.
- **Impact analysis** is computed from real imports and works without AI; the optional narrative is skipped.
- **Test generation** falls back to a deterministic static plan with suggested cases and a runnable skeleton.

## Documentation

- [`docs/API.md`](docs/API.md) — endpoint contracts and examples
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — indexing, retrieval, analysis and data model
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — Vercel, Railway, Atlas and production checklist
- [`docs/SECURITY.md`](docs/SECURITY.md) — threat model and mitigations
- [`docs/PLATFORM.md`](docs/PLATFORM.md) — analytics, activity, GitHub import, admin setup and global design management

---

Built with the MERN stack. JavaScript only, no fabricated AI output, no static dashboard data.
