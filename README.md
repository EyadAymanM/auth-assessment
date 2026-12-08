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
- **Google Sign-In (Phase 2)**:
  - Native **Google Identity Services (GIS)** button on both `/signin` and `/signup` (lazy-loaded only when `VITE_GOOGLE_CLIENT_ID` is configured; automatically matches light/dark mode and container width).
  - Server-side cryptographic ID-token verification via `google-auth-library` (`POST /api/auth/google`), persisting linked `OAuthAccount` records (`AuthProvider.GOOGLE`) and issuing the same MongoDB-backed `Session` + JWT tokens.
  - Prevents account takeover by requiring verified Google emails (`email_verified === true`) and refusing automatic linking onto unverified local password accounts (`409 Conflict`).
  - Displays Google profile avatar and provider badge on `/app`.

---

## Architecture & Repository Structure

```text
.
├── .github/workflows/ci.yml      # Lint, typecheck, unit tests, MongoDB E2E tests, Docker build checks
├── apps/
│   ├── api/                      # NestJS + Prisma 6 + MongoDB API
│   │   ├── api/index.js          # Thin Vercel Serverless wrapper -> dist/serverless.js
│   │   ├── prisma/schema.prisma  # User, OAuthAccount, Session, ActivityLog
│   │   ├── src/
│   │   │   ├── activity/         # Visit/interaction logging endpoints & service
│   │   │   ├── auth/             # Local + Google OAuth, sessions, JWT strategy & guards
│   │   │   ├── common/           # Global exception filter, decorators, request metadata
│   │   │   ├── config/           # Environment validation (class-validator)
│   │   │   ├── health/           # GET /api/health with MongoDB ping
│   │   │   ├── prisma/           # Global PrismaService lifecycle wrapper
│   │   │   ├── app.factory.ts    # Shared Nest configuration (local, Vercel, E2E tests)
│   │   │   ├── app.module.ts
│   │   │   ├── main.ts
│   │   │   └── serverless.ts     # Compiled Vercel NestJS handler (preserves DI metadata)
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
| `GOOGLE_CLIENT_ID` | No | `""` | Google OAuth 2.0 Web Client ID (enables `POST /api/auth/google`; must match `VITE_GOOGLE_CLIENT_ID`) |
| `CORS_ORIGINS` | No | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed frontend origins (trailing slashes stripped automatically) |
| `LOG_LEVEL` | No | `info` | Pino log verbosity (`debug`, `info`, `warn`, `error`) |
| `THROTTLE_TTL_MS` | No | `60000` | Global rate-limit window in milliseconds |
| `THROTTLE_LIMIT` | No | `60` | Max requests per IP per window |

### Frontend (`apps/web/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_URL` | No | `http://localhost:3001/api` | Full API base URL (including `/api`, no trailing slash) |
| `VITE_GOOGLE_CLIENT_ID` | No | `""` | Public Google OAuth 2.0 Web Client ID (renders the Google Sign-In button when set) |
| `VITE_DEMO_DELAY_MS` | No | `600` (dev) / `0` (prod) | Optional artificial delay (ms) to preview spinners/loaders; defaults to `0` in production unless explicitly set |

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
| `POST` | `/api/auth/google` | Public (throttled) | Verify Google ID token (`{ credential }`), create/sign in user, start session |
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

## Deploying to Vercel with MongoDB Atlas & Google Sign-In (In Exact Order)

> **Branch Note:** The `main` branch stays on **Phase 1** (local email/password auth) for anyone cloning the repo. This `phase-2/google-auth-vercel` branch adds Google Sign-In and Vercel serverless + MongoDB Atlas deployment.
>
> **Secret Safety Rule:** Never commit `.env`, `.env.local`, or real connection strings/secrets to Git. `.gitignore` ignores all `.env*` files (except `.env.example`), `.vercel/`, `*.pem`, `*.key`, and `service-account*.json`. Enter all real secrets strictly in **Vercel → Project Settings → Environment Variables** or local gitignored `.env` files.

Follow these steps **in order** so each service already has the values it needs from the previous one:

### Step 1 — MongoDB Atlas (Database First)
1. Create a free **M0** cluster in [MongoDB Atlas](https://www.mongodb.com/atlas) (Atlas clusters run as replica sets by default, which Prisma requires).
2. Go to **Database Access** → create a database user with read/write access and note the username & password.
3. Go to **Network Access** → click **Add IP Address** → allow `0.0.0.0/0` (required for Vercel Serverless Functions' dynamic egress IPs).
4. Go to **Database → Connect → Drivers** and copy your SRV URI, adding the database name (`solis_auth`) before the `?`:
   ```text
   mongodb+srv://<db_user>:<db_password>@<cluster>.mongodb.net/solis_auth?retryWrites=true&w=majority&appName=SolisAuth
   ```
   *(URL-encode any special characters in the password such as `@`, `#`, `:`, or `/`.)*
5. Push the Prisma schema and unique indexes once against Atlas from your terminal without writing the URI to any tracked file:
   - **PowerShell (Windows)**:
     ```powershell
     $env:DATABASE_URL="mongodb+srv://<db_user>:<db_password>@<cluster>.mongodb.net/solis_auth?retryWrites=true&w=majority"
     pnpm prisma:push
     Remove-Item Env:DATABASE_URL
     ```
   - **Bash (Linux / macOS)**:
     ```bash
     DATABASE_URL="mongodb+srv://<db_user>:<db_password>@<cluster>.mongodb.net/solis_auth?retryWrites=true&w=majority" pnpm prisma:push
     ```

### Step 2 — Google Cloud Console (Create OAuth Web Client ID)
Because Solis uses the **Google Identity Services ID-Token flow**, you only need the **Web Client ID** (no OAuth Client Secret required):
1. Open [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials) and create/select a project.
2. Configure the **OAuth consent screen** (External, add app name, support email, and add your Google account under **Test users** while in Testing mode).
3. Click **Create Credentials → OAuth client ID → Application type: Web application**.
4. Under **Authorized JavaScript origins**, add `http://localhost:5173` for now (you will add your Vercel frontend URL in Step 5). Leave Authorized redirect URIs empty.
5. Click **Create** and copy the **Client ID** (`xxxx.apps.googleusercontent.com`).

### Step 3 — Deploy the Backend (`apps/api`) on Vercel
1. In Vercel, import this GitHub repository and configure the first project:
   - **Root Directory**: `apps/api`
   - **Framework Preset**: Other
   - **Build Command**: `pnpm build` (already set in `apps/api/vercel.json`; compiles `src/serverless.ts` → `dist/serverless.js` served via `apps/api/api/index.js`)
   - **Git Branch**: deploy from `phase-2/google-auth-vercel` (in Project Settings → Git → Production Branch, or deploy it as a branch/preview deployment)
2. Add Environment Variables in **Vercel → Project Settings → Environment Variables**:
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = *(your MongoDB Atlas URI from Step 1)*
   - `JWT_ACCESS_SECRET` = *(generate locally with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) *
   - `JWT_REFRESH_SECRET` = *(a second distinct 48-byte random hex string)*
   - `JWT_ACCESS_EXPIRES_IN` = `15m`
   - `JWT_REFRESH_EXPIRES_IN` = `7d`
   - `GOOGLE_CLIENT_ID` = *(your Google Web Client ID from Step 2)*
   - `CORS_ORIGINS` = `http://localhost:5173` *(temporary — you will add your Vercel web URL in Step 5)*
3. Deploy and copy your live API URL (`https://<your-api-project>.vercel.app`).
4. Verify `https://<your-api-project>.vercel.app/api/health` returns `{"status":"ok","database":"connected",...}`.

### Step 4 — Deploy the Frontend (`apps/web`) on Vercel
1. Import the **same repository** in Vercel as a second project:
   - **Root Directory**: `apps/web`
   - **Framework Preset**: Vite (`apps/web/vercel.json` handles SPA rewrites)
   - **Git Branch**: `phase-2/google-auth-vercel`
2. Add Environment Variables:
   - `VITE_API_URL` = `https://<your-api-project>.vercel.app/api` *(from Step 3, no trailing slash)*
   - `VITE_GOOGLE_CLIENT_ID` = *(your Google Web Client ID from Step 2)*
   - `VITE_DEMO_DELAY_MS` = `0` *(optional — production defaults to `0` if omitted)*
3. Deploy and copy your live Frontend URL (`https://<your-web-project>.vercel.app`).

### Step 5 — Final Cross-Wiring (Connect Web URL to Google & API CORS)
1. **Google Cloud Console**: Open your Web OAuth Client ID from Step 2 → under **Authorized JavaScript origins**, add `https://<your-web-project>.vercel.app` (no trailing slash) → **Save**. *(Google can take 1–5 minutes to propagate.)*
2. **Vercel Backend Project (`apps/api`)**: Go to **Settings → Environment Variables** → update `CORS_ORIGINS` to:
   ```text
   https://<your-web-project>.vercel.app,http://localhost:5173
   ```
   Then trigger a **Redeploy** of the backend project so the updated `CORS_ORIGINS` takes effect.

### Step 6 — Verify Live End-to-End
1. Visit `https://<your-web-project>.vercel.app` → test email/password Sign Up & Sign In, then **Sign in with Google**.
2. Confirm `/app` shows your name, Google avatar/badge, Recent Activity drawer, and that clicking **Log out** revokes the session cleanly.
