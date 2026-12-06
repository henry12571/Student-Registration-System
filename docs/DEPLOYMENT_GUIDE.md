# Production Deployment Guide — SSRMS

## 1. Pre-Deployment Security Checklist
- Set `NODE_ENV=production` in `backend/.env` (enables `secure` cookies over HTTPS and suppresses development reset token echoes).
- Generate a cryptographically strong `JWT_SECRET` (at least 64 hex/random characters).
- Configure `MONGODB_URI` to a **MongoDB Replica Set** or **MongoDB Atlas** cluster with TLS enabled so multi-document ACID transactions (`session.withTransaction`) activate automatically.
- Restrict `FRONTEND_URL` to your exact HTTPS origin (e.g., `https://portal.university.edu`).
- Place Express behind a reverse proxy (Nginx / Caddy / ALB) with TLS termination and `trust proxy` configured if needed.

## 2. Build Production Artifacts
From the root directory:
```bash
npm run build
```
- Backend compiles TypeScript to `backend/dist/`.
- Frontend bundles static assets to `frontend/dist/`.

## 3. Run Production Backend
```bash
cd backend
npm run migrate
node dist/server.js
```
Use a process manager such as **PM2** (`pm2 start dist/server.js --name ssrms-api`) or a systemd service for automatic restarts.

## 4. Serve Frontend Static Bundle
Serve `frontend/dist/` via Nginx, Caddy, or CDN and proxy `/api/*` requests to the backend Node server (`http://127.0.0.1:5000`). Example Nginx block:
```nginx
server {
  listen 443 ssl;
  server_name portal.university.edu;

  root /var/www/ssrms/frontend/dist;
  index index.html;

  location /api/ {
    proxy_pass http://127.0.0.1:5000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

## 5. Scheduled Backups
Schedule `npm --prefix backend run backup` via cron/Task Scheduler (or use **Admin -> Database Backups** in the web portal) and sync `backend/backups/` and `backend/uploads/` to off-site encrypted object storage.
