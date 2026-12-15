# MyClub

MyClub is a multi-tenant club management platform for amateur sports teams. Its goal is to centralize day-to-day team operations in one place—helping managers coordinate rosters, schedules, lineups, attendance, finances, and equipment from the browser, while enabling players to RSVP, track fixtures, and view their personal stats on mobile or web.

## Features

One account can belong to multiple clubs with different roles (such as managing one club and playing for another), with a club switcher to move between memberships.

- **Landing page.** Visitors sign in or create a club from the home page. An active session stays on that page, and Sign in / Create your club become a single Manage Your Club action that opens the club home.

- **Notification centre.** Collects club announcements, in-app alerts, and upcoming event or RSVP reminders from the past 3 days, with quick links to relevant pages such as attendance or the calendar.

### Super Admin

- **Admin Panel.** A seeded super admin account can switch into any club and use `/admin` to view, edit, and delete users and clubs.

### Manager

Managers run club operations from the web app or the Expo mobile app.

- **Club & Account.** Register a new club via a guided flow (`/register`) with optional CSV bulk imports for roster, finances, and events; the create-club surface and form fields stay full width on narrow viewports, intro copy no longer leaves a large gap above the form, and CSV import controls clip inside the surface instead of widening it. Manage personal profile, password, light/dark theme, and club branding (logo, jerseys, attendance alert threshold) from `/account`.
- **CSV imports.** Managers can choose Import from the create menu on Roster, Calendar, and Finance. The page previews and validates the CSV, then saves only after confirmation and refreshes the displayed data.
- **Duplicate roster imports.** If the name (ignoring case) and shirt number both match an existing player, the import asks before updating. Yes updates the supplied fields on the existing player and creates new rows in the same import. No returns to the preview without saving anything. Blank fields leave existing values unchanged.
- **Roster.** Maintain the club player list with positions, shirt numbers, contact details, match stats, status (active, injured, or on leave), and recent attendance history, with sorting, filtering, and search. On-leave status appears only during the scheduled leave period; outside that window the roster shows the player’s prior status (including injured when an expected return date is still after leave ends).
- **Player Information View.** Inspect a player's full profile (`/roster/[playerId]`), including attendance rate, goalkeeper save percentage, and private manager/player comments and performance goals, as well as account linking and edit/delete actions.
- **Calendar.** Schedule training, matches, friendlies, and leisure events, record match opponents and scores (automatically deriving win, loss, or draw outcomes), and view attached matchday lineups.
- **Lineup.** Build up to 11-player matchday squads on an interactive soccer pitch (`/lineup`) with position limits, draggable placement, club jersey styling, PNG export, and saving directly to upcoming matches or friendlies.
- **Attendance.** Track and update player attendance per event (`unanswered`, `present`, `absent`, `maybe`, `late`) to calculate club and player attendance rates.
- **Dashboard.** View a club-wide summary covering finances (balance, income/expense cards, monthly balance chart, recent transactions), fixtures and results (next match, latest result, yearly W/D/L pie chart), and player highlights, plus publish club announcements. The Yearly Result card draws a Recharts pie with Wins, Draws, and Losses legends. Hovering a slice shows how many win, draw, or loss games that slice represents. Finance charts also use Recharts (SVG).
- **Finance.** Record and manage income and expense transactions with balance summaries, a 12-month income vs. expense Recharts bar chart, sorting, filtering, and search.
- **Inventory.** Track club equipment and kits (`/inventory`) by category and quantity with sorting, filtering, search, and create/edit/delete actions.

### Player

Players use the Expo mobile app or the web app.

- **Dashboard.** View upcoming fixtures with RSVP actions (locked close to kickoff) and matchday lineups, recent match results, and personal club data (attendance rate, goals, assists, save percentage, and performance goals).
- **Update Status.** Submit injury reports (affected area, expected return date, remarks) or leave requests (date range), which automatically notify managers.
- **Calendar.** Browse club events by month and day and view saved lineups for matches and friendlies.
- **Responsive Experience.** At ≤768px, a ghost menu button and greeting sit in the top bar with notifications on the opposite end; the bar stays transparent at the top of the page and eases to a white background with a bottom shadow while scrolling. The drawer shows the club logo, account card, and full-width nav links. Page content uses 16px side padding, create actions use green primary buttons (desktop too), and creation modals stay centered.

### Expo Mobile App (`apps/mobile`)

Full feature parity with the web application in an Expo Go-compatible React Native app powered by React Navigation:

- **Role-Based Navigation & Club Switcher.** Automatically switches between Player tabs (Play, Calendar, Attendance, More) and Manager/Super Admin tabs (Dashboard, Roster, Calendar, Lineup, More), with header club switcher and Notification Centre badge/modal.
- **Auth, Onboarding & Settings.** Includes Sign In, multi-step Register & Create Club wizard (with optional logo, jerseys, and CSV imports), Account Settings (profile, avatar upload, password change, persisted light/dark theme), Club Settings (branding, jerseys, attendance alert threshold), and Privacy Policy.
- **Player Features.** Upcoming fixtures with 12-hour kickoff RSVP lock (`present`/`maybe`/`absent`), matchday lineup preview, recent results, personal stats & goals, injury/leave status reporting, calendar, and attendance history.
- **Manager & Super Admin Features.** Manager dashboard (finance cards, monthly SVG balance chart, W/D/L doughnut chart, announcements), Roster & Player Detail (stats, comments/goals, account linking, CSV import with duplicate confirmation), Calendar & Matches (event CRUD, score recording, CSV import), Attendance Matrix, interactive SVG Lineup Builder (drag-and-drop + tap-to-place + PNG export; a touch on the pitch blocks screen scrolling and only a drag that starts on a player moves that player; Reset / Export / Save show icon + label), Finance (12-month SVG chart, CRUD, CSV import), Inventory CRUD, and Super Admin User/Club management.
- **HeroUI Native.** Shared mobile controls in `src/ui.tsx` render [HeroUI Native](https://heroui.com/docs/native/getting-started/quick-start) components (buttons, cards, chips, text fields, search, tabs, alerts, avatars, dialogs, skeletons, and spinners) through Uniwind. Buttons that include an icon are icon-only, matching the web app’s compact layout, and keep the label as the accessibility name. A long press on an icon button shows that name, the same role as the web tooltip. Primary icon actions use the same green as web create actions. Dialogs are centered with 16px padding, the same treatment as the web app at a narrow width. The bottom tab bar is unchanged. `global.css` aligns HeroUI’s accent, success, warning, and danger colors with the web palette, and the in-app light/dark toggle drives Uniwind.
- **Phone-sized HeroUI Table, Calendar, and fields.** `src/heroui-adapt.tsx` supplies the web components that HeroUI Native does not include. Tables scroll sideways on a narrow screen and keep 12px uppercase headers and 15px cells. The calendar is Sunday-first, stacks to the full phone width (capped at 420px), and marks event days. Date and date-range fields open that calendar in a centered dialog. Number fields use minus, a numeric input, and plus. Roster, finance, inventory, admin, dashboard transactions, and CSV preview use the table. Calendar screens use the month calendar. Dates, ranges, scores, shirt numbers, stats, quantities, and the attendance threshold use the matching fields.

## Repository

npm workspaces. Shared request shapes live in `packages/shared`.

| Path | Role |
| --- | --- |
| `apps/api` | NestJS (`@nestjs/platform-express`) API, Prisma, PostgreSQL |
| `apps/web` | Next.js app for managers and players. Interface icons come from lucide-react. |
| `apps/mobile` | Expo Go-compatible mobile app (React Navigation, HeroUI Native + Uniwind, light/dark theme, SVG charts, lineup pitch, CSV imports, image uploads) |
| `packages/shared` | Zod schemas, labels, date helpers, and `effectivePlayerStatus` for date-based on-leave display |

The backend in `apps/api/src` is organized into modular NestJS feature modules (`auth`, `me`, `clubs`, `players`, `events`, `transactions`, `inventory`, `admin`) with a global `PrismaModule`, shared `ZodValidationPipe` reusing `@myclub/shared` schemas, HMAC/RBAC guards (`AuthGuard`, `ClubMemberGuard`, `ClubManagerGuard`, `AdminGuard`), a shared multipart image upload helper, and a global `ApiExceptionFilter` preserving the `{ error: string }` response format.

| Script | What it does |
| --- | --- |
| `npm run dev:api` | API on http://localhost:4000 |
| `npm run dev:web` | Web app on http://localhost:3000 |
| `npm run dev:mobile` | Expo dev server |
| `npm run db:migrate` | Apply Prisma migrations |
| `npm test -w @myclub/api` | Run NestJS API unit and integration tests |
| `npm test -w @myclub/shared` | Run shared schema and domain helper tests |
| `npm test -w @myclub/mobile` | Run Expo mobile unit and screen tests (`jest-expo` + RNTL) |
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

On a **physical device**, `localhost` in the app means the phone — not your Mac. In development the mobile client automatically uses the same LAN host as Expo Metro (`Constants.expoConfig.hostUri`) with API port `4000`, even if `EXPO_PUBLIC_API_URL` is `http://localhost:4000`. Keep the phone and computer on the same Wi‑Fi, run `npm run dev:api` (the API listens on `0.0.0.0:4000`), and restart Expo after changing `.env`. Override manually with `EXPO_PUBLIC_API_URL=http://192.168.x.x:4000` when needed. The Android emulator uses `http://10.0.2.2:4000` when auto-detection does not apply.

**CORS (Expo web only):** Browser previews (`w` in Expo) call the API from `http://localhost:8081`. Native Expo Go does not use CORS. In development the API automatically allows localhost web and Expo origins even when `CORS_ORIGINS` only lists `http://localhost:3000`; restart `npm run dev:api` after changing env. Production must list every real app origin explicitly.
