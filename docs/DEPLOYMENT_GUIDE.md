# IOT Codx — Production Deployment Guide

This guide covers deploying **IOT Codx** across **Vercel** (Frontend), **Docker-compatible Cloud/VM Hosting** (FastAPI Backend + Arduino CLI Sandbox), and **MongoDB** (MongoDB Community Server / MongoDB Atlas).

---

## 1. Database Setup (MongoDB)

1. Provision **MongoDB** (either **MongoDB Community Server** locally at `mongodb://localhost:27017` or a hosted **MongoDB Atlas** cluster).
2. Configure `MONGODB_URL` and `MONGODB_DATABASE=iot_codx` in `backend/.env` (never expose `MONGODB_URL` to the Next.js frontend).
3. On FastAPI startup, `MongoManager` (`backend/app/database/mongodb.py`) automatically creates and validates the 5 collections (`users`, `projects`, `project_versions`, `component_templates`, `simulation_sessions`), builds unique/compound indexes, and seeds official component templates idempotently.
4. Connect **MongoDB Compass** to inspect `iot_codx` collections locally or remotely.

---

## 2. Backend Deployment (Docker-Compatible Hosting)

Because `POST /api/compile` executes `arduino-cli` inside an isolated ephemeral Docker container (`--network=none`, `--read-only`, `--cap-drop=ALL`, `--security-opt=no-new-privileges`, `--user=1000:1000`), choose a host that supports Docker container execution (e.g., **AWS EC2 / DigitalOcean Droplet / Fly.io Machines / Hetzner / Self-hosted Docker VM**).

> Note: Serverless runtimes without Docker daemon access can still serve `/api/health`, `/api/auth/*`, `/api/validate`, `/api/ai/*`, `/api/projects/*`, `/api/templates`, and `/api/simulation-sessions`, but `/api/compile` requires Docker daemon access to launch `iot-codx/arduino-sandbox:latest`.

### Build & Run with Docker Compose
1. Build the hardened Arduino CLI compile image on the host:
   ```bash
   docker build -t iot-codx/arduino-sandbox:latest -f backend/docker/arduino-sandbox.Dockerfile backend/docker
   ```
2. Configure `backend/.env` with production values (`APP_ENV=production`, `CORS_ORIGINS=https://your-vercel-domain.vercel.app`, `MONGODB_URL`, `MONGODB_DATABASE`, strong `JWT_SECRET_KEY`, and LLM keys).
3. Launch the FastAPI service:
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```
4. Place a TLS reverse proxy (Caddy, Nginx, or Cloud Load Balancer) in front of port `8000` so the backend is served over `https://api.yourdomain.com`.
5. Verify readiness:
   ```bash
   curl -fsS https://api.yourdomain.com/api/health
   ```
   Confirm `"status": "ok"`, `"mongodb_connected": true`, and `"docker_available": true`.

---

## 3. Frontend Deployment (Vercel)

1. Import the repository into **Vercel**.
2. Keep the repository root as the Vercel project root; `vercel.json` is pre-configured:
   - `installCommand`: `npm install`
   - `buildCommand`: `npm run build:web`
   - `outputDirectory`: `apps/web/.next`
3. Configure Vercel Environment Variables (`Production` & `Preview`):
   - `NEXT_PUBLIC_APP_NAME=IOT Codx`
   - `NEXT_PUBLIC_API_BASE_URL=https://api.yourdomain.com`
4. Deploy and verify HTTP `200` on `/`, `/dashboard`, `/auth/login`, and `/ide/<projectId>`.

---

## 4. Pre-Flight Production Checklist

- [ ] `CORS_ORIGINS` on backend contains only your exact HTTPS frontend origin(s) (never `*`).
- [ ] `MONGODB_URL`, `JWT_SECRET_KEY`, and `LLM_API_KEY` are set only on the backend (never in `NEXT_PUBLIC_*`).
- [ ] `iot-codx/arduino-sandbox:latest` image is built on the backend host before enabling live compilation.
- [ ] HTTPS is enforced end-to-end on both Vercel frontend and backend API domain.
