# AI Usage & Interaction Log (`AI.md`)

This document transparently records all AI agent interactions, tooling, model details, design decisions, and verification steps used to design and build this repository.

---

## Agent & Environment Metadata

| Field | Value |
| --- | --- |
| **Agent / Tool** | Antigravity (Google Deepmind Agentic AI Assistant) |
| **Models Used** | **Gemini 4 Neon** (primary build, discovery interview, bug fixes, UI polish, verification) · **Claude Opus 5.5** (security & edge-case repository audit) |
| **Session Date** | 2026-12-08 |
| **Workspace** | `d:\Playground\auth-assignment` |
| **Local Toolchain** | Windows, Node.js v24.18.0, pnpm 12.6.0, Docker 29.8.0 |
| **Skills & Workflows Applied** | `/grill-me` (structured design interview), `design-taste-frontend` (`tasteskill 2.5.1`) |

---

## 1. Initial User Prompt

The user requested a modular full-stack authentication application with:
- **Frontend**: React + Vite + TypeScript, styled using the local `design-taste-frontend` skill, Motion animations, dark & light mode, primary brand color `#fc794b` with a derived palette, latest Tailwind CSS (v4), and shadcn/ui components.
- **Backend**: NestJS + MongoDB + Prisma ODM (supporting Docker Desktop on Windows, Docker on Linux, or locally installed MongoDB), protected endpoints after login, error handling, user visit & interaction logging, API documentation, basic tests, and GitHub Actions CI/CD for tests and Docker builds.
- **Business Requirements**:
  - Sign Up form validating Email (valid format), Name (min 3 chars), and Password (min 8 chars, >= 1 letter, >= 1 number, >= 1 special char).
  - Sign In form (Email, Password).
  - Application page displaying `"Welcome, {user name}"` / `"Welcome to the application."` and a Logout button to end the session.
- **Future Plans**:
  - Vercel hosting readiness for React/Vite TS + NestJS.
  - Phase 2 Google Sign-In modelled in the Prisma schema (not implemented in Phase 1 UI/flows).
- **Documentation & Process**:
  - Comprehensive `README.md`.
  - Complete AI usage log in `AI.md`.
  - Invoked `/grill-me` to surface and resolve all open architectural decisions one question at a time before coding.

---

## 2. Structured Discovery Interview (`/grill-me`)

Before generating code, the agent inspected the empty workspace, read `design-taste-frontend/SKILL.md`, and walked through 8 sequential architectural questions using interactive prompts:

| # | Decision Area | User Selection / Input |
| --- | --- | --- |
| 1 | **Repository & Vercel Topology** | `pnpm` monorepo (`apps/web` + `apps/api`) configured for two Vercel projects with CORS + serverless NestJS entry, plus root `docker-compose.yml` for local full-stack. |
| 2 | **Auth & Session Revocation** | Short-lived Bearer JWT access token (`15m`) + DB-backed rotating refresh token (`7d`) stored in MongoDB `Session` model, enabling immediate server-side revocation on Logout and reliable cross-origin operation across separate `*.vercel.app` domains. |
| 3 | **Application Page & Protected Endpoints** | Keep `/app` minimal (`Welcome, {Name}`, `Welcome to the application.`, account badge from `GET /api/auth/me`, Logout button, and a subtle collapsible Recent Activity panel backed by `GET /api/activity`), plus full protected endpoints documented in Swagger. |
| 4 | **Visit & Interaction Logging** | Full journey tracking: `nestjs-pino` structured server logs (with request IDs & secret redaction) plus MongoDB `ActivityLog` recording backend auth/API events and rate-limited frontend telemetry via `POST /api/activity/visit`. |
| 5 | **Navigation & Post-Signup Flow** | Root `/` redirects to `/app` when signed in or `/signin` when signed out; completing Sign Up creates a session immediately and enters `/app`. |
| 6 | **Phase 2 Google Sign-In Schema** | Dedicated `OAuthAccount` model linked 1:N to `User` (`AuthProvider` enum + compound unique `[provider, providerAccountId]`) alongside nullable `passwordHash`, `avatarUrl`, and `emailVerified` on `User`. |
| 7 | **Visual Direction, Brand & Demo Delays** | Editorial split-screen auth + calm full-bleed Application page with a coined understated name (**Solis**) and warm neutral light/dark palette built around `#fc794b`. **Custom user addition**: add removable delays wrapped in comments so loaders/spinners can be previewed clearly. |
| 8 | **Testing & CI/CD Scope** | Full GitHub Actions CI: ESLint, TypeScript typecheck, backend Jest unit tests + Supertest E2E tests against a MongoDB replica-set container, frontend Vitest + Testing Library tests, production builds, and Docker image build verification (no registry push). |

---

## 3. Key Research & Engineering Decisions Made During Implementation

1. **Prisma Version Compatibility with MongoDB**:
   - The agent researched Prisma 7 vs Prisma 6 MongoDB compatibility via web search before installing dependencies and confirmed Prisma 7 deferred MongoDB connector support.
   - Pinned `prisma@^6.19.0` and `@prisma/client@^6.19.0` with `binaryTargets = ["native", "linux-musl-openssl-3.0.x", "rhel-openssl-3.0.x"]` for seamless local Windows/Linux, Alpine Docker, and Vercel Serverless operation.
2. **Design System & Accessibility (`design-taste-frontend`)**:
   - Read `SKILL.md`, `references/system.md`, `references/motion.md`, and `references/copy.md`.
   - Computed WCAG luminance contrast for `#fc794b` (~0.351): paired `#fc794b` primary buttons with dark warm ink (`#181512`, ~6.9:1 contrast) instead of white text (~2.6:1), and derived a warm neutral alabaster (`#faf8f5`) / volcanic charcoal (`#12100e`) surface scale with zero violet/lavender tints.
   - Used `motion/react` wrapped in `<MotionConfig reducedMotion="user">` with smooth ease-out curves (`[0.22, 1, 0.36, 1]`) and tactile fine-pointer button press feedback.
3. **Security & Reliability**:
   - Embedded `sid` (MongoDB Session ID) in access JWTs and validated active non-revoked session state in `JwtStrategy`, guaranteeing immediate server-side revocation on Logout.
   - Hashed refresh tokens with SHA-256 and implemented reuse detection (revoking the session if an already-rotated token is replayed).
   - Shared `configureApp()` in `apps/api/src/app.factory.ts` across local bootstrap, Vercel serverless handler (`apps/api/api/index.ts`), and Supertest E2E tests to prevent configuration drift.
4. **Toolchain Fixes Encountered & Resolved**:
   - Configured `allowBuilds` in `pnpm-workspace.yaml` for pnpm 12 so Prisma engines and esbuild lifecycle scripts execute cleanly without manual prompts.
   - Added explicit CORS callback typings in `app.factory.ts` and Vite `ImportMetaEnv` typings in `apps/web/src/vite-env.d.ts` to satisfy strict TypeScript (`noImplicitAny`, `strict: true`).
   - Added Rollup `manualChunks` splitting (`react`, `motion`, `forms`) in `apps/web/vite.config.ts` to eliminate large-chunk build warnings.
   - Configured `apps/web/src/lib/demo-delay.ts` with fenced `DEMO_DELAY_START` / `DEMO_DELAY_END` comments and automatic bypass when `MODE === 'test'`.

---

## 4. Follow-Up Interactions & E2E Bug Fixes

1. **Brand Name Clarification**: User asked what *Solis* stands for and why it was chosen; explained the Latin root ("of the sun"), color alignment with `#fc794b`, and adherence to `design-taste-frontend` naming discipline.
2. **Live MongoDB E2E Test Diagnosis (`pnpm test:api:e2e`)**: User reported 3 failing E2E tests against live MongoDB. Reproduced and fixed two real-world bugs in `apps/api/src/auth/auth.service.ts`:
   - **Prisma + MongoDB nullable filter mismatch (caused 2 failures: `activeSessions === 0` on `/api/auth/me` and logout not revoking the session)**: Creating a `Session` without explicitly passing `revokedAt: null` omits the field from the BSON document, so Prisma's `where: { revokedAt: null }` does not match unset fields. Fixed by explicitly writing `revokedAt: null` on session creation and filtering active sessions with `OR: [{ revokedAt: null }, { revokedAt: { isSet: false } }]` across `getProfile`, `logout`, and `logoutAll`.
   - **Same-second JWT rotation collision (caused 1 failure on `/api/auth/refresh`)**: Rotating a refresh token within the same 1-second `iat` tick produced an identical JWT string. Fixed by attaching a unique RFC 7519 `jwtid: crypto.randomUUID()` (`jti`) claim to every access and refresh token in `issueTokenPair`.
3. **Theme Switch Reveal Animation (`design-taste-frontend` motion craft)**: User asked for a corner/cursor-origin light/dark theme transition aligned with `design-taste-frontend`. Implemented a native View Transitions API (`document.startViewTransition`) circular `clip-path` wipe expanding from the exact pointer click coordinate (or toggle button center for keyboard activation) using the `motion.md` curve (`cubic-bezier(0.22, 1, 0.36, 1)`, `480ms`), with instant fallback under `prefers-reduced-motion: reduce` and unsupported browsers.
4. **Multi-Session Clarification & "Log out all devices" Action**: User asked about the `active sessions` counter and why older unrevoked sessions persisted after signing out of a single tab; explained per-user session scoping and added a secondary **Log out all devices** button wired to `POST /api/auth/logout-all` via `AuthContext.signOutAll()`, plus a Vitest component test covering it.
4. **Animated Responsive Auth Hero Panel (`AuthShell`)** *(Gemini 4 Neon)*: User requested smooth width resizing and animated show/hide for the left editorial hero panel ("Server-verified accounts with clean session termination.") instead of snapping out at narrow widths. Replaced `hidden lg:flex` with a Motion-animated shutter (`width` + `opacity` + fixed-width inner sliding track so copy never squishes/reflows mid-collapse), synchronized header `<BrandMark />` fade-in, `inert`/`aria-hidden` accessibility management, and a desktop toggle control (`PanelLeftClose` / `PanelLeftOpen`).

---

## 5. Security & Edge-Case Audit (Multi-Model Review)

The user switched models to **Claude Opus 5.5** to run an independent security and edge-case audit across the repository, then switched back to **Gemini 4 Neon** to fix the two highest-priority user-facing session issues while documenting the remaining items as out of scope for this assignment.

### Issues Found by Claude Opus 5.5 & Fixed by Gemini 4 Neon

1. **Logout failed to revoke the MongoDB session once the short-lived access token expired**:
   - *Finding (Claude Opus 5.5)*: `POST /api/auth/logout` required a valid Bearer access token and the frontend sent `retryOnUnauthorized: false`. If the 15-minute access token had expired, logout returned `401`, cleared `localStorage`, and left the 7-day refresh token active in MongoDB.
   - *Fix (Gemini 4 Neon)*: Updated `POST /api/auth/logout` (`apps/api/src/auth/auth.controller.ts`, `apps/api/src/auth/auth.service.ts`, `apps/api/src/auth/dto/logout.dto.ts`) to use `OptionalJwtAuthGuard` and accept an optional `{ refreshToken }` payload (already redacted by Pino). When the access token is missing or expired, the server verifies the refresh token signature and SHA-256 hash against MongoDB `Session` and revokes `revokedAt` immediately; requests with neither valid token still fail with `401`. Updated `apiClient.logout()` (`apps/web/src/lib/api.ts`) to include the stored `refreshToken`. Added backend unit, E2E, and frontend tests covering this path.
2. **Stale `/app` UI after session death & no multi-tab logout sync**:
   - *Finding (Claude Opus 5.5)*: When a protected API call returned `401` and refresh also failed, `api.ts` cleared `localStorage` without notifying `AuthContext`, leaving the user on `/app`. Logging out in one tab also did not update other open tabs.
   - *Fix (Gemini 4 Neon)*: Exported `AUTH_EXPIRED_EVENT` and `TOKEN_STORAGE_KEY` from `apps/web/src/lib/api.ts`, differentiated invalid refresh rejections from transient offline network errors, and dispatched `AUTH_EXPIRED_EVENT` whenever a protected session dies. Updated `AuthProvider` (`apps/web/src/context/auth-context.tsx`) to clear auth state on `AUTH_EXPIRED_EVENT` (redirecting `/app` → `/signin` via `ProtectedRoute`) and subscribe to browser `storage` events for instant cross-tab logout and sign-in/account-switch sync. Added Vitest coverage in `apps/web/test/application.test.tsx`.

### Additional Audit Findings Intentionally Deferred (Assignment Scope)

The following items were also identified by **Claude Opus 5.5** and intentionally left unimplemented because this repository is scoped as a Phase 1 assignment rather than a public production deployment:

- **Concurrent cross-tab refresh race**: Simultaneous refresh calls using the same token across two tabs can race on `findUnique` → `update` and trigger reuse detection (production fix: atomic conditional `updateMany` + brief grace window).
- **Docker Compose local defaults**: Compose exposes MongoDB on `27017` without authentication and provides fallback dev JWT secrets for one-command local startup (production fix: bind `127.0.0.1`, enable MongoDB auth/keyfile, and reject default secrets when `NODE_ENV=production`).
- **Serverless rate-limiting & proxy IP trust**: `ThrottlerModule` uses in-memory storage (resets across Vercel serverless instances) and `request-meta.util.ts` reads `X-Forwarded-For` without Express `trust proxy` configuration (production fix: Redis-backed throttler or Vercel Firewall + `app.set('trust proxy', 1)`).
- **Login timing & bcrypt 72-byte ceiling**: `signIn` skips `bcrypt.compare` on unknown emails (minor timing side-channel) and `bcryptjs` silently truncates inputs past 72 UTF-8 bytes (production fix: constant-time dummy hash check + 72-byte cap or SHA-256 pre-hash).
- **Anonymous activity metadata bounds & TTL cleanup**: `POST /api/activity/visit` accepts arbitrary JSON objects in `metadata`, and expired sessions / old activity logs do not yet have MongoDB TTL indexes configured.
- **Production hardening toggles**: `VITE_DEMO_DELAY_MS` intentionally defaults to `600ms` for reviewer demo visibility (set `0` for production), Swagger UI at `/api/docs` stays enabled for easy evaluation, web tokens live in `localStorage` without a host-level CSP header, and Docker containers use default base-image users.

---

## 6. Phase 2: Google Sign-In, MongoDB Atlas & Vercel Hosting Setup (Branch `phase-2/google-auth-vercel`)

Implemented by **Gemini 4 Neon** on a dedicated `phase-2/google-auth-vercel` branch so `main` remains clean as Phase 1 for anyone cloning the repository:
- **Backend Google Sign-In (`POST /api/auth/google`)**: Added `google-auth-library` (`GoogleTokenVerifierService`), `GoogleAuthDto`, and `AuthService.signInWithGoogle`. Verifies Google Identity Services ID tokens cryptographically against `GOOGLE_CLIENT_ID`, requires `email_verified === true`, creates/links `OAuthAccount` (`AuthProvider.GOOGLE`) + MongoDB `Session` + JWTs, redacts `req.body.credential` in Pino logs, and refuses auto-linking onto unverified local password accounts (`409 Conflict`) to prevent account-takeover pre-hijacking.
- **Frontend Google Sign-In (`GoogleSignInButton`)**: Built a zero-wrapper native Google Identity Services component (`apps/web/src/components/google-sign-in-button.tsx`) to avoid React 19 peer dependency conflicts with `@react-oauth/google`. Lazy-loads Google's GIS script only when `VITE_GOOGLE_CLIENT_ID` is configured, adapts width via `ResizeObserver` and light/dark theme dynamically, renders on `/signin` and `/signup`, and displays Google avatar + provider badge on `/app`.
- **Vercel Serverless & MongoDB Atlas Hardening**:
  - Replaced raw `apps/api/api/index.ts` with `tsc`-compiled `apps/api/src/serverless.ts` → `dist/serverless.js` + thin CommonJS shim `apps/api/api/index.js` and `includeFiles: "{dist/**,prisma/**}"` in `apps/api/vercel.json`, preventing `@vercel/node`'s esbuild from stripping NestJS TypeScript decorator metadata.
  - Enabled Express `trust proxy`, stripped trailing slashes from `CORS_ORIGINS`, returned clean CORS denials instead of 500 errors, defaulted `demo-delay.ts` to `0ms` in production builds unless `VITE_DEMO_DELAY_MS` is explicitly set, tightened `.gitignore` against secret files, and updated `README.md` with step-by-step MongoDB Atlas, Google Cloud Console, and two-project Vercel deployment guides.

---

## 7. Verification Summary

The following checks were executed and confirmed passing by the agent:
- `pnpm install` — Clean lockfile generation & Prisma Client v6.19.3 generation.
- `prisma validate` — MongoDB schema validated cleanly.
- `pnpm lint` — ESLint passed with **0 errors and 0 warnings** across `apps/api` and `apps/web`.
- `pnpm typecheck` — TypeScript passed cleanly in both workspaces.
- `pnpm test` — All **18/18** NestJS Jest unit tests and **12/12** React/Vitest component tests passed.
- `pnpm test:api:e2e` — All **13/13** Supertest E2E tests passed against live MongoDB (`rs0`).
- `nest build` & `pnpm build:web` — Clean NestJS serverless/local builds (`api/index.js` verified loadable) and Vite production bundle.
- Secret hygiene check — Verified zero `.env` or secret files tracked or staged in Git.
