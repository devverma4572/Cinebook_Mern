# CineBook MERN

CineBook supports account sessions, theatre registration and review, auditorium management and custom seating layouts. See [testing](docs/testing.md) and [limitations](docs/known-limitations.md).

## Local setup

Tested with Node 20.19.6 and npm 11.1.0. Use separate terminals for the API and SPA. Commands below use PowerShell from the repository root.

1. Install server dependencies and create the local configuration only if missing.

```powershell
Set-Location server
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

2. Edit server/.env locally. Set MONGODB_URI to a dedicated development database with a database name, for example mongodb://127.0.0.1:27017/cinebook_dev for a running local MongoDB replica set. Transactions require a replica set or sharded deployment. Use a dedicated development database on Atlas or a local replica set. For Atlas use a dedicated user and restricted network access. Set JWT_SECRET to a unique random secret of at least 32 characters from a password manager. Keep it out of Git and Vite. Leave PORT=5000, NODE_ENV=development, JWT_EXPIRES_IN=1h and FRONTEND_ORIGIN=http://localhost:5173 for local use. Durations accept s, m, h or d up to seven days.

3. Run `npm.cmd run dev` in server. The listener starts after MongoDB and indexes are ready.
4. In the second terminal run the following.

```powershell
Set-Location client
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run dev
```

5. Visit http://localhost:5173/register. Use localhost consistently because write requests check the browser Origin. Vite proxies /api to port 5000. Keep VITE_API_BASE_URL=/api/v1. Existing Supabase URL and publishable key are retained for legacy modules. Auth works without them. Never put TMDB_ACCESS_TOKEN or a privileged key in Vite.

For production, build both packages with `npm run build`, start server with `npm start`, serve client/dist with SPA fallback and reverse proxy /api to Express on the same HTTPS origin. Set NODE_ENV=production and the exact HTTPS FRONTEND_ORIGIN without a trailing slash. Review proxy and rate limiting constraints before deployment.

## Reviewing registrations

Register a separate account for the reviewer. An authorized operator with server access must independently verify the account holder and the target database first. Email ownership is not verified by the public registration flow. The following command grants a persistent platform role to the specified existing active account. Replace the example address. Never promote an applicant just to approve their own theatre.

```powershell
Set-Location server
npm.cmd run provision-admin -- reviewer@example.org --confirm
```

Sign in again as the reviewer to open /admin. Use a separate browser profile for the applicant. Approval is limited to pending applications submitted by other accounts. Return to /theatres and refresh after approval. Select Dashboard, then Screens & Seat Layout. A fresh database requires no manual theatre or membership inserts.

## Documentation

[Requirements](docs/requirements.md) | [Architecture](docs/architecture.md) | [Inventory](docs/migration-plan.md) | [Development log](docs/development-log.md) | [Testing](docs/testing.md) | [Limitations](docs/known-limitations.md) | [Code0 template](docs/code0-experience.md)

Keep supabase/ as a migration reference. Run npm commands in the relevant package. No root package is required.
