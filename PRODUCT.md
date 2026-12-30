# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

Managers and players are equal primary users of one amateur club.

A manager runs the club in the browser or in the Expo app: roster, calendar, attendance, match results, lineup, finances, inventory, club stats, announcements, and club settings.

A player replies to training and matches on the phone or in the browser, sees fixtures, their attendance and performance, and can report an injury or a leave.

One login can belong to more than one club. The same person can manage one club and play for another. A club switcher appears when an account has more than one membership.

Super admin is an operator role, not a primary user. One seeded administrator can open every club and manage users and clubs. That account and its club cannot be deleted, and an administrator cannot delete their own login.

## Product Purpose

MyClub is a club management assistant for amateur teams. One product serves many clubs. It keeps players, fixtures, attendance, results, equipment, and money in one place. Managers and players can do their club work from the browser or the phone.

## Positioning

One login covers every club a person belongs to. The same person can manage one club and play for another. Attendance, wins and losses, and the balance are calculated from that club’s own records.

## Operating Context

Managers and players both use the Next.js web app and the Expo app. The design language adapts between those two clients.

A person creates a club from the browser or the Expo app, then adds players and a login for each one. Leaving the password blank links an email that already has an account. Optional CSV imports can bring in a roster, a financial table, and an event schedule before the club is created. Managers can also import roster, finance, event, and inventory files from the create menus on those pages.

The club week is training, matches, friendlies, and leisure events, with a place, a start time, and notes. A match records an opponent and a score. The result is written from the score. A friendly can name an opponent and does not carry a score. A manager can attach a pitch lineup to an incoming match or friendly. Players reply to each event. A manager can also mark attendance.

Announcements and other signed-in toasts collect in a notification centre for the current club, covering the past 3 days. An upcoming event is announced at sign-in. When a club has an attendance alert on, a player whose attendance is below that percentage is warned at sign-in.

Amounts are shown in US dollars.

## Capabilities and Constraints

Every club row is stored with a `clubId`. Attendance rate, the win/loss/draw record, and the balance are derived from those tables.

This version assigns manager, player, and the seeded super admin. The membership column can hold `coach` later. This version does not assign it.

Roster status is active, injured, or on leave. An injured player has an expected return date. A player on leave has a leave range. On-leave status shows only during that range; outside it the roster shows the player’s prior status. Shirt numbers are unique in a club. A roster CSV matches an existing player by shirt number and asks before updating that player.

Attendance marks are unanswered, present, absent, maybe, or late. A player’s attendance rate counts present and maybe replies over every club event. Late is a manager mark. A Maybe that is still open after the event starts counts as absent in history. On the player dashboard, a reply to a match or friendly locks within 12 hours of start. On the Expo upcoming list, a reply locks within 12 hours of any event start.

Event types are training, match, friendly, and leisure. Inventory types are Ball, Jersey, Training, Photography, and Medical.

The lineup builder is manager-only: up to 11 players on a pitch, with position caps, a jersey from the club’s uploads, a PNG download, and a saved lineup on a match or friendly.

A manager can keep comments and performance goals on a player. A goalkeeper’s save percentage is shown from saves and goals conceded. Club stats cover this year’s matches played, win ratio, goals scored and conceded, and top scorers and assists.

Club settings cover logo, jerseys, description, goals, and an optional attendance-alert percentage. Account settings cover profile, avatar, password, and light or dark appearance.

Photos, match documents, and a tactics board have database tables and no screens. They stay out of the product until those screens exist.

A public price is not listed. Pricing stays unpublished until one is set.

The product requires Node.js 20 or newer and PostgreSQL. The web app, the Expo app, and the API are separate workspaces in one repository. Shared request shapes live in `packages/shared`.

## Brand Commitments

The product name is MyClub. The published tagline is “Players. Fixtures. Financials. All in One Place.” The site title is “MyClub | Club Management Assistant.”

## Evidence on Hand

The web app, the Expo app, the API, and README.md are the product record. The landing page states that a visitor can create a club, add a roster with logins, schedule training and matches, collect player replies from mobile or the browser, and that results and the balance calculate from the club record. A signed-in visitor sees Manage Your Club.

There are no testimonials, case studies, press mentions, or a public price. Future work must not fabricate them.

## Product Principles

- Managers and players are equal audiences. A club task that involves both stays usable for both.
- Role is per club. One person can manage one club and play for another, and the club switcher is how they move between those memberships.
- Attendance, results, and the balance stay calculated from the club’s records.
- This version’s surfaces are the ones that exist today. Coach, photos, match documents, and the tactics board wait until they have screens.
- Published claims stay limited to the product and the landing page.
