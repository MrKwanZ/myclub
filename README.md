# MyClub

MyClub is a multi-tenant club management platform for amateur sports teams. Its goal is to centralize day-to-day team operations in one place—helping managers coordinate rosters, schedules, lineups, attendance, finances, and equipment from the browser, while enabling players to RSVP, track fixtures, and view their personal stats on mobile or web.

## What’s implemented

- **Accounts and clubs.** Sign in, register, create a club, belong to more than one club, and switch active club from the header.
- **Manager operations (web and mobile).** Roster, events, match lineups, attendance, club finances, equipment inventory, announcements, and optional CSV imports when setting up or updating data.
- **Player experience (web and mobile).** Upcoming fixtures with RSVP, personal stats and goals, injury and leave reporting, event browsing, and attendance history from settings.
- **Notifications.** A shared notification centre on web and mobile collects recent club alerts and reminders, with shortcuts into attendance or the calendar when a message applies to an event.
- **Super admin.** A seeded admin can inspect and manage users and clubs across the product.
- **Shared backend and packaging.** One API and shared validation rules power the Next.js web app and the Expo mobile app; Docker images and GitHub Actions workflows support a lean AWS pilot deployment.

## Features

One account can belong to multiple clubs with different roles (such as managing one club and playing for another), with a club switcher to move between memberships.

- **Landing page.** Visitors sign in or create a club from the home page. An active session stays on that page, and Sign in / Create your club become a single Manage Your Club action that opens the club home.

- **Notification centre.** Collects club announcements, in-app alerts, and upcoming event or RSVP reminders from the past 3 days, with quick links to relevant pages such as attendance or the calendar.

### Super Admin

- **Admin Panel.** A seeded super admin account can switch into any club and use `/admin` to view, edit, and delete users and clubs.

### Manager

Managers run club operations from the web app or the Expo mobile app.

- **Club & Account.** Register a new club via a guided flow (`/register`) with optional CSV bulk imports for roster, finances, and events; the create-club surface and form fields stay full width on narrow viewports, intro copy no longer leaves a large gap above the form, and CSV import controls clip inside the surface instead of widening it. Manage personal profile, password, light/dark theme, and club branding (logo, jerseys, attendance alert threshold) from `/account`.
- **CSV imports.** Managers can choose Import from the create menu on Roster, Calendar, Finance, and Inventory. The page previews and validates the CSV, then saves only after confirmation and refreshes the displayed data.
- **Duplicate roster imports.** Shirt numbers are unique in a club. Confirming a roster CSV checks each shirt number before anything is saved. A number already on the roster asks whether to update that player, even when the name is different. Yes updates the supplied fields, including the name, on the newest player with that number, removes older players that reused it, and creates rows with new shirt numbers. No returns to the preview without saving. Blank fields leave existing values unchanged. Creating or editing a player with a shirt number that is already used is rejected.
- **Roster.** Maintain the club player list with positions, shirt numbers, contact details, match stats, status (active, injured, or on leave), and recent attendance history, with sorting, filtering, and search. The table shows ten players per page, with a record summary on the lower left and page controls on the lower right. On-leave status appears only during the scheduled leave period; outside that window the roster shows the player’s prior status (including injured when an expected return date is still after leave ends).
- **Player Information View.** Inspect a player's full profile (`/roster/[playerId]`), including attendance rate, goalkeeper save percentage, and private manager/player comments and performance goals, as well as account linking and edit/delete actions.
- **Calendar.** Schedule training, matches, friendlies, and leisure events, record match opponents and scores (automatically deriving win, loss, or draw outcomes), and view attached matchday lineups. A red ghost Delete button sits to the right of Edit on the event card and removes that event after confirmation.
- **Matches.** At `/matches`, review fixtures still waiting for a score and enter results for past scheduled matches; finished games move into history with win, draw, or loss styling.
- **Lineup.** Build up to 11-player matchday squads on an interactive soccer pitch (`/lineup`) with position limits, draggable placement, club jersey styling, PNG export, and saving directly to upcoming matches or friendlies. Saving a lineup or an image from an empty board is blocked and shows “Please add player to the lineup board”.
- **Attendance.** Track and update player attendance per event (`unanswered`, `present`, `absent`, `maybe`, `late`) to calculate club and player attendance rates.
- **Dashboard.** View a club-wide summary covering finances (balance, income/expense cards, a monthly balance line chart, and a recent 6-month income and expense double bar chart), fixtures and results in the same next-match and past-results layout as the player view, and player highlights, plus publish club announcements. The monthly balance chart includes every month through the current month. Past results show the opponent, date, and score, without the game place, and the score stays on one line. Finance charts use a grid, month-only labels, and legends under the charts. The player table loads the first 10 players, then the next 10 when the list is scrolled to the bottom.
- **Stats.** Review this year’s club results and player scoring from a Stats page under Inventory: matches played, win ratio, goals scored and conceded, a wins/draws/losses doughnut, top scorers and assists, and average scoring and conceded ratios.
- **Finance.** Record and manage income and expense transactions with balance summaries, a 12-month income vs. expense Recharts bar chart, sorting, filtering, and search. The table shows ten transactions per page, with a record summary on the lower left and page controls on the lower right.
- **Inventory.** Track club equipment and kits (`/inventory`) by category and quantity with sorting, filtering, search, and create/edit/delete actions. Managers can import equipment from a CSV using the same preview and confirm flow as the other club tables. On mobile, search sits above the table. Name, type, quantity, notes, and sort live in one sliders button. The table shows ten items per page, with a record summary on the lower left and page controls on the lower right.

### Player

Players use the Expo mobile app or the web app under `/play` (dashboard) and `/play/calendar` (navigation label **Matches**).

- **Dashboard.** View upcoming fixtures with RSVP actions (locked close to kickoff) and matchday lineups, recent match results, and personal club data (attendance rate, goals, assists, save percentage, and performance goals).
- **Update Status.** Submit injury reports (affected area, expected return date, remarks) or leave requests (date range and Reason of Leave), which automatically notify managers.
- **Calendar.** Browse club events by month and day. Opening the page again shows the current month. Match scores use green for a win, grey for a draw, and red for a loss, and the lineup button uses a rectangle-circle icon.
- **Responsive Experience.** At ≤768px, a ghost menu button and greeting sit in the top bar with notifications on the opposite end; the bar stays transparent at the top of the page and eases to a white background with a bottom shadow while scrolling. The drawer shows the club logo, account card, and full-width nav links. Page content uses 16px side padding, create actions use green primary buttons (desktop too), and creation modals stay centered.

### Expo Mobile App (`apps/mobile`)

Full feature parity with the web application in an Expo Go-compatible React Native app powered by React Navigation:

- **Role-Based Navigation.** The header places the club logo on the left, the club name in the center, and a bell icon on the right. The logo opens a HeroUI Native bottom sheet with the five newest match results as chips (green W, grey D, red L), plus the club description and goals. A settings icon at the upper left of that sheet opens Settings. The club name, with a chevron, opens a popover for switching clubs. The bell opens a **Notifications** bottom sheet for the past 3 days. Each row has a colored dot (green for success, orange for warning, red for danger, grey otherwise) and a timestamp; tapping a row opens the calendar (focused on the related date when available) or attendance when the alert is attendance-related. The header background is transparent. A plus button stays at the lower right on club pages and hides on Settings, Account, and the screens opened from them. Managers use it for a new announcement, player, event, transaction, equipment, or lineup. Players use it for an injury report or a leave request, and the leave form includes a Reason of Leave field. On that page the header reads Settings. On Account, Club, Appearance, and the other settings screens, the header reads that page name and a chevron-left returns to the previous screen. Player tabs are Dashboard (gauge) and Events (calendar). Manager tabs are Dashboard (gauge), Roster (file-user), Events (calendar), Finance (credit-card), and Inventory (package). Lineup opens from the floating add menu. Players open attendance history from Settings; managers open the attendance matrix from Settings.
- **Auth, Onboarding & Settings.** Sign in and club registration use the same pitch photo as the web app. Invalid fields show a field error. Registration follows the web steps, drops the upper-right Back link, and offers “Already belongs to a club? Sign in” under the form. Settings has four groups: You (Account, Club, Attendance alert), Personalization (Appearance), Stats (Matches, Attendance), and Account (Create Club). Clubs are switched from the header, not from Settings. Sign Out sits at the bottom. Attendance alert is its own page: the percentage field is hidden while the alert is off. Appearance switches light and dark mode. Account Settings still covers profile, avatar, and password. Club Settings covers branding, jerseys, and the same attendance alert. Finance and Inventory stay on the manager toolbar and are not repeated in Settings. Managers open Lineup from the floating add menu. Super Admin and Privacy Policy stay reachable from Settings.
- **Player Features.** The dashboard greeting no longer repeats the club name. Fixture and My Data tabs hold upcoming fixtures with 12-hour kickoff RSVP lock (`present`/`maybe`/`absent`), matchday lineup preview, recent results, and personal stats in rows. An attendance alert appears as a toast on the next login. Injury and leave reports open from the floating add button, events, and attendance history from Settings.
- **Manager & Super Admin Features.** Manager dashboard uses Finance, Fixtures, and Players tabs, one card per row. Finance shows balance, income, and expense, a monthly balance bar chart, and recent transactions with the amount only. The Finance screen stacks those same three cards, keeps the income-versus-expense bar chart, and lists transactions the same way. Search sits under the All, Income, and Expense tabs. A sliders icon at the end of the tabs opens date, item, type, amount, notes, and sort options, applied with Apply Filter. The list shows ten transactions per page, with a record summary and page controls under the table. Inventory keeps the heading as Inventory, with no item count. Search sits above the table. A sliders icon at the other end of the heading opens name, type, quantity, notes, and sort, applied with Apply Filter. The table shows ten items per page, with a record summary and page controls under the table. Fixtures shows the incoming event, the latest score colored green for a win, grey for a draw, and red for a loss, and a yearly wins/draws/losses doughnut with a legend. Players shows the roster table (player, position, number, status, attendance), top scorers, top assists, and injury updates with the affected area and expected return date. Roster keeps search on the page and puts name, position, shirt number, status, and sort inside a filter button to the left of Import. The table shows ten players per page, with a record summary and page controls under the table. Import opens the device file picker. The add-player form, opened from the floating add menu, starts empty, shows field errors for required fields, hides saves unless the player is a goalkeeper, and scrolls when the form is taller than the screen. Player detail colors attendance red when it is below an enabled attendance alert, shows the contact number beside the account email, and keeps edit and delete in a lower-right menu. CSV import matches an existing player by shirt number and asks before updating that player. Events has no page add button. The event form, opened from the floating add menu, starts empty, shows field errors for required fields, labels start time without HH:mm, and labels opponent without optional. Match scores are green for a win, grey for a draw, and red for a loss, with no result chip. The lineup button uses a rectangle-circle icon. Opening Events again shows the current month. A red ghost trash icon at the lower right of an event card removes that event after confirmation. Calendar still imports events from CSV, Attendance Matrix, interactive SVG Lineup Builder (drag-and-drop + tap-to-place; a touch on the pitch blocks screen scrolling and only a drag that starts on a player moves that player). A sliders button at the right of the heading opens a HeroUI Native bottom sheet for jersey and player selection, and Done returns to the board. The player list uses multiple selection with shirt number, name, and position, and its height follows the screen. A selected jersey replaces the default player circles. Save is one primary button whose menu opens above the button and lists As matchday lineup first and As image second, with each icon beside its label. Either save from an empty board shows “Please add player to the lineup board”. Reset asks for confirmation, then clears every player from the board and the player list. Leaving Lineup or saving a lineup restores the empty board, with no jersey or previous player selection, Finance (12-month SVG chart, CRUD, CSV import), Inventory CRUD, and Super Admin User/Club management.
- **HeroUI Native.** Shared mobile controls in `src/ui.tsx` render [HeroUI Native](https://heroui.com/docs/native/getting-started/quick-start) components (buttons, cards, chips, text fields, search, tabs, alerts, avatars, dialogs, skeletons, and spinners) through Uniwind. `BottomSheetPanel` presents HeroUI Native BottomSheet through TrueSheet for the club header and the lineup jersey and player picker: it shows a title, optional leading control, scrolling body, and sticky footer, and closes by drag, backdrop, or the close button. TrueSheet is native, so those sheets present in a development build after a rebuild. Expo Go has no TrueSheet binary; the same sheets stay on screen there as a bottom dialog instead of reporting the package as missing. Buttons that include an icon are icon-only, matching the web app’s compact layout, and keep the label as the accessibility name. A long press on an icon button shows that name, the same role as the web tooltip. Primary icon actions use the same green as web create actions. Dialogs are centered with 16px padding, the same treatment as the web app at a narrow width. The bottom tab bar uses the same bar styling. Players see Dashboard and Events. Managers see Dashboard, Roster, Events, Finance, and Inventory. `global.css` aligns HeroUI’s accent, success, warning, and danger colors with the web palette, and the in-app light/dark toggle drives Uniwind.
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
| `npm test -w @myclub/web` | Run web chart helper unit tests |
| `npm run test:e2e` | Run Playwright end-to-end tests for the web app |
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
