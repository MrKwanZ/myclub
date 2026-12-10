# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

Managers and players are equal primary users of one amateur club.

A manager runs the club in the browser: roster, calendar, attendance, match results, lineup, finances, inventory, announcements, and club settings.

A player replies to training and matches on the phone or in the browser, sees fixtures, their attendance and performance, and can report an injury or a leave.

One login can belong to more than one club. The same person can manage one club and play for another. A club switcher appears when an account has more than one membership.

Super admin is an operator role, not a primary user. One seeded administrator can open every club and manage users and clubs. That account and its club cannot be deleted, and an administrator cannot delete their own login.

## Product Purpose

MyClub is a club management assistant for amateur teams. One product serves many clubs. It keeps players, fixtures, attendance, results, and money in one place, and lets a player answer from the phone or the browser.

## Positioning

One login covers every club a person belongs to. The same person can manage one club and play for another. Attendance, wins and losses, and the balance are calculated from that club’s own records.

## Operating Context

Managers use the Next.js web app. Players use the Expo app on the phone, or the same flows in the browser. The design language adapts between those two clients.

A person creates a club from the browser, then adds players and a login for each one. Leaving the password blank links an email that already has an account. Optional CSV imports can bring in a roster, a financial table, and an event schedule before the club is created. Managers can also import those files from the create menus on Roster, Finance, and Calendar.

The club week is training, matches, friendlies, and leisure events, with a place, a start time, and notes. Matches record an opponent and a score. The result is written from the score. A manager can attach a pitch lineup to an incoming match or friendly. Players reply to each event. A manager can also mark attendance.

Announcements and other signed-in toasts collect in a notification centre for the current club, covering the past 3 days. An upcoming event is announced at sign-in.

Amounts are shown in US dollars.

## Capabilities and Constraints

Every club row is stored with a `clubId`. Attendance rate, the win/loss/draw record, and the balance are derived from those tables.

This version assigns manager, player, and the seeded super admin. The membership column can hold `coach` later. This version does not assign it.

Roster status is active, injured, or on leave. An injured player has an expected return date. A player on leave has a leave range. Attendance marks are unanswered, present, absent, maybe, or late. Late counts as attended. A Maybe that is still open after the event starts counts as absent. A player reply locks within 12 hours of start.

Event types are training, match, friendly, and leisure. Inventory types are Ball, Jersey, Training, Photography, and Medical.

The lineup builder is manager-only: up to 11 players on a pitch, with position caps, a jersey from the club’s uploads, a PNG download, and a saved lineup on a match or friendly.

Photos, match documents, and a tactics board have database tables and no screens. They stay out of the product until those screens exist.

A public price is not listed. Pricing stays unpublished until one is set.

The product requires Node.js 20 or newer and PostgreSQL. The web app, the Expo app, and the API are separate workspaces in one repository. Shared request shapes live in `packages/shared`.

## Brand Commitments

The product name is MyClub. The published tagline is “Players. Fixtures. Financials. All in One Place.” The site title is “MyClub | Club Management Assistant.”

## Evidence on Hand

The web app, the Expo app, the API, and README.md are the product record. The landing page states who it is for, that players can use a phone, what managers run from the web, how player logins work, that one person can belong to more than one club, and that attendance and finances are calculated.

There are no testimonials, case studies, press mentions, or a public price. Future work must not fabricate them.

## Product Principles

- Managers and players are equal audiences. A club task that involves both stays usable for both.
- Role is per club. One person can manage one club and play for another, and the club switcher is how they move between those memberships.
- Attendance, results, and the balance stay calculated from the club’s records.
- This version’s surfaces are the ones that exist today. Coach, photos, match documents, and the tactics board wait until they have screens.
- Published claims stay limited to the product and the landing page.
