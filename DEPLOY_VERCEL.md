# Vercel deploy — step-by-step

## 1. GitHub repo

```bash
cd C:\Users\Yoges\Downloads\@ReallifeEnterprises2424\migration
git init
git add .
git commit -m "Initial Vercel-ready commit"
git branch -M main
git remote add origin https://github.com/<YOUR-USERNAME>/reallife-admin.git
git push -u origin main
```

(If `git` not installed: download Git for Windows from https://git-scm.com/download/win — default options.)

## 2. Vercel project

1. Go to https://vercel.com — sign up with GitHub.
2. Click **Add New… → Project** → import the GitHub repo you just pushed.
3. Vercel auto-detects `vercel.json`. Don't change framework / build / output settings.
4. **Root Directory:** set to `.` (the repo root, since you only pushed `migration/`).

## 3. Environment variables (CRITICAL)

In the project's **Settings → Environment Variables**, add:

| Name | Value |
|---|---|
| `NODE_ENV` | `production` |
| `DB_KIND` | `mssql` |
| `DB_HOST` | `winsome.grabweb.in` |
| `DB_PORT` | `6544` |
| `DB_USER` | `reallife` |
| `DB_PASSWORD` | `qKY0T$NYJ$3h` |
| `DB_NAME` | `ReallifeEnterprises_DB` |
| `DB_SSL` | `false` |
| `DB_CONNECTION_LIMIT` | `5` |
| `JWT_SECRET` | (paste a 64-char random hex — generate via `openssl rand -hex 64`) |
| `JWT_EXPIRES_IN` | `8h` |
| `COOKIE_SECURE` | `true` |
| `COOKIE_SAME_SITE` | `lax` |
| `CORS_ORIGINS` | `https://your-app.vercel.app` (replace after first deploy) |
| `CRYPTO_WEBHOOK_SECRET` | (any random string for now) |
| `SERVER_TIMEZONE` | `Asia/Kolkata` |

Set scope to **Production, Preview, Development** for each.

## 4. Deploy

Click **Deploy**. First build takes 2–3 min:
- Installs root deps (`express`, `mssql`, etc.) + frontend deps (`react`, `vite`)
- Builds frontend → `frontend/dist`
- Wraps `api/[[...slug]].js` as serverless

After success, you'll get a URL like `https://reallife-admin.vercel.app`.

## 5. Post-deploy

1. Update `CORS_ORIGINS` env var to your actual Vercel URL → click **Redeploy**.
2. Open the URL → login with `ReallifeEnterprises@24` / `ReallifeEnterprises@2424`.
3. **First request after idle is slow** (3–5s cold start while mssql connects). Subsequent requests are fast (~200ms).

## 6. Custom domain (optional)

Vercel → Settings → Domains → Add `admin.reallifeenterprises.com` (or whatever).
Add the DNS records Vercel shows. SSL auto-provisions.

---

## Things that won't work on Vercel free tier

- **File uploads** (KYC docs) — Vercel functions have a read-only filesystem. Need S3 / Cloudinary / Supabase Storage for uploads.
- **Long-running background jobs** — 30s max execution. Schedulers (ROI, level income) must run elsewhere (e.g., the legacy GoDaddy box keeps running them).
- **WebSockets / SSE** — not supported on Hobby tier.

For the demo, none of these matter — admin panel is request/response only.

## Rollback

Vercel → Deployments → click any previous deploy → **Promote to Production**.
