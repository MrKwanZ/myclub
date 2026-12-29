"use client";

import { NotificationCentre } from "@/components/NotificationCentre";
import { DashboardSkeleton } from "@/components/PageSkeletons";
import { YearResultsPieChart } from "@/components/charts/BarCharts";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { managesClub, type ClubStats } from "@myclub/shared";
import { Card } from "@heroui/react";
import { useEffect, useState } from "react";

export default function StatsPage() {
  const session = useSession();
  const [data, setData] = useState<ClubStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session.status !== "in" || !session.token || !session.clubId || !managesClub(session.role)) return;
    const token = session.token;
    const clubId = session.clubId;
    let cancelled = false;
    api
      .stats(token, clubId)
      .then((stats) => {
        if (!cancelled) setData(stats);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load stats.");
      });
    return () => {
      cancelled = true;
    };
  }, [session.status, session.token, session.clubId, session.role]);

  return (
    <div className="dash">
      <div className="page-heading">
        <div className="page-title">
          <h1 className="dash-greeting">Club Stats</h1>
        </div>
        <div className="page-actions">
          <NotificationCentre />
        </div>
      </div>
      {error ? <p className="banner">{error}</p> : null}

      {data === null && !error ? (
        <DashboardSkeleton />
      ) : data ? (
        <>
          <section className="dash-section" aria-labelledby="stats-club-heading">
            <h2 id="stats-club-heading">Club Performance</h2>
            <div className="stats-metrics">
              <MetricCard title="Matches played" value={String(data.matchesPlayed)} />
              <MetricCard title="Win Ratio" value={`${data.winRatio}%`} />
              <MetricCard title="Goals Scored" value={String(data.goalsScored)} />
              <MetricCard title="Goals Conceded" value={String(data.goalsConceded)} />
            </div>
            <Card className="stats-chart-card">
              <Card.Header>
                <Card.Title>Match results in {data.period}</Card.Title>
              </Card.Header>
              <Card.Content>
                {data.matchesPlayed === 0 ? (
                  <p className="muted">No finished matches yet.</p>
                ) : (
                  <YearResultsPieChart wins={data.wins} draws={data.draws} losses={data.losses} />
                )}
              </Card.Content>
            </Card>
          </section>

          <section className="dash-section" aria-labelledby="stats-players-heading">
            <h2 id="stats-players-heading">Players Performance</h2>
            <div className="stats-players">
              <RankCard title="Top scorer" empty="No goals recorded yet." rows={data.topScorers} unit="goals" />
              <RankCard title="Top assists" empty="No assists recorded yet." rows={data.topAssists} unit="assists" />
              <MetricCard
                title="Average scoring ratio"
                value={String(data.averageScoringRatio)}
              />
              <MetricCard
                title="Average conceded ratio"
                value={String(data.averageConcededRatio)}
              />
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

function MetricCard({ title, value }: { title: string; value: string }) {
  return (
    <Card>
      <Card.Header>
        <Card.Title>{title}</Card.Title>
      </Card.Header>
      <Card.Content>
        <p className="dash-figure">{value}</p>
      </Card.Content>
    </Card>
  );
}

function RankCard({
  title,
  empty,
  rows,
  unit,
}: {
  title: string;
  empty: string;
  rows: { id: string; name: string; total: number }[];
  unit: string;
}) {
  return (
    <Card>
      <Card.Header>
        <Card.Title>{title}</Card.Title>
      </Card.Header>
      <Card.Content>
        {rows.length === 0 ? (
          <p className="muted">{empty}</p>
        ) : (
          <ol className="dash-list">
            {rows.map((row) => (
              <li key={row.id}>
                <strong>{row.name}</strong>
                <span className="muted">
                  {row.total} {unit}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Card.Content>
    </Card>
  );
}
