# Solis — Full-Stack Authentication Application

A modular sign-up, sign-in, and protected session application built as a `pnpm` monorepo with **React + Vite + TypeScript** on the frontend and **NestJS + Prisma 6 + MongoDB** on the backend. Designed for clean local development (Docker or native MongoDB) and two-project deployment on **Vercel**, with Phase 2 **Google Sign-In** already modelled in the database schema.

---

## Key Features

- **Account Registration (`/signup`)**:
  - Real-time client validation (React Hook Form + Zod) mirrored identically on the server (`class-validator`):
    - **Name**: minimum 3 characters.
    - **Email**: valid email format, trimmed and normalized to lowercase.
    - **Password**: minimum 8 characters, at least one letter, at least one number, and at least one special character (with an interactive live checklist).
  - Automatically establishes a server-tracked session and redirects to `/app`.
- **Sign In (`/signin`)**:
  - Validates email and password against `bcryptjs`-hashed credentials (cost factor 12).
  - Returns generic `401` errors on bad credentials to prevent account enumeration while logging `SIGN_IN_FAILED` events.
- **Protected Application Page (`/app`)**:
  - Greets the authenticated user (`Welcome, {Name}` and `Welcome to the application.`) using data fetched from protected `GET /api/auth/me`.
  - **Log out** revokes the current session in MongoDB immediately, and **Log out all devices** revokes every active session for the account (`POST /api/auth/logout-all`).
  - Collapsible **Recent activity** panel backed by protected `GET /api/activity`.
- **Authentication & Session Architecture**:
  - Short-lived Bearer JWT access tokens (`15m`) paired with SHA-256-hashed rotating refresh tokens (`7d`) stored in MongoDB `Session` records.
  - Refresh-token reuse detection automatically revokes compromised sessions.
  - Automatic transparent `401` token refresh on the frontend (`apps/web/src/lib/api.ts`).
- **Visit & Interaction Logging**:
  - Structured JSON server logs via `nestjs-pino` (with request IDs and automatic redaction of `Authorization` headers, cookies, passwords, and refresh tokens).
  - Persistent MongoDB `ActivityLog` tracking `PAGE_VISIT`, `SIGN_UP`, `SIGN_IN`, `SIGN_IN_FAILED`, `TOKEN_REFRESH`, `LOGOUT`, `LOGOUT_ALL`, `PROFILE_VIEW`, `THEME_CHANGE`, and `INTERACTION`.
- **Design System & Motion**:
  - Warm neutral light & dark modes built around `#fc794b` with WCAG AA+ contrast in both themes (zero violet/purple tints).
  - Built with Tailwind CSS v4, shadcn/ui primitives, and `motion/react` (respecting `prefers-reduced-motion`).
  - Editorial split-screen auth layout collapsing cleanly to a single column on mobile.
- **Phase 2 Google Sign-In Readiness**:
  - Prisma schema includes `AuthProvider.GOOGLE`, a dedicated `OAuthAccount` model (`[provider, providerAccountId]` compound unique index), and nullable `User.passwordHash`, `avatarUrl`, and `emailVerified` fields. Phase 1 operates on local email/password credentials only.

---

## Architecture & Repository Structure

```text
.
├── .github/workflows/ci.yml      # Lint, typecheck, unit tests, MongoDB E2E tests, Docker build checks
├── apps/
│   ├── api/                      # NestJS + Prisma 6 + MongoDB API
│   │   ├── api/index.ts          # Vercel Serverless Express handler
│   │   ├── prisma/schema.prisma  # User, OAuthAccount, Session, ActivityLog
│   │   ├── src/
│   │   │   ├── activity/         # Visit/interaction logging endpoints & service
│   │   │   ├── auth/             # Signup, signin, refresh, profile, logout, JWT strategy & guards
│   │   │   ├── common/           # Global exception filter, decorators, request metadata
│   │   │   ├── config/           # Environment validation (class-validator)
│   │   │   ├── health/           # GET /api/health with MongoDB ping
│   │   │   ├── prisma/           # Global PrismaService lifecycle wrapper
│   │   │   ├── app.factory.ts    # Shared Nest configuration (local, Vercel, E2E tests)
│   │   │   ├── app.module.ts
│   │   │   └── main.ts
│   │   ├── test/                 # Jest + Supertest E2E suite
│   │   ├── Dockerfile
│   │   └── vercel.json
│   └── web/                      # React + Vite + TypeScript + Tailwind v4 + shadcn/ui + Motion
│       ├── src/
│       │   ├── components/       # UI primitives (shadcn/ui), AuthShell, ThemeToggle, ActivityDrawer
│       │   ├── context/          # AuthProvider & ThemeProvider
│       │   ├── lib/              # Typed API client, Zod schemas, demo-delay helper
│       │   └── pages/            # SignInPage, SignUpPage, ApplicationPage
│       ├── test/                 # Vitest + React Testing Library suite
│       ├── Dockerfile
│       ├── nginx.conf
│       └── vercel.json
├── docker-compose.yml            # MongoDB 7 replica set (rs0) + API + Web containers
├── pnpm-workspace.yaml
├── package.json
├── README.md
└── AI.md                         # Transparent record of AI agent usage & design decisions
```

> **Why Prisma v6?** Prisma 7 temporarily removed native MongoDB connector support during its engine rewrite. This project pins `prisma@^6.19.0` and `@prisma/client@^6.19.0`, which fully support MongoDB along with `binaryTargets` for Windows/macOS (`native`), Alpine Docker (`linux-musl-openssl-3.0.x`), and Vercel Serverless (`rhel-openssl-3.0.x`).

---

## Prerequisites

- **Node.js** `>= 20` (tested with Node 22 & 24)
- **pnpm** `>= 9` (enable via `corepack enable` or `npm i -g pnpm`)
- **Database** (choose one of the setup options below):
  - **Docker Desktop for Windows** or **Docker Engine + Compose plugin on Linux**, **OR**
  - **Local MongoDB 6/7+** configured as a single-node replica set (`rs0`), **OR**
  - **MongoDB Atlas** free cluster URI

---

## Setup & Running Locally

### Option 1 — Full Stack with Docker Compose (Recommended for One-Command Startup)

Runs MongoDB 7 (automatically initialized as replica set `rs0`), the NestJS API, and the Nginx-served React frontend.

#### Prerequisites by OS
- **Windows (Docker Desktop)**:
  1. Install [Docker Desktop for Windows](https://docs.docker.com/desktop/setup/install/windows-install/) with the **WSL 2** backend enabled.
  2. Start Docker Desktop and wait until the engine indicator shows **Running**.
- **Linux (Docker Engine + Compose v2)**:
  1. Install Docker Engine and the Compose plugin (`docker-compose-plugin`) following the [official Docker Linux guide](https://docs.docker.com/engine/install/).
  2. Ensure the daemon is active (`sudo systemctl enable --now docker`) and optionally add your user to the `docker` group (`sudo usermod -aG docker $USER`, then re-login).

#### Start Everything
```bash
docker compose up --build
```

Once ready:
- **Web App**: `http://localhost:5173`
- **API Base**: `http://localhost:3001/api`
- **Swagger API Docs**: `http://localhost:3001/api/docs`
- **Health Check**: `http://localhost:3001/api/health`

To stop containers (preserving MongoDB data volume):
```bash
docker compose down
```
To stop and wipe the database volume:
```bash
docker compose down -v
```

---

### Option 2 — Docker for MongoDB Only + Local Dev Servers (Best for Active Development)

1. **Install workspace dependencies**:
   ```bash
   pnpm install
   ```

2. **Start MongoDB replica set via Docker**:
   ```bash
   pnpm docker:mongo
   ```
   *(This starts `mongo` and runs `mongo-init` to initialize replica set `rs0` automatically.)*

3. **Create environment files**:
   - Windows PowerShell:
     ```powershell
     Copy-Item apps/api/.env.example apps/api/.env
     Copy-Item apps/web/.env.example apps/web/.env
     ```
   - Linux / macOS:
     ```bash
     cp apps/api/.env.example apps/api/.env
     cp apps/web/.env.example apps/web/.env
     ```
   *(Replace `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in `apps/api/.env` with strong random strings of at least 32 characters.)*

4. **Push Prisma schema & indexes to MongoDB**:
   ```bash
   pnpm prisma:push
   ```

5. **Run both API and Web dev servers concurrently**:
   ```bash
   pnpm dev
   ```
   - Frontend (Vite HMR): `http://localhost:5173`
   - Backend (NestJS watch): `http://localhost:3001/api`
   - Swagger UI: `http://localhost:3001/api/docs`

---

### Option 3 — Local MongoDB Installed Directly on Your PC (No Docker)

Prisma requires MongoDB to run as a **replica set** so transactional writes work cleanly.

#### Windows (MongoDB Community Server)
1. Install MongoDB Community Server and `mongosh`.
2. Edit `C:\Program Files\MongoDB\Server\<version>\bin\mongod.cfg` (as Administrator) and add:
   ```yaml
   replication:
     replSetName: "rs0"
   ```
3. Restart the **MongoDB Server** Windows service (from Services or PowerShell `Restart-Service MongoDB`).
4. Initialize the replica set once:
   ```powershell
   mongosh --eval "rs.initiate({_id: 'rs0', members: [{_id: 0, host: '127.0.0.1:27017'}]})"
   ```

#### Linux (Ubuntu/Debian/Fedora)
1. Install `mongodb-org` and `mongodb-mongosh`.
2. Edit `/etc/mongod.conf` and add:
   ```yaml
   replication:
     replSetName: "rs0"
   ```
3. Restart MongoDB and initialize the replica set:
   ```bash
   sudo systemctl restart mongod
   mongosh --eval "rs.initiate({_id: 'rs0', members: [{_id: 0, host: '127.0.0.1:27017'}]})"
   ```

#### Connect the App
Use this connection string in `apps/api/.env`:
```env
DATABASE_URL="mongodb://127.0.0.1:27017/solis_auth?replicaSet=rs0&directConnection=true"
```
Then run:
```bash
pnpm install
pnpm prisma:push
pnpm dev
```

---

## Environment Variables

### Backend (`apps/api/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `production`, or `test` |
| `PORT` | No | `3001` | Local HTTP port |
| `DATABASE_URL` | **Yes** | — | MongoDB URI with `replicaSet` (or MongoDB Atlas `mongodb+srv://...`) |
| `JWT_ACCESS_SECRET` | **Yes** | — | Signing secret for access tokens (min 16 chars; use 32+ random bytes) |
| `JWT_REFRESH_SECRET` | **Yes** | — | Distinct signing secret for refresh tokens (min 16 chars; use 32+ random bytes) |
| `JWT_ACCESS_EXPIRES_IN` | No | `15m` | Access token TTL (`15m`, `1h`, etc.) |
| `JWT_REFRESH_EXPIRES_IN` | No | `7d` | Refresh token & DB session TTL |
| `CORS_ORIGINS` | No | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed frontend origins |
| `LOG_LEVEL` | No | `info` | Pino log verbosity (`debug`, `info`, `warn`, `error`) |
| `THROTTLE_TTL_MS` | No | `60000` | Global rate-limit window in milliseconds |
| `THROTTLE_LIMIT` | No | `60` | Max requests per IP per window |

### Frontend (`apps/web/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_URL` | No | `http://localhost:3001/api` | Full API base URL (including `/api`, no trailing slash) |
| `VITE_DEMO_DELAY_MS` | No | `600` | Optional artificial delay (ms) to preview spinners/loaders; set `0` to disable |

---

## Preview Loading Delays (Easy to Remove)

Per project requirements, short artificial delays (~450–650 ms) are included around session boot, sign-in, sign-up, sign-out, and activity loading so loading spinners are clearly visible during review.

- **Disable via environment**: set `VITE_DEMO_DELAY_MS=0` in `apps/web/.env`.
- **Remove permanently**: search for `DEMO_DELAY` in `apps/web/src/` (calls in `src/context/auth-context.tsx` and `src/components/activity-drawer.tsx`) and remove those lines along with `apps/web/src/lib/demo-delay.ts`.
- Unit tests (`MODE === 'test'`) bypass this delay automatically.

---

## API Documentation & Endpoints

Interactive OpenAPI / Swagger documentation is served automatically at:
- **Swagger UI**: `http://localhost:3001/api/docs`
- **OpenAPI JSON**: `http://localhost:3001/api/docs-json`

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API and MongoDB ping status |
| `POST` | `/api/auth/signup` | Public (throttled) | Create user account, start session, return tokens |
| `POST` | `/api/auth/signin` | Public (throttled) | Authenticate user, start session, return tokens |
| `POST` | `/api/auth/refresh` | Public (throttled) | Rotate refresh token & issue new access token |
| `GET` | `/api/auth/me` | **Bearer JWT** | Fetch authenticated user profile & active session summary |
| `POST` | `/api/auth/logout` | **Bearer JWT or `refreshToken`** | Revoke current session immediately in MongoDB (works even if the short-lived access token already expired) |
| `POST` | `/api/auth/logout-all` | **Bearer JWT** | Revoke all active sessions for the signed-in user |
| `POST` | `/api/activity/visit` | Optional Bearer (throttled) | Record client page visit or UI interaction |
| `GET` | `/api/activity` | **Bearer JWT** | List recent logged visits & auth interactions (`?limit=15`) |

### Error Response Format
All errors pass through `AllExceptionsFilter` and return a consistent JSON envelope:
```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Password must contain at least one special character",
  "details": [
    {
      "field": "password",
      "messages": ["Password must contain at least one special character"]
    }
  ],
  "timestamp": "2026-12-08T17:45:00.000Z",
  "path": "/api/auth/signup",
  "requestId": "c34f6e20-..."
}
```

---

## Testing & CI/CD

### Local Test & Quality Commands
```bash
pnpm lint          # ESLint across API and Web
pnpm typecheck     # TypeScript strict checks across API and Web
pnpm test          # Backend Jest unit tests + Frontend Vitest component tests
pnpm test:api:e2e  # Full Supertest E2E suite (requires running MongoDB replica set)
pnpm build         # Production builds for API and Web
```

### GitHub Actions (`.github/workflows/ci.yml`)
Runs automatically on every push to `main` and every pull request:
1. **`lint-typecheck-unit`**: Installs with `--frozen-lockfile`, runs ESLint, TypeScript typecheck, backend Jest unit tests, frontend Vitest tests, and both production builds.
2. **`api-e2e`**: Starts a Docker MongoDB 7 single-node replica set (`rs0`), runs `prisma db push`, and executes the full Supertest E2E suite (validation, signup, duplicate email 409, protected `/me`, activity logging, refresh rotation & reuse revocation, signin, and immediate post-logout token rejection).
3. **`docker-build`**: Verifies multi-stage Docker builds for both `apps/api/Dockerfile` and `apps/web/Dockerfile` using Buildx cache.

---

## Deploying to Vercel (Two Projects from One Monorepo)

Both applications are pre-configured for Vercel deployment out of the box:

### 1. Deploy the Backend (`apps/api`)
1. Create a MongoDB Atlas cluster (Atlas clusters run as replica sets by default) and copy its `mongodb+srv://...` connection string.
2. Import this repository in Vercel and create a project with:
   - **Root Directory**: `apps/api`
   - **Framework Preset**: Other
   - **Build Command**: `pnpm build` (runs `prisma generate && nest build`, pre-configured in `apps/api/vercel.json`)
3. Add environment variables in Vercel Project Settings:
   - `NODE_ENV=production`
   - `DATABASE_URL=<your-mongodb-atlas-uri>`
   - `JWT_ACCESS_SECRET=<strong-32+-char-secret>`
   - `JWT_REFRESH_SECRET=<strong-32+-char-secret>`
   - `JWT_ACCESS_EXPIRES_IN=15m`
   - `JWT_REFRESH_EXPIRES_IN=7d`
   - `CORS_ORIGINS=https://<your-web-project>.vercel.app`
4. Push the Prisma schema/indexes once against Atlas:
   ```bash
   DATABASE_URL="<your-mongodb-atlas-uri>" pnpm prisma:push
   ```
5. Deploy. Vercel routes requests through `apps/api/api/index.ts`.

### 2. Deploy the Frontend (`apps/web`)
1. Import the same repository in Vercel as a second project with:
   - **Root Directory**: `apps/web`
   - **Framework Preset**: Vite (`apps/web/vercel.json` handles SPA rewrites)
2. Add environment variables:
   - `VITE_API_URL=https://<your-api-project>.vercel.app/api`
   - `VITE_DEMO_DELAY_MS=0` *(or keep `600` if you want preview spinners active)*
3. Deploy and ensure the live frontend URL is included in the API project's `CORS_ORIGINS`.

---

## Phase 2 Roadmap: Google Sign-In

The MongoDB/Prisma data model is already prepared for Google Sign-In without breaking Phase 1 accounts:
- `User.passwordHash` is nullable for OAuth-only sign-ups.
- `OAuthAccount` stores `{ userId, provider: AuthProvider.GOOGLE, providerAccountId, accessToken, refreshToken, expiresAt }` with a unique index on `[provider, providerAccountId]`.
- Adding Phase 2 only requires adding a Passport Google OAuth strategy (or Google ID-token verification endpoint) in `apps/api/src/auth/` that upserts `User` + `OAuthAccount` and issues the same `Session` + JWT pair.
