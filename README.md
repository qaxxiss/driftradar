# DriftRadar

**Website intelligence for teams that care about the details.**

DriftRadar is a monitoring workspace for tracking website changes and API health. This repository currently contains the first UI milestone: a responsive dashboard prototype with monitor filtering, search, and a working add-monitor interaction.

## Product direction

- Detect meaningful changes on websites and API responses
- Keep a searchable timeline of changes and incidents
- Track availability and response time
- Deliver useful alerts without notification noise

## Current milestone

The dashboard is a front-end prototype. Monitor rows and activity are sample data; adding a monitor updates the current browser session only. No scheduled checks, accounts, persistence, or notifications are connected yet.

## Stack

- Next.js App Router
- React + TypeScript
- Tailwind CSS
- Lucide icons

## Run locally

Requires Node.js 20.9 or newer.

```bash
corepack enable
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Planned architecture

The production system is intended to separate the Next.js web app, an API service, and a persistent background worker. MongoDB will store monitor configuration, check results, snapshots, and events. The worker will perform scheduled checks; the browser-facing app will not be responsible for running them.
