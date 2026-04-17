# Deploy MediSync (Vite + React) on Vercel

This project is a **Vite 7** SPA with **React Router** and **Supabase**. Use this checklist before merging or when a reviewer asks how production deployment works.

---

## 1. What Vercel needs

| Item | Value |
|------|--------|
| **Framework** | Vite (auto-detected; also set in `vercel.json`) |
| **Install** | `npm install` |
| **Build** | `npm run build` → outputs **`dist/`** |
| **Node** | Vercel default (18.x or newer is fine) |

Root `vercel.json` configures:

- `framework`: `vite`
- `outputDirectory`: `dist`
- **SPA rewrites**: all routes fall back to `index.html` so `/login`, `/patients`, etc. work on refresh (client-side routing).

---

## 2. Environment variables (required)

Add these in **Vercel → Project → Settings → Environment Variables** for **Production** (and Preview if you use PR previews):

| Name | Notes |
|------|--------|
| `VITE_SUPABASE_URL` | From Supabase → **Settings → API → Project URL** |
| `VITE_SUPABASE_ANON_KEY` | **anon** or **publishable** key (same as local `.env`) |

Optional (only if referenced in code):

| Name | Notes |
|------|--------|
| `VITE_APP_NAME` | e.g. `MediSync` |
| `VITE_APP_VERSION` | e.g. `1.0.0` |

**Do not** put `SUPABASE_SERVICE_ROLE_KEY` in Vercel for this frontend — it must never ship to the browser. Use it only locally or in a serverless job if you add one later.

After changing env vars, **redeploy** so Vite embeds them at build time (`import.meta.env.VITE_*`).

---

## 3. Supabase settings for production

1. **Authentication → URL configuration**  
   Add your Vercel URL to **Site URL** and **Redirect URLs**, e.g.  
   `https://your-app.vercel.app`  
   and any custom domain.

2. **CORS / API**  
   Supabase allows your project by key; no extra CORS step for the hosted SPA in normal use.

3. **Database**  
   Ensure migrations / `scripts/complete-setup.sql` (and RLS fixes) have been applied on the **same** Supabase project whose keys you use in Vercel.

---

## 4. Local verification before you push

```bash
npm install
npm run build    # must exit 0 — same command Vercel runs
npm run preview  # optional: test production build locally
```

---

## 5. Connecting the repo to Vercel

1. Import the Git repo in [Vercel](https://vercel.com).
2. Framework preset: **Vite** (or leave auto-detect).
3. Set **Root Directory** if the app is not at repo root (here it is root).
4. Add environment variables (section 2).
5. Deploy.

---

## 6. PR / review talking points

- **Build**: `npm run build` produces static assets in `dist/`; no Node server required at runtime.
- **Routing**: `vercel.json` rewrites unknown paths to `index.html` for the SPA.
- **Secrets**: Only `VITE_*` public keys in Vercel; no service role in client.
- **Backend**: Supabase (Postgres + Auth + Realtime); not hosted on Vercel.

---

## 7. Troubleshooting

| Symptom | Likely cause |
|---------|----------------|
| Blank page or 404 on refresh on a route | Missing SPA rewrite — confirm `vercel.json` is committed. |
| Supabase errors in production | Wrong or missing `VITE_SUPABASE_*` in Vercel, or redirect URL not allowlisted. |
| Old env values after change | Redeploy after editing env vars (rebuild). |

---

## 8. Files touched for Vercel in this repo

- `vercel.json` — build output + SPA rewrites  
- `docs/VERCEL_DEPLOY.md` — this guide  
- `.env.example` — documents required `VITE_*` variables (copy to local `.env` only; never commit `.env`)
