# CodeMind AI — Deployment Guide

Target topology:

- **Frontend** — Vercel (static Vite build)
- **Backend** — Railway (Node/Express service)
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
| `FRONTEND_URL` | `https://your-app.vercel.app` (comma separate preview domains) |
| `AI_PROVIDER` | `openai` (or `ollama` / `custom` / `none`) |
| `AI_API_KEY` | server-level key (optional) |
| `AI_BASE_URL` | `https://api.openai.com/v1` |
| `AI_MODEL` | `gpt-4o-mini` |
| `AI_EMBEDDING_MODEL` | `text-embedding-3-small` |
| `MAX_UPLOAD_MB` | `50` |
| `MAX_INDEX_FILES` | `4000` |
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

After the first deployment, copy the production domain (e.g. `https://codemind-ai.vercel.app`) and set it as `FRONTEND_URL` in Railway, then redeploy the backend so CORS accepts the browser origin.

---

## 4. CORS configuration

The backend allow-list is derived from `FRONTEND_URL`, comma separated:

```
FRONTEND_URL=https://codemind-ai.vercel.app,https://codemind-ai-git-main-you.vercel.app
```

- Localhost origins are automatically accepted only when `NODE_ENV !== 'production'`.
- Requests from unlisted origins receive `403 FORBIDDEN`.
- `credentials: true` is enabled so the httpOnly auth cookie works.

Add every Vercel preview domain you intend to use, or disable preview deployments for the project.

---

## 5. Post-deployment checklist

- [ ] `GET /api/health` returns `ok` and `database: connected`.
- [ ] Register a new account on the Vercel URL.
- [ ] Upload a small ZIP (without `node_modules`) and confirm indexing reaches **Ready**.
- [ ] Open **Code** and confirm source renders with line numbers.
- [ ] If AI is configured: send a chat message and confirm citations link to lines.
- [ ] If AI is not configured: chat shows the configuration notice, architecture still generates.
- [ ] Generate architecture diagrams (six tabs render).
- [ ] Open **Relationships**, focus a file, confirm impact analysis appears.
- [ ] Generate a test plan and download it.
- [ ] Connect GitHub in Settings and list repositories.
- [ ] Change theme, refresh, confirm persistence.

---

## 6. Operational notes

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

### Backups

- Enable Atlas backups or take scheduled `mongodump` snapshots.
- Persist the Railway volume if you rely on re-indexing without re-upload.

---

## 7. Troubleshooting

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
| Mongo connection timeout | Atlas IP allow-list | Add `0.0.0.0/0` or Railway egress IPs |
