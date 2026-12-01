# CodeMind AI — Deployment Guide

Target topology:

- **Frontend** — Vercel (static Vite build)
- **Backend** — Suga (`https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run`) or Railway (Node/Express service)
- **Database** — MongoDB Atlas

Both deployment descriptors are committed:

- `frontend/vercel.json` — SPA rewrites, asset caching, security headers
- `backend/railway.json` — Nixpacks build, start command, health check, restart policy

---

## 0. Prerequisites

- A GitHub repository containing this project (you push it yourself).
- A [MongoDB Atlas](https://www.mongodb.com/atlas) account.
- A [Railway](https://railway.app) account.
- A [Vercel](https://vercel.com) account.
- Optional: an OpenAI-compatible API key for AI features.

> This project is not automatically pushed or deployed. Follow these steps after reviewing the code locally.

---

## 0.1 Production target: Suga backend + Vercel frontend

Use these exact values for the current deployment. The provider callback paths are implemented in `backend/routes/authRoutes.js` and `backend/routes/githubRoutes.js`; do not guess or change them.

| Item | Exact value |
| --- | --- |
| Suga backend origin | `https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run` |
| Vercel frontend origin | `https://ai-code-mind.vercel.app` |
| Frontend API base (build-time) | `https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api` |
| Google login callback | `https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api/auth/google/callback` |
| GitHub login callback | `https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api/auth/github/callback` |
| GitHub repository authorization callback | `https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api/github/oauth/callback` |

Required Suga backend variables (secrets are never committed):

```env
NODE_ENV=production
MONGODB_URI=<your existing Atlas connection string>
JWT_SECRET=<existing production secret; do not rotate unless intentional>
JWT_EXPIRES_IN=7d
ENCRYPTION_KEY=<existing production encryption key; do not rotate unless intentional>
FRONTEND_URL=https://ai-code-mind.vercel.app
BACKEND_URL=https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run
CORS_ORIGIN=https://ai-code-mind.vercel.app

GOOGLE_CLIENT_ID=<Google OAuth client id>
GOOGLE_CLIENT_SECRET=<Google OAuth client secret>
GOOGLE_CALLBACK_URL=https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api/auth/google/callback
GOOGLE_OAUTH_SCOPES=openid email profile

GITHUB_CLIENT_ID=<GitHub OAuth app client id>
GITHUB_CLIENT_SECRET=<GitHub OAuth app client secret>
GITHUB_CALLBACK_URL=https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api/auth/github/callback
GITHUB_LOGIN_SCOPES=read:user user:email

GITHUB_OAUTH_CALLBACK_URL=https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api/github/oauth/callback
GITHUB_OAUTH_SCOPES=read:user repo

# Leave COOKIE_DOMAIN unset unless you deliberately need a shared parent-domain cookie.
# COOKIE_DOMAIN=
```

Vercel build variable:

```env
VITE_API_URL=https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api
```

Provider login sets the existing httpOnly `cm_token` cookie with `Secure` and `SameSite=None` in production, then redirects to `/login?auth=success&provider=...`. The SPA restores the session through `GET /api/auth/me` using that cookie; no token is placed in the URL. `COOKIE_DOMAIN` must stay empty because the backend and frontend are on different registrable domains.

---

## 1. MongoDB Atlas

1. Create a free cluster.
2. **Database Access** → add a user with a strong password (role: *Read and write to any database*).
3. **Network Access** → add an IP entry. For Railway, use `0.0.0.0/0` unless you have a static egress IP.
4. **Connect → Drivers** → copy the connection string:

```
mongodb+srv://<user>:<password>@<cluster>.mongodb.net/codemind?retryWrites=true&w=majority
```

5. Replace `<user>`, `<password>` and keep the `/codemind` database name.

---

## 2. Backend on Railway

### 2.1 Create the service

1. Railway → **New Project → Deploy from GitHub repo**.
2. Select your repository.
3. Open the service → **Settings → Source**.
4. Set **Root Directory** to `backend`.
5. Railway detects Node from `package.json` and uses `backend/railway.json`.

If Railway asks for a start command, use `npm start`.

### 2.2 Environment variables

Add these in **Variables**:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGODB_URI` | your Atlas connection string |
| `JWT_SECRET` | 48+ random bytes, hex |
| `JWT_EXPIRES_IN` | `7d` |
| `ENCRYPTION_KEY` | 32+ random bytes, hex |
| `FRONTEND_URL` | `https://your-app.vercel.app` (comma separate preview domains); also the OAuth app Homepage URL |
| `BACKEND_URL` | `https://<your-service>.up.railway.app` (used to derive the callback URL) |
| `AI_PROVIDER` | `openai` (or `ollama` / `custom` / `none`) |
| `AI_API_KEY` | server-level key (optional) |
| `AI_BASE_URL` | `https://api.openai.com/v1` |
| `AI_MODEL` | `gpt-4o-mini` |
| `AI_EMBEDDING_MODEL` | `text-embedding-3-small` |
| `GITHUB_CLIENT_ID` | OAuth app client ID (optional; enables OAuth connect) |
| `GITHUB_CLIENT_SECRET` | OAuth app client secret (optional) |
| `GITHUB_OAUTH_CALLBACK_URL` | `https://<your-service>.up.railway.app/api/github/oauth/callback` (must match GitHub exactly) |
| `GITHUB_OAUTH_SCOPES` | `read:user repo` (needed for private repositories) |
| `MAX_UPLOAD_MB` | `50` |
| `MAX_INDEX_FILES` | `4000` |
| `MAX_FILE_BYTES` | `400000` |
| `LOG_LEVEL` | `info` |

Generate secrets locally:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Do **not** set `PORT`; Railway injects it.

### 2.3 Persistent storage (recommended)

Extracted repositories live on disk under `STORAGE_DIR`. Railway containers are ephemeral, so add a volume:

1. Service → **Variables** → add `STORAGE_DIR=/data/codemind`.
2. Service → **Volumes** → **New Volume** mounted at `/data`.

Without a volume, indexed data remains in MongoDB, but re-indexing or opening a file that requires the extracted source after a redeploy will fail until the archive is uploaded again.

### 2.4 Deploy and verify

1. Railway builds with `npm ci --omit=dev` and starts with `npm start`.
2. Health check: `GET https://<service>.up.railway.app/api/health` should return `"database": "connected"`.
3. Copy the public domain — it is your `VITE_API_URL` base (append `/api`).

If the health check fails, inspect deploy logs for:

- `JWT_SECRET must be set to at least 32 characters in production.`
- `MONGODB_URI is required in production.`
- Atlas network access errors.

---

## 3. Frontend on Vercel

### 3.1 Import the project

1. Vercel → **Add New → Project** → import your repository.
2. **Root Directory**: `frontend`.
3. Framework preset: **Vite** (auto-detected).
4. Build command: `npm run build`.
5. Output directory: `dist`.

`frontend/vercel.json` already sets these, plus SPA rewrites and cache headers.

### 3.2 Environment variable

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://<railway-service>.up.railway.app/api` |

The `/api` suffix is required. Vite inlines this at build time, so **redeploy after changing it**.

### 3.3 Deploy

After the first deployment, set `FRONTEND_URL` to the exact Vercel origin (currently `https://ai-code-mind.vercel.app`) and redeploy the backend so CORS accepts the browser origin.

---

## 4. CORS configuration

The backend allow-list is derived from `FRONTEND_URL`, comma separated:

```
FRONTEND_URL=https://ai-code-mind.vercel.app,https://ai-code-mind-git-main-you.vercel.app
```

- Localhost origins are automatically accepted only when `NODE_ENV !== 'production'`.
- Requests from unlisted origins receive `403 FORBIDDEN`.
- `credentials: true` is enabled so the httpOnly auth cookie works.

Add every Vercel preview domain you intend to use, or disable preview deployments for the project. `CORS_ORIGIN` can be used to add origins without changing the primary `FRONTEND_URL` redirect origin.

---

## 4.1 Provider login (Google and GitHub)

These are sign-in/sign-up flows, distinct from GitHub repository authorization.

### Google

1. Google Cloud Console → **APIs & Services → Credentials → OAuth client ID**.
2. Application type: **Web application**.
3. Authorized JavaScript origins: `https://ai-code-mind.vercel.app` and `http://localhost:5173`.
4. Authorized redirect URIs:
   - `https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api/auth/google/callback`
   - `http://localhost:5000/api/auth/google/callback`
5. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_CALLBACK_URL` on the backend.

### GitHub

Use a GitHub OAuth app for provider login. Its callback is **not** the repository integration callback.

1. Homepage URL: `https://ai-code-mind.vercel.app`.
2. Authorization callback URL:
   - `https://kz2znqcpupmw-production-1z4l7yvu.us-central1.suga.run/api/auth/github/callback`
   - For local development: `http://localhost:5000/api/auth/github/callback`
3. Set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` and `GITHUB_CALLBACK_URL` on the backend. GitHub login uses `read:user user:email` and requires a verified primary email; private emails are read through `/user/emails`.

Existing MongoDB accounts are preserved: provider identities are linked only to a verified email that already exists, or a new user is created. OAuth state is signed, purpose-scoped, expiring and single-use.

> The single-use nonce store is in memory. Keep the Suga service on one instance, or enable sticky sessions / move the store to Redis before scaling horizontally; otherwise a callback can land on a different instance and be rejected. An instance restart only invalidates in-flight sign-ins, which safely return to `/login?auth=error`.

---

## 5. GitHub OAuth and personal access tokens

### 5.1 OAuth app (preferred)

1. In GitHub, open **Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Set **Application name** to `CodeMind AI`.
3. Set **Homepage URL** to the frontend origin, e.g. `https://your-app.vercel.app`.
4. Set **Authorization callback URL** to the backend callback, e.g. `https://<your-service>.up.railway.app/api/github/oauth/callback`.
5. Register the application, copy the **Client ID**, generate a **Client secret**, and set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` and `GITHUB_OAUTH_CALLBACK_URL` on the backend.
6. Redeploy the backend. **Connect with GitHub** now appears in Settings, the GitHub page and New Repository.
7. For local development, register `http://localhost:5173` as the homepage and `http://localhost:5000/api/github/oauth/callback` as the callback.

The OAuth state is a signed JWT with purpose `github-oauth` and a 10-minute expiry. The callback is public because GitHub redirects the browser there, but it never returns tokens to the browser: the backend encrypts the token at rest and redirects to `/github` with connection status only.

### 5.2 Personal access token (fallback)

Use this only when an OAuth app is unavailable. The exact in-app guide and these 17 steps are shown wherever a token is requested:

1. Open GitHub: https://github.com
2. Log in to your GitHub account.
3. Click your profile picture.
4. Open Settings.
5. Scroll down and select Developer settings.
6. Select Personal access tokens.
7. Select Tokens (classic).
8. Click Generate new token.
9. Select Generate new token (classic).
10. Enter a descriptive token name, such as CodeMind AI.
11. Set an appropriate expiration date.
12. Select the minimum permissions required for your intended repository access.
13. For private repository read access, select the appropriate repo permission.
14. Generate the token.
15. Copy the token immediately.
16. Paste it into the CodeMind AI GitHub connection form.
17. Click Connect GitHub.

> **GitHub only displays the complete token once. Store it securely. Never share your token with anyone.**

Official documentation: [Managing your personal access tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens).

Tokens are validated against the GitHub API, encrypted with AES-256-GCM on the server, never returned by any endpoint, and never written to localStorage. **Disconnect GitHub** clears the stored token.

## 6. Post-deployment checklist

- [ ] `GET /api/health` returns `ok` and `database: connected`.
- [ ] Register a new account on the Vercel URL.
- [ ] Confirm the default published theme is **Obsidian Glass**; switch between dark, light and system in Settings and refresh to verify each preference persists.
- [ ] Upload a small ZIP (without `node_modules`) and confirm indexing reaches **Ready**.
- [ ] Open the **Dashboard** and confirm metrics come only from real repositories.
- [ ] Open **Code** and confirm source renders with line numbers.
- [ ] If AI is configured: send a chat message and confirm citations link to lines.
- [ ] If AI is not configured: chat shows the configuration notice, architecture still generates.
- [ ] Generate architecture: five React Flow tabs render without node overlap; try zoom, fit, fullscreen, search, collapse, PNG/SVG/JSON export. ER and sequence diagrams still render with Mermaid.
- [ ] Open **Relationships**, focus a file, confirm impact analysis and the interactive graph appear.
- [ ] Generate a test plan and download it.
- [ ] Connect GitHub with OAuth (or PAT fallback), list repositories, select a branch, and import one repository.
- [ ] Disconnect GitHub and confirm private repository access stops.
- [ ] Check charts on a phone viewport: labels and legends remain readable without horizontal overflow.
- [ ] Toggle notification preferences and confirm they persist.
- [ ] As an admin, open `/admin/design`: verify four large preview cards, try **Preview theme**, confirm only that session changes, then **Cancel preview**.
- [ ] Apply each of the four identities in turn and confirm navigation, cards, charts, modals and animations update across the app; verify a second session picks up the published theme after refresh.
- [ ] Verify `/admin/projects`, `/admin/analysis`, `/admin/analytics` and `/admin/settings` show real MongoDB-backed data; a non-admin receives `403`.

---

## 7. Operational notes

### Uploads and indexing

- ZIP uploads are capped by `MAX_UPLOAD_MB`.
- Indexing is in-process and CPU-bound; a single Railway replica handles one repository at a time per process.
- Very large repositories are truncated by `MAX_INDEX_FILES` and `MAX_FILE_BYTES`; warnings appear on the repository.
- For higher throughput, move indexing to a worker queue (see `docs/ARCHITECTURE.md`).

### AI costs

- Embeddings are generated during indexing. With a provider key, large repositories consume embedding tokens.
- Set `AI_PROVIDER=none` or remove `AI_API_KEY` to index with local hashing embeddings and serve deterministic analysis only.
- Users can store their own key in Settings; it overrides the server key and is encrypted at rest.

### Secrets

- `JWT_SECRET` and `ENCRYPTION_KEY` must be stable across deploys. Changing `ENCRYPTION_KEY` makes previously stored user AI keys and GitHub tokens unreadable.
- Never commit `.env` files. Only `.env.example` is tracked.

### Administrator access

- There is no seeded admin user, default password, or public admin registration. Provision the first administrator with the secure bootstrap script (`CONFIRM_ADMIN_BOOTSTRAP=yes npm run admin:bootstrap`) using the deployed Atlas URI; exact Windows PowerShell commands are in `README.md`.
- The provisioned user signs out and signs in again at `/admin/login`. All admin APIs enforce server-side RBAC.
- Role/status changes and global design changes are written to the audit log. See [`docs/PLATFORM.md`](PLATFORM.md#administration).

### Backups

- Enable Atlas backups or take scheduled `mongodump` snapshots.
- Persist the Railway volume if you rely on re-indexing without re-upload.

---

## 8. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `Cannot reach the API` in the UI | Wrong `VITE_API_URL` or backend asleep | Verify the URL includes `/api`, redeploy the frontend |
| `403` on every request | Origin missing from `FRONTEND_URL` | Add the exact Vercel origin and redeploy backend |
| `401` immediately after login | Cookie blocked by cross-site rules | Ensure both apps use HTTPS and `FRONTEND_URL` matches exactly; Bearer token also works |
| `429` | Rate limit hit | Wait, or raise limits in `middleware/rateLimiters.js` |
| Chat returns `AI_NOT_CONFIGURED` | No key stored and no server key | Add a key in Settings or set `AI_API_KEY` |
| `AI_PROVIDER_ERROR` | Bad base URL/model/key or upstream outage | Use **Test connection** in Settings, check provider status |
| Indexing stuck | Process restarted mid-run | Re-index; ensure the volume is mounted |
| `REPORT_NOT_FOUND` | Architecture not generated yet | Click **Generate architecture** |
| GitHub import fails | Token lacks scopes | Fine-grained: Contents (read) + Metadata (read); Classic: `repo` |
| `GITHUB_OAUTH_NOT_CONFIGURED` | OAuth client vars missing | Set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`, then redeploy backend |
| GitHub OAuth returns `redirect_uri_mismatch` | Callback URL differs from GitHub app registration | Make `GITHUB_OAUTH_CALLBACK_URL` exactly match the registered callback |
| `GitHub connection state expired` | OAuth flow took over 10 minutes or state was tampered with | Retry **Connect with GitHub** |
| `GitHub token is invalid or revoked` | Token was revoked or removed | Disconnect and reconnect; the stored token is cleared automatically |
| Mongo connection timeout | Atlas IP allow-list | Add `0.0.0.0/0` or Railway egress IPs |
