# Black Briar Lodge Points System

A full-stack house points ledger for a dark Appalachian lodge setting. The current primary flow is a simple Harry-Potter-style house leaderboard, staff point awards/corrections, student point suggestions, and an admin audit log.

## Stack

- Frontend: React, Vite, Recharts, Socket.IO client
- Backend: Node.js, Express, Mongoose, JWT, Socket.IO
- Database: MongoDB
- Tests: Vitest and Supertest

## Quick Start

1. Copy `backend/.env.example` to `backend/.env`.
2. Start MongoDB.
   - Direct MongoDB users: start your local MongoDB service.
   - Docker users: run `docker compose up -d` or `npm.cmd run mongo:docker`.
3. Install dependencies with `npm install`.
4. Reset staff logins with `npm.cmd run seed:staff`, or seed all sample data with `npm.cmd run seed`.
5. Start both apps normally with `npm.cmd run dev`.

If a previous dev server is stuck on port `5173` or `4001`, cleanly restart with:

```powershell
npm.cmd run dev:fresh
```

This runs `npm.cmd run kill:ports` first, then starts the normal dev environment.

Frontend: `http://localhost:5173`

Backend API: `http://localhost:4001`

Open the frontend URL for the app preview. The backend API URL returns JSON only.

## Testing and Local Dev Startup

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run dev:fresh
```

Use `npm.cmd run dev:fresh` when local ports get stuck. Open the app at:

`http://localhost:5173`

## Sample Logins

- Admin: `admin@blackbriar.local` / `password123`
- Teacher: `teacher@blackbriar.local` / `password123`
- Student: `mara@blackbriar.local` / `password123`

## Current Ledger Flow

- Public users see only house rankings and totals.
- Public students can submit positive point suggestions.
- Teachers/admins can approve/reject suggestions.
- Teachers/admins can award or subtract scaled house points.
- Admins can view the audit log.

Reading/reward systems remain in the codebase but are de-emphasized in the main UI.

## Document-Based Rules Included

- Reading tiers from 5 to 1,000 pages with rewards and expiry rules.
- Audiobook conversion of 10 active listening minutes to 5 pages.
- Weekly reading-page-to-house-point exchange tiers: 25 pages = 2 HP, 50 = 5 HP, 100 = 12 HP, 200 = 30 HP.
- House-size scaling examples for Hickory, Sycamore, Oak, and Laurel.

## Reading Exchange Flow

Reading exchange endpoints are currently disabled with a `501` response because reading is de-emphasized in the active house ledger. This avoids MongoDB transaction failures on normal standalone local MongoDB installs.

Point awards use atomic house total updates and work with a normal local MongoDB instance.
