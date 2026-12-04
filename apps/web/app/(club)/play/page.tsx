"use client";

import { NotificationCentre } from "@/components/NotificationCentre";
import {
  PlayerDataSkeleton,
  PlayerFixturesSkeleton,
  PlayerPastResultsSkeleton,
} from "@/components/PageSkeletons";
import { PlayerEvent, playerReplyLabel, type PlayerReply } from "@/components/PlayerEvent";
import { api } from "@/lib/api";
import { notifyDanger, notifyMaybeReminder, notifyReplied } from "@/lib/notify";
import { useSession } from "@/lib/session";
import {
  addDays,
  dashboardGreeting,
  localISODate,
  scoreResultClass,
  type ClubEvent,
  type PlayerSummary,
} from "@myclub/shared";
import { Card, Separator } from "@heroui/react";
import { Suspense, useEffect, useRef, useState } from "react";

export default function PlayerDashboardPage() {
  return (
    <Suspense fallback={<PlayerFixturesSkeleton />}>
      <PlayerDashboard />
    </Suspense>
  );
}

function PlayerDashboard() {
  const session = useSession();
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [matches, setMatches] = useState<ClubEvent[]>([]);
  const [summary, setSummary] = useState<PlayerSummary | null>(null);
  const [playerLinked, setPlayerLinked] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const reminded = useRef(new Set<string>());

  const clubName =
    session.user?.memberships.find((membership) => membership.clubId === session.clubId)?.club.name ??
    "Our Team";

  useEffect(() => {
    if (session.status !== "in" || !session.token || !session.clubId || session.role !== "player") return;
    const token = session.token;
    const clubId = session.clubId;
    let cancelled = false;
    Promise.all([
      api.events(token, clubId, { upcoming: "1" }),
      api.events(token, clubId, { finished: "1" }),
      api.mySummary(token, clubId),
    ])
      .then(([upcoming, finished, nextSummary]) => {
        if (cancelled) return;
        setEvents(upcoming.events);
        setPlayerLinked(upcoming.playerLinked !== false);
        setMatches(finished.events);
        setSummary(nextSummary);
        setLoaded(true);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoaded(true);
          setError(err instanceof Error ? err.message : "Could not load the dashboard.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [session.status, session.token, session.clubId, session.role]);

  useEffect(() => {
    if (!loaded || !playerLinked) return;
    const tomorrow = addDays(localISODate(), 1);
    for (const event of events) {
      if (event.date !== tomorrow || event.myAttendance?.status !== "maybe") continue;
      if (reminded.current.has(event.id)) continue;
      reminded.current.add(event.id);
      notifyMaybeReminder(event);
    }
  }, [loaded, playerLinked, events]);

  async function reply(eventId: string, status: PlayerReply) {
    if (!session.token || !session.clubId) return;
    setPendingId(eventId);
    setError(null);
    try {
      const result = await api.setAttendance(session.token, session.clubId, eventId, { status });
      const mark = { status: result.attendance.status, recordedBy: result.attendance.recordedBy };
      setEvents((current) =>
        current.map((event) => (event.id === eventId ? { ...event, myAttendance: mark } : event)),
      );
      const label = playerReplyLabel(status);
      if (label === "Yes" || label === "Maybe" || label === "No") notifyReplied(label);
      if (status === "maybe") {
        notifyMaybeReminder(events.find((item) => item.id === eventId));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save your reply.";
      setError(message);
      notifyDanger(message);
    } finally {
      setPendingId(null);
    }
  }

  const recentMatches = matches.slice(0, 5);
  const belowAttendanceRequirement =
    summary != null &&
    summary.totalEvents > 0 &&
    summary.attendanceAlertPercent != null &&
    summary.attendanceRate < summary.attendanceAlertPercent;

  return (
    <div className="dash">
      <div className="page-heading">
        <div className="page-title">
          <h1 className="dash-greeting">{dashboardGreeting(session.user?.name ?? "")}</h1>
        </div>
        <NotificationCentre />
      </div>
      {error ? <p className="banner">{error}</p> : null}

      <section className="dash-section" aria-labelledby="play-fixtures-heading">
        <h2 id="play-fixtures-heading">Fixtures</h2>
        <div className="play-fixtures-split">
          <div className="event-list">
            {!loaded ? <PlayerFixturesSkeleton /> : null}
            {loaded && playerLinked && events.length === 0 ? (
              <p className="muted">Nothing scheduled.</p>
            ) : null}
            {playerLinked
              ? events.map((event) => (
                  <PlayerEvent
                    key={event.id}
                    event={event}
                    clubName={clubName}
                    pending={pendingId === event.id}
                    showLineup
                    lockWithin12Hours
                    onReply={(status) => reply(event.id, status)}
                  />
                ))
              : null}
          </div>

          <Card className="play-past-card" variant="transparent">
            <Card.Header>
              <Card.Title>Past Results</Card.Title>
            </Card.Header>
            <Card.Content>
              {!loaded ? <PlayerPastResultsSkeleton /> : null}
              {loaded && recentMatches.length === 0 ? (
                <p className="muted">No results yet.</p>
              ) : null}
              <ul className="play-past-list">
                {recentMatches.map((event) => (
                  <li key={event.id} className="play-past-item">
                    <div className="play-past-meta">
                      <strong>{event.opponent || event.name || "Match"}</strong>
                      <span className="muted">
                        {event.date}
                        {event.location ? ` · ${event.location}` : ""}
                      </span>
                    </div>
                    <span className={scoreResultClass(event.result)}>
                      {event.scoreFor}–{event.scoreAgainst}
                    </span>
                  </li>
                ))}
              </ul>
            </Card.Content>
          </Card>
        </div>
      </section>

      <section className="dash-section" id="my-club-data" aria-labelledby="play-data-heading">
        <h2 id="play-data-heading">My Club Data</h2>
        {!loaded ? (
          <PlayerDataSkeleton />
        ) : (
        <div className="play-data-grid">
          <Card>
            <Card.Header>
              <Card.Title>Attendance</Card.Title>
            </Card.Header>
            <Card.Content>
              <p
                className={`dash-figure${belowAttendanceRequirement ? " score-loss" : ""}`}
                data-testid="player-attendance-rate"
              >
                {summary ? `${summary.attendanceRate}%` : "–"}
              </p>
            </Card.Content>
          </Card>

          <Card>
            <Card.Header>
              <Card.Title>Performance</Card.Title>
            </Card.Header>
            <Card.Content>
              <div className="play-perf-row">
                <div className="play-perf-stat" data-testid="player-goals">
                  <span className="muted">Goals</span>
                  <strong className="dash-figure">{summary ? summary.goals : "–"}</strong>
                </div>
                <Separator orientation="vertical" />
                <div className="play-perf-stat" data-testid="player-assists">
                  <span className="muted">Assists</span>
                  <strong className="dash-figure">{summary ? summary.assists : "–"}</strong>
                </div>
                {summary?.isGoalkeeper ? (
                  <>
                    <Separator orientation="vertical" />
                    <div className="play-perf-stat" data-testid="player-save-percentage">
                      <span className="muted">Save %</span>
                      <strong className="dash-figure">{summary.savePercentage}%</strong>
                    </div>
                  </>
                ) : null}
              </div>
            </Card.Content>
          </Card>

          <Card className="wide" data-testid="player-performance-goals">
            <Card.Header>
              <Card.Title>Performance Goals</Card.Title>
            </Card.Header>
            <Card.Content>
              <p className="player-comment-text">{summary?.performanceGoals || "–"}</p>
            </Card.Content>
          </Card>
        </div>
        )}
      </section>
    </div>
  );
}
