# MyClub

MyClub is a club management assistant for amateur teams. One product serves many clubs. A manager runs the club in the browser: roster, calendar, attendance, match results, and finances. A player replies to training and matches on the phone, and can do the same in the browser. Every club row is stored with a `clubId`. Attendance, wins and losses, and the balance are calculated from those tables.

## Features

One login can belong to more than one club. The same person can manage one club and play for another. A club switcher appears when an account has more than one membership. A super admin always sees every club in that menu. Interface icons come from lucide-react. Dashboard uses a gauge, Roster a file with a user, Lineup a rectangle and circle, Inventory a package, and the Account Personal section a user icon. Show lineup uses that same rectangle-and-circle icon. On a narrow screen, New Announcement uses a megaphone and New Equipment uses a package. Other icons use the closest Lucide match, such as a bell, calendar, or trash can.

- **Notification centre.** A bell button at the top right of every manager and player page, left of the page's own action button if it has one. Every toast shown while signed in is saved (`POST /me/notifications`). Opening the bell clears the toasts on screen, swaps the icon to a filled bell, and lists the current club's toasts from the past 3 days (`GET /me/notifications`) with a spinner while loading. A "You replied …" toast opens the My Attendance tab of the player dashboard. Signing in does not show a welcome toast. When the club has an upcoming event, sign-in shows an "Incoming Event" toast: "Incoming [event name] on [event date & time]." A player who has not replied also sees "Please reply your availability". That toast, and the Maybe reminder, opens the calendar on that event's day (`?date=YYYY-MM-DD`). Other toasts are clickable but stay put.

### Super Admin

The API seeds one administrator: name Administrator, email `admin@myclub.app`, password `admin123`, club Administrator. The sidebar shows that role as Super Admin. Signing in opens the Administrator club, and the club menu lists every club so the same manager pages (roster, matches, lineup, finance) open for whichever club is selected. Admin Panel sits between Account and Sign Out and is shown only for this user. `/admin` has User and Club tabs. Both tables sort by club name, show the first 10 rows, and load the next 10 when that list is scrolled. Created dates and last login use `YYYY-MM-DD HH:mm AM/PM`. Each row’s actions menu edits the record in a form or deletes it after confirmation, in the same way as a finance transaction. The seeded administrator account and its club cannot be deleted, and an administrator cannot delete their own login.

### Manager

Managers use the web app.

- **Club.** Create a club from `/register`. The steps are Personal (name, email, password), Club (name, description, goals, logo, and jersey images), then Confirm and Complete. On the Club step, three optional checkboxes accept a roster CSV, a financial table CSV, and an event schedule CSV. Each checked box requires a `.csv` file and shows its full file name. Only the checked imports add a preview step (Roster, Finance, or Events) between Club and Confirm. Each preview is a read-only table of the matching columns; a row that fails validation blocks Next until a corrected file is uploaded. Confirm lists each uploaded file name. Create club is the only action that writes the rows, through one `POST /clubs/:clubId/import` after the club exists. A roster file can include goals, assists, yellow cards, red cards, played minutes, and saves as well as name, position, shirt number, contact, and status. Imported players, transactions, and events then show on Roster, Finance, Matches, and the calendar. A breadcrumb at the top of the registration surface lists the active steps. Steps already completed can be opened again; steps not reached yet stay disabled. Creating the club replaces the Create club button with a spinner and “Creating your club…”. The last step links to that club’s dashboard. Afterwards, edit the club from Account at `/account`. A ghost button in the account navigation shows the signed-in person’s photo or initials, name, and role. The page centers the signed-in person’s photo (or initials) and name, then groups the rest in an accordion inside a centered rounded surface at 80% of the page width. Personal saves the name and a telephone contact, and holds the light/dark switch. Password checks the current password against the account and requires the new password and confirmation to match. Club keeps the name, description, goals, logo, and jersey images (`POST /clubs/:clubId/jerseys`); the logo and jersey uploads share one row, and an attendance alert warns a player on their next sign-in when their attendance is under the saved percentage. Data previews a roster, matches, or finance CSV and imports it only after Confirm; the success toast opens Roster, Matches, or Finance. Account sits with Sign Out in the account navigation and uses the same button style as the other navigation links.
- **Roster.** Add players with position, shirt number, a telephone contact, goals, assists, yellow/red cards, played minutes, saves (for goalkeepers), comments, performance goals, and status (active, injured, or on leave). An injured player picks an expected return date from a date picker. A player on leave picks the leave range from a date range field. The roster table displays name, position, shirt number, status, and the last five past attendance marks (a success “S” chip for present or late, a danger “A” chip otherwise). Clicking a column header sorts by that attribute; the default order is shirt number, then name. A Filter button at the upper left opens a form for name, position, shirt number, and status. A search field at the upper right finds players by name. Each player's name links to their full information view.
- **Player information view.** View a player's full profile and stats on `/roster/[playerId]`, including calculated attendance rate (Yes/Maybe replies over total events), goalkeeper save percentage (`saves / (saves + match goals conceded)`), and a **Player Comment** card displaying the player's comments and performance goals side by side. Comments and performance goals are visible only to the player themselves, their club's managers, and super admins across all clubs. The expected return date, or the leave from and leave until dates, is the last row and only appears for that status. A tertiary “Back to Roster” button with a left arrow returns to `/roster`, and an actions menu can edit, delete, or link/create a login.
- **Calendar.** Schedule training, matches, friendlies, and leisure events with a name, place, start time, and notes. Record an opponent and a score for matches. The result (win, loss, or draw) is written from the score. The score and the result use the dashboard past-results colors: green for a win, red for a loss, and the default text color for a draw. The calendar displays the current month only with the "Next Activity" button centered below it, and the selected date and event details section sits beside the right of the calendar on the same row. Creating an event picks the date from a date picker and the time from a time field. Editing an event uses that same time field, and editing a match also shows Our score and Their score fields (disabled until the match date has arrived). Matches and friendlies with an attached lineup show a “Show lineup” icon button next to Edit that opens the saved pitch lineup in a modal.
- **Lineup.** Manager-only squad lineup builder at `/lineup`. Select up to 11 players from a virtualized club player list to place them on the soccer pitch by position: Goalkeeper at the lower middle (max 1), Defenders at the lower quarter (max 5), Midfielders across the middle (max 5), and Forwards at the upper quarter (max 3), spaced evenly from left to right. Exceeding the 11-player cap or a position limit highlights the list and shows an inline error message. Players on the pitch can be dragged within the pitch bounds, styled with any uploaded club jersey, cleared in one click, downloaded directly as a PNG image, or saved as a matchday lineup on an incoming match or friendly (`PUT /clubs/:clubId/events/:eventId/lineup`).
- **Attendance.** Each active or injured player gets a row for every event. A manager can mark a player unanswered, present, absent, maybe, or late. Late counts as attended in the recent rate. A Maybe that is still open after the event starts counts as absent.
- **Dashboard.** The heading greets the manager by local time, for example “Good morning, Alex”. Instead of tabs, the page is organized into three sections: Finance (account balance, income, and expense cards formatted with a dollar sign such as $1,000, a monthly bar chart where each month carries the previous balance and adds that month's income minus expense, using `monthlyBalances`, and a table of the five most recent transactions ordered by date descending using `recentTransactions`, with each column sortable), Fixtures & Results (`下一場賽事` showing date, time, and opponent name, the most recent past match result with green/default/red score coloring, and a Year Results doughnut chart of current-year wins, draws, and losses), and Players (a total player count chip next to the heading, top scorer, top assist, injury updates, and a full players table that sorts by a clicked column, shirt number first). New Announcement posts a title and message to the club. The manager sees “Announcement created successfully” straight away. Every other member sees the announcement as a toast the next time they sign in, and opening the notification centre moves that toast into the list.
- **Finance.** Record income and expenses. Three summary cards display Account balance, Income, and Expense. Below them, the Income and Expense Overview card displays the past 12 months' net balance (using `last12MonthsIncomeExpense`) and a Chart.js double bar chart of monthly income (green) and expense (red) with top-right legends. Negative balances on the Account balance and Past 12 months balance are bracketed in parentheses via `formatUsdAccounting` (e.g. `($250)`). Creating or editing a transaction picks the date from the same date picker as an event. The amount on the transaction form is a currency number field. The transaction table sorts by a clicked column, newest date first until then. A Filter button at the upper left filters by date range, item, type, a minimum amount in steps of 10, and notes. A search field at the upper right finds a transaction by its item.
- **Inventory.** Track club equipment and kits on `/inventory` with a table displaying Item, Type (`Ball`, `Jersey`, `Training`, `Photography`, `Medical`), Quantity, Notes, and an Actions menu to edit or delete items. Clicking a column header sorts by that attribute; until then the table keeps its loaded order. A Filter button at the upper left filters by name, type, a minimum quantity, and notes. A search field at the upper right finds an item by name. Create equipment from the upper-right New Equipment button using a modal form.

### Player

Players use the Expo app or the same flows in the browser.

- **Dashboard.** The heading greets the player by local time, for example “Good evening, Sam”. Instead of tabs, the page is organized into two sections: Fixtures (incoming match and friendly cards showing centered title, Match/Friendly chip, venue, team vs opponent with date and time in the middle, upper-right RSVP button locked within 12 hours of start via `isWithinHoursOfStart`, and bottom-right lineup button; training/leisure events keep the standard card format; a 30%-width transparent Past Results card on the right lists the last 5 match results colored by outcome) and My Club Data (side-by-side Attendance card colored red when below the club attendance requirement, Performance card with goals, assists, and goalkeeper save percentage split by vertical `Separator`s, and a Goals card below them showing the player's own performance goals from `GET /clubs/:clubId/me/summary`). A Maybe reply shows a reminder to confirm the day before the event.
- **Update Status.** A kebab button at the bottom right of every player page. Injury Update sets the roster status to injured, with the injured area, expected return date, and optional remarks. Request on Leave sets the status to on leave for the chosen date range. The manager sees each report as a toast the next time they sign in.
- **Calendar.** Browse the club’s events by day on a single-month calendar with "Next Activity" centered below it and the date and event details beside it, and open the saved pitch lineup modal from the “Show lineup” button on any match or friendly that has a lineup attached.
- **Loading Skeletons.** Pages and data tables (`PageSkeletons.tsx`) render HeroUI Single Shimmer `Skeleton` placeholders shaped to match each page's layout (shell, tables, calendar, cards, charts, and lists) while loading.
- **Responsive layout.** At 768px and below, the sidebar becomes a top bar: the club logo stays on the left, and an outline menu button on the right opens a right-side drawer. Feature links sit at the top of the drawer and account links at the bottom. The dashboard greeting moves to the top of that drawer in body type. Notification opens a blurred sheet that rests at 25% of the screen, snaps to 50%, and fades to full screen past 75%. Modals stay the size of their forms and keep the page from scrolling. Create actions sit at the lower right as secondary icon buttons with tooltips. Table filters are icon-only, beside a search field that is 30% of the screen width, and page sections stretch to the full screen width.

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

## First club

Open the web app and create a club. You are the manager. On the roster, add players and create a login for each one. That login is what the player uses on the phone. Leave the password blank to link an email that already has an account, including someone who manages a different club.

## Coming soon

These tables exist in the database. This version has no screens for them.

- **Photos.** A photo belongs to a club, and optionally to one event.
- **Match documents.** A file a manager would give a referee, attached to a match.
- **Tactics board.** A named board stored per club.
- **Coach role.** The membership column can hold `coach` later. This version assigns manager, player, and the seeded super admin.
