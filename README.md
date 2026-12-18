# DriftRadar

**Website intelligence for teams that care about the details.**

DriftRadar is a monitoring workspace for tracking website changes and API health.

## Product direction

- Detect meaningful changes on websites and API responses
- Keep a searchable timeline of changes and incidents
- Track availability and response time
- Deliver useful alerts without notification noise

## Current milestone

The dashboard now reads and creates monitor records through a MongoDB-backed API. The dashboard is still a foundation: scheduled checks, snapshots, check history, accounts, and notifications are not implemented yet. Newly created monitors remain in the **Pending** state.

## Stack

- Next.js App Router, React, and TypeScript
- MongoDB Atlas with Mongoose
- Zod request validation
- Tailwind CSS and Lucide icons

## Run locally

Requires Node.js 20.9 or newer.

```bash
corepack enable
pnpm install
```

Create a local environment file by copying `.env.example` to `.env.local`, then set your MongoDB Atlas connection string:

```env
MONGODB_URI=mongodb+srv://...
```

Start the development server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

Run the TypeScript check with:

```bash
pnpm typecheck
```

## Monitor API

- `GET /api/monitors` — list monitors in the local development workspace.
- `POST /api/monitors` — validate and create a monitor.

Monitor records are stored in the MongoDB `monitors` collection. The current workspace key is a temporary single-workspace development placeholder.

## Security and production status

**Do not expose this API publicly yet.** Authentication, user/workspace ownership, authorization, production rate limiting, and audit logging must be implemented before deployment. URL validation blocks obvious local and private IP targets at monitor creation, but the future monitoring worker must independently resolve DNS, validate every resolved address, and defend against DNS rebinding before making outbound requests.

The worker, which will perform scheduled checks, should run as a persistent background service rather than inside a browser request. No outbound website/API checks are performed yet.
