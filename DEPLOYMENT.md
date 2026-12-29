# Deploying Frontend (Vercel) & Backend (Render)

## Folder Structure

- `frontend/` — React + Vite + Three.js web app (deploy to **Vercel**)
- `backend/` — Express + TypeScript BFS API with strict allowlist CORS (deploy to **Render**)
- `server.ts` — Combined local/preview server that mounts `backend/` + Vite on port `3000`

## 1. Deploy Backend on Render

1. Push this repository to GitHub.
2. In Render, choose **New → Web Service** (or **New → Blueprint** using `render.yaml`).
3. Configure:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
4. Set environment variables:
   - `NODE_ENV` = `production`
   - `ALLOWED_ORIGINS` = `https://your-app.vercel.app` (comma-separated if you have multiple domains, no trailing slash)
   - `ALLOW_VERCEL_PREVIEWS` = `true` (optional — permits `*.vercel.app` preview URLs)
5. After deploy, copy the Render URL (for example `https://bfs-3d-backend.onrender.com`).

## 2. Deploy Frontend on Vercel

1. In Vercel, import the same GitHub repository.
2. Configure:
   - **Root Directory**: `frontend`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add environment variable:
   - `VITE_API_BASE_URL` = `https://bfs-3d-backend.onrender.com` (your Render URL, no trailing slash)
4. Deploy, then add your exact Vercel production URL to `ALLOWED_ORIGINS` on Render and redeploy the backend if you set `ALLOW_VERCEL_PREVIEWS=false`.
