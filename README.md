# MyClub

MyClub is a multi-tenant club management platform for amateur sports teams. Its goal is to centralize day-to-day team operations in one place—helping managers coordinate rosters, schedules, lineups, attendance, finances, and equipment from the browser, while enabling players to RSVP, track fixtures, and view their personal stats on mobile or web.

## Features

One account can belong to multiple clubs with different roles (such as managing one club and playing for another), with a club switcher to move between memberships.

- **Landing page.** Visitors sign in or create a club from the home page. An active session stays on that page, and Sign in / Create your club become a single Manage Your Club action that opens the club home.

- **Notification centre.** Collects club announcements, in-app alerts, and upcoming event or RSVP reminders from the past 3 days, with quick links to relevant pages such as attendance or the calendar.

### Super Admin

- **Admin Panel.** A seeded super admin account can switch into any club and use `/admin` to view, edit, and delete users and clubs.

### Manager

Managers run club operations from the web app.

- **Club & Account.** Register a new club via a guided flow (`/register`) with optional CSV bulk imports for roster, finances, and events. Manage personal profile, password, light/dark theme, and club branding (logo, jerseys, attendance alert threshold) from `/account`.
- **CSV imports.** Managers can choose Import from the create menu on Roster, Calendar, and Finance. The page previews and validates the CSV, then saves only after confirmation and refreshes the displayed data.
- **Duplicate roster imports.** If the name (ignoring case) and shirt number both match an existing player, the import asks before updating. Yes updates the supplied fields on the existing player and creates new rows in the same import. No returns to the preview without saving anything. Blank fields leave existing values unchanged.
- **Roster.** Maintain the club player list with positions, shirt numbers, contact details, match stats, status (active, injured, or on leave), and recent attendance history, with sorting, filtering, and search.
- **Player Information View.** Inspect a player's full profile (`/roster/[playerId]`), including attendance rate, goalkeeper save percentage, and private manager/player comments and performance goals, as well as account linking and edit/delete actions.
- **Calendar.** Schedule training, matches, friendlies, and leisure events, record match opponents and scores (automatically deriving win, loss, or draw outcomes), and view attached matchday lineups.
- **Lineup.** Build up to 11-player matchday squads on an interactive soccer pitch (`/lineup`) with position limits, draggable placement, club jersey styling, PNG export, and saving directly to upcoming matches or friendlies.
- **Attendance.** Track and update player attendance per event (`unanswered`, `present`, `absent`, `maybe`, `late`) to calculate club and player attendance rates.
- **Dashboard.** View a club-wide summary covering finances (balance, income/expense cards, monthly balance chart, recent transactions), fixtures and results (next match, latest result, yearly W/D/L chart), and player highlights, plus publish club announcements.
- **Finance.** Record and manage income and expense transactions with balance summaries, a 12-month income vs. expense chart, sorting, filtering, and search.
- **Inventory.** Track club equipment and kits (`/inventory`) by category and quantity with sorting, filtering, search, and create/edit/delete actions.

### Player

Players use the Expo mobile app or the web app.

- **Dashboard.** View upcoming fixtures with RSVP actions (locked close to kickoff) and matchday lineups, recent match results, and personal club data (attendance rate, goals, assists, save percentage, and performance goals).
- **Update Status.** Submit injury reports (affected area, expected return date, remarks) or leave requests (date range), which automatically notify managers.
- **Calendar.** Browse club events by month and day and view saved lineups for matches and friendlies.
- **Responsive Experience.** Adapts across desktop and mobile screens with a collapsible navigation drawer, bottom sheets, and layout-matched loading skeletons.

## Repository

npm workspaces. Shared request shapes live in `packages/shared`.

| Path | Role |
| --- | --- |
| `apps/api` | NestJS (`@nestjs/platform-express`) API, Prisma, PostgreSQL |
| `apps/web` | Next.js app for managers and players. Interface icons come from lucide-react. |
| `apps/mobile` | Expo app for players |
| `packages/shared` | Zod schemas, labels, and date helpers |

The backend in `apps/api/src` is organized into modular NestJS feature modules (`auth`, `me`, `clubs`, `players`, `events`, `transactions`, `inventory`, `admin`) with a global `PrismaModule`, shared `ZodValidationPipe` reusing `@myclub/shared` schemas, HMAC/RBAC guards (`AuthGuard`, `ClubMemberGuard`, `ClubManagerGuard`, `AdminGuard`), a shared multipart image upload helper, and a global `ApiExceptionFilter` preserving the `{ error: string }` response format.

| Script | What it does |
| --- | --- |
| `npm run dev:api` | API on http://localhost:4000 |
| `npm run dev:web` | Web app on http://localhost:3000 |
| `npm run dev:mobile` | Expo dev server |
| `npm run db:migrate` | Apply Prisma migrations |
| `npm test -w @myclub/api` | Run NestJS API unit and integration tests |
| `npm test -w @myclub/shared` | Run shared schema and domain helper tests |
| `npm run typecheck` | Typecheck shared, API, web, and mobile |

## Requirements

- Node.js 20 or newer
- PostgreSQL, with a database named `myclub`

## Setup

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
npm install
npm run db:migrate
```

`apps/api/.env` needs `DATABASE_URL` and `JWT_SECRET`. The example uses a local role named `myclub` with password `myclub_local`:

```bash
psql -d postgres -c "CREATE ROLE myclub LOGIN PASSWORD 'myclub_local'"
psql -d postgres -c "CREATE DATABASE myclub OWNER myclub"
```

Postgres.app blocks passwordless connections from Node. For that app, password auth for the `myclub` role has to come before the local trust rules in `pg_hba.conf`, then reload Postgres.

`apps/web/.env.local` sets `NEXT_PUBLIC_API_URL` (default `http://localhost:4000`) and `NEXT_PUBLIC_SITE_URL`.

Set `apps/api/.env` from `apps/api/.env.example`. For local dev, `SEED_ADMIN=true` creates `admin@myclub.app` / `admin123` on API start. Set `SEED_ADMIN=false` before production-shaped runs.

## AWS-ready configuration (Lean pilot)

Target layout: **Amplify** (`apps/web`), **ECS Fargate + ALB + ECR** (`apps/api`), **RDS PostgreSQL** — see `docs/myclub-lean-pilot-ecs-fargate.drawio`.

| Where | Variables |
| --- | --- |
| **ECS task** (from Secrets Manager + plain env) | `DATABASE_URL`, `JWT_SECRET`, `NODE_ENV=production`, `PORT=4000`, `CORS_ORIGINS=https://app.<domain>`, `SEED_ADMIN=false` |
| **Amplify build env** | `NEXT_PUBLIC_API_URL=https://api.<domain>`, `NEXT_PUBLIC_SITE_URL=https://app.<domain>` |
| **EAS** (`apps/mobile/eas.json`) | `EXPO_PUBLIC_API_URL=https://api.<domain>` per profile |
| **GitHub Actions** | OIDC to AWS (deploy workflow); repo CI runs typecheck, tests, API `docker build` |

The API **fails fast** when `NODE_ENV=production` if `JWT_SECRET`, `DATABASE_URL`, or `CORS_ORIGINS` are missing or weak. CORS no longer uses `*` in production. Admin seeding on boot is disabled unless `SEED_ADMIN=true`; use `npm run seed:admin -w @myclub/api` for a one-off bootstrap.

### Container image (API)

```bash
docker build -f apps/api/Dockerfile -t myclub-api .
docker run --rm -p 4000:4000 \
  -e NODE_ENV=production \
  -e DATABASE_URL=postgresql://... \
  -e JWT_SECRET="$(openssl rand -base64 32)" \
  -e CORS_ORIGINS=http://localhost:3000 \
  -e SEED_ADMIN=false \
  myclub-api
curl -f http://localhost:4000/health
```

Push tags to ECR after the AWS setup ticket provisions a repository. Prisma migrations run in CI/CD (ECS RunTask), not on container start.

### Implemented for deployment tickets

- **`apps/api/src/config.ts`** — Resolves `CORS_ORIGINS`, validates production secrets, and gates `SEED_ADMIN`.
- **`apps/api/Dockerfile`** — Multi-stage workspace image; listens on port 4000; non-root user.
- **`.github/workflows/ci.yml`** — `npm ci`, typecheck, shared/API tests, Docker build verify.
- **`.github/workflows/deploy-beta.yml`** — Beta deploy: migrate (ECS RunTask) → ECR push + ECS rollout → optional Amplify release.

### Deploy (beta)

1. Provision AWS (see Notion **Setup AWS related services settings**): ECR, ECS cluster/service, migrate-capable task definition (same image/secrets as API), RDS, Amplify, OIDC IAM role `GitHubActionsMyClubDeploy`.
2. In GitHub → **Settings → Environments → `beta`**, set variables (no `JWT_SECRET` / `DATABASE_URL` in GitHub):

| Variable | Purpose |
| --- | --- |
| `AWS_REGION` | e.g. `ap-southeast-1` |
| `AWS_DEPLOY_ROLE_ARN` | OIDC role ARN for Actions |
| `ECR_REPOSITORY` | ECR repo name (not full URI) |
| `ECS_CLUSTER` | ECS cluster name |
| `ECS_SERVICE` | API Fargate service name |
| `ECS_API_CONTAINER_NAME` | Container name in task def (e.g. `api`) |
| `ECS_MIGRATE_TASK_DEFINITION` | Task def family:revision for migrate RunTask |
| `ECS_MIGRATE_SUBNETS` | Comma-separated subnet IDs (no spaces) |
| `ECS_MIGRATE_SECURITY_GROUPS` | Comma-separated SG IDs for migrate task |
| `ECS_MIGRATE_CONTAINER_NAME` | Optional; default `api` |
| `ECS_MIGRATE_ASSIGN_PUBLIC_IP` | Optional; `ENABLED` or `DISABLED` (Lean pilot often `ENABLED` without NAT) |
| `API_HEALTH_URL` | Optional; `https://api.<domain>/health` smoke after deploy |
| `AMPLIFY_APP_ID` | Optional; trigger `start-job` RELEASE when not using git auto-build |
| `AMPLIFY_BRANCH` | Optional; default `main` |

3. **Actions → Deploy beta → Run workflow** (manual). Order: **migrate → API → web**. Failed migrate blocks API deploy.
4. **Rollback:** ECS → service → update to previous task definition revision; Amplify → redeploy prior build. Re-run workflow with `skip_migrate=true` only for image-only rollbacks.

IAM for the deploy role: ECR push, `ecs:RunTask` / `DescribeTasks` (migrate), `ecs:UpdateService` / `RegisterTaskDefinition` (API), `iam:PassRole` for task roles, optional `amplify:StartJob`.

## Run

Use three terminals:

```bash
npm run dev:api
npm run dev:web
npm run dev:mobile
```

- API: http://localhost:4000 (`GET /health` returns `{ "ok": true }`)
- Web: http://localhost:3000
- Mobile: Expo. Press `w` for a browser preview, or open the project in Expo Go.

On a phone, the API is not `localhost`. Set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` to this computer’s LAN address, for example `http://192.168.1.20:4000`. The Android emulator uses `http://10.0.2.2:4000` when that variable is unset.
