# Installation Guide — SSRMS

## 1. Prerequisites
- **Node.js** v20+ LTS (verified on Node.js v26.14.0)
- **npm** v10+
- **MongoDB** v7.0+ or v8.x running locally (`mongodb://127.0.0.1:27017`) or MongoDB Atlas connection URI

## 2. Environment Configuration
1. Copy `backend/.env.example` to `backend/.env` and update values as needed:
   ```env
   PORT=5000
   NODE_ENV=development
   MONGODB_URI=mongodb://127.0.0.1:27017/ssrms
   JWT_SECRET=replace-with-a-strong-random-32plus-char-secret
   JWT_EXPIRES_IN=1d
   FRONTEND_URL=http://localhost:5173
   UPLOAD_DIR=./uploads
   BACKUP_DIR=./backups
   MAX_UPLOAD_MB=5
   ```

## 3. Install Dependencies
From the repository root:
```bash
npm run install:all
```

## 4. Database Migrations & Seed Data
1. Sync MongoDB indexes, roles, permissions, and default settings:
   ```bash
   npm run migrate
   ```
2. Populate sample university data (faculties, programmes, courses, semesters, fee structures, staff, lecturers, and students):
   ```bash
   npm run seed
   ```
   To reset and re-seed from scratch:
   ```bash
   npm --prefix backend run seed -- --force
   ```

## 5. Run Development Servers
Start backend (`http://localhost:5000`) and frontend (`http://localhost:5173`) in separate terminals:
```bash
npm run dev:backend
npm run dev:frontend
```
