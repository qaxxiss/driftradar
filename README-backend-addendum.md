## Local database milestone

The first persistence slice adds a MongoDB-backed monitor API.

1. Copy `.env.example` to `.env.local`.
2. Replace the placeholder `MONGODB_URI` with your MongoDB Atlas connection string.
3. Install dependencies with `pnpm install`.
4. Start the app with `pnpm dev`.
5. Add a monitor in the dashboard. It is saved in the `monitors` collection.

API:
- `GET /api/monitors` — list monitors in the local development workspace.
- `POST /api/monitors` — validate and create a monitor.

Important limitations:
- This is a single-workspace local development slice, not multi-user authentication.
- Do not deploy this API publicly yet. Authentication and workspace ownership must be implemented before production exposure.
- URL validation blocks obvious private/local targets at creation time. The future fetch worker must independently resolve DNS, re-check every resolved IP, and defend against DNS rebinding before making outbound requests.
- Creating a monitor does not start scheduled checks yet; new records remain Pending.
