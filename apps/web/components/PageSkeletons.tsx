"use client";

import { Skeleton } from "@heroui/react";

export function ShellSkeleton() {
  return (
    <div className="shell" aria-busy="true" data-testid="shell-skeleton">
      <aside className="sidebar skeleton--shimmer skeleton-group">
        <div className="brand">
          <Skeleton animationType="none" className="skeleton-avatar" />
        </div>
        <nav className="nav" aria-label="Loading navigation">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} animationType="none" className="skeleton-nav-item" />
          ))}
        </nav>
        <div className="spacer" />
        <nav className="nav" aria-label="Loading account">
          <Skeleton animationType="none" className="skeleton-nav-item" />
          <Skeleton animationType="none" className="skeleton-nav-item" />
        </nav>
      </aside>
      <main className="main skeleton--shimmer skeleton-group" data-testid="page-skeleton">
        <div className="skeleton-spread">
          <Skeleton animationType="none" className="skeleton-heading" />
          <Skeleton animationType="none" className="skeleton-button" />
        </div>
        <div className="dash-grid">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="skeleton-stack-sm">
              <Skeleton animationType="none" className="skeleton-line skeleton-line-short" />
              <Skeleton animationType="none" className="skeleton-figure" />
            </div>
          ))}
        </div>
        <div className="skeleton-stack">
          <Skeleton animationType="none" className="skeleton-subheading" />
          <Skeleton animationType="none" className="skeleton-line" />
          <Skeleton animationType="none" className="skeleton-line skeleton-line-mid" />
          <Skeleton animationType="none" className="skeleton-line skeleton-line-short" />
        </div>
      </main>
    </div>
  );
}

export function TableSkeleton({
  columns = 5,
  rows = 6,
  label = "Loading table",
}: {
  columns?: number;
  rows?: number;
  label?: string;
}) {
  const gridStyle = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };
  return (
    <div
      aria-busy="true"
      aria-label={label}
      className="skeleton--shimmer skeleton-group skeleton-table-grid"
      data-testid="table-skeleton"
    >
      <div className="skeleton-table-row" style={gridStyle}>
        {Array.from({ length: columns }).map((_, col) => (
          <Skeleton key={col} animationType="none" className="skeleton-table-header" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, row) => (
        <div key={row} className="skeleton-table-row" style={gridStyle}>
          {Array.from({ length: columns }).map((_, col) => (
            <Skeleton key={col} animationType="none" className="skeleton-table-cell" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CalendarSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading calendar"
      className="calendar-layout skeleton--shimmer skeleton-group"
      data-testid="calendar-skeleton"
    >
      <div className="calendar-column">
        <div className="skeleton-calendar-panel">
          <div className="skeleton-spread">
            <Skeleton animationType="none" className="skeleton-subheading" />
            <div className="skeleton-row">
              <Skeleton animationType="none" className="skeleton-chip" />
            </div>
          </div>
          <div className="skeleton-calendar-grid">
            {Array.from({ length: 35 }).map((_, index) => (
              <Skeleton key={index} animationType="none" className="skeleton-calendar-day" />
            ))}
          </div>
        </div>
        <div className="calendar-actions">
          <Skeleton animationType="none" className="skeleton-button" />
        </div>
      </div>
      <section className="stack calendar-details">
        <Skeleton animationType="none" className="skeleton-subheading" />
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index} className="skeleton-event-card">
            <div className="skeleton-spread">
              <div className="skeleton-stack-sm" style={{ flex: 1 }}>
                <Skeleton animationType="none" className="skeleton-subheading" />
                <Skeleton animationType="none" className="skeleton-line skeleton-line-short" />
              </div>
              <Skeleton animationType="none" className="skeleton-chip" />
            </div>
            <Skeleton animationType="none" className="skeleton-line skeleton-line-mid" />
          </div>
        ))}
      </section>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading dashboard"
      className="dash skeleton--shimmer skeleton-group"
      data-testid="dashboard-skeleton"
    >
      <div className="dash-section">
        <Skeleton animationType="none" className="skeleton-subheading" />
        <div className="dash-grid">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="skeleton-stack-sm">
              <Skeleton animationType="none" className="skeleton-line skeleton-line-short" />
              <Skeleton animationType="none" className="skeleton-figure" />
            </div>
          ))}
        </div>
        <div className="dash-finance-split">
          <div className="skeleton-stack">
            <Skeleton animationType="none" className="skeleton-subheading" />
            <Skeleton animationType="none" className="skeleton-chart" />
          </div>
          <div className="skeleton-stack">
            <Skeleton animationType="none" className="skeleton-subheading" />
            <div className="skeleton-table-grid">
              {Array.from({ length: 5 }).map((_, row) => (
                <div
                  key={row}
                  className="skeleton-table-row"
                  style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}
                >
                  {Array.from({ length: 4 }).map((_, col) => (
                    <Skeleton key={col} animationType="none" className="skeleton-table-cell" />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="dash-section">
        <Skeleton animationType="none" className="skeleton-subheading" />
        <div className="dash-grid">
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="skeleton-stack-sm">
              <Skeleton animationType="none" className="skeleton-line skeleton-line-short" />
              <Skeleton animationType="none" className="skeleton-line skeleton-line-mid" />
              <Skeleton animationType="none" className="skeleton-line skeleton-line-short" />
            </div>
          ))}
          <div className="skeleton-stack-sm">
            <Skeleton animationType="none" className="skeleton-line skeleton-line-short" />
            <Skeleton animationType="none" className="skeleton-doughnut" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function FinanceOverviewSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading finance summary"
      className="stack skeleton--shimmer skeleton-group"
      data-testid="finance-overview-skeleton"
    >
      <div className="dash-grid">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="skeleton-stack-sm">
            <Skeleton animationType="none" className="skeleton-line skeleton-line-short" />
            <Skeleton animationType="none" className="skeleton-figure" />
          </div>
        ))}
      </div>
      <div className="skeleton-stack">
        <div className="skeleton-spread">
          <Skeleton animationType="none" className="skeleton-subheading" />
          <Skeleton animationType="none" className="skeleton-chip" />
        </div>
        <Skeleton animationType="none" className="skeleton-figure" />
        <Skeleton animationType="none" className="skeleton-chart" />
      </div>
    </div>
  );
}

export function PlayerDetailSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading player"
      className="skeleton--shimmer skeleton-group skeleton-stack"
      data-testid="player-detail-skeleton"
    >
      <div className="skeleton-stack-sm">
        <div className="skeleton-row">
          <Skeleton animationType="none" className="skeleton-heading" />
          <Skeleton animationType="none" className="skeleton-chip" />
        </div>
        <Skeleton animationType="none" className="skeleton-line skeleton-line-short" />
      </div>
      <div className="player-info-grid">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="skeleton-stack-sm">
            <Skeleton animationType="none" className="skeleton-line skeleton-line-short" />
            <Skeleton animationType="none" className="skeleton-line skeleton-line-mid" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ListBoxSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading list"
      className="skeleton--shimmer skeleton-group skeleton-listbox"
      data-testid="listbox-skeleton"
    >
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} animationType="none" className="skeleton-listbox-item" />
      ))}
    </div>
  );
}

export function PlayerFixturesSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading fixtures"
      className="event-list skeleton--shimmer skeleton-group"
      data-testid="player-fixtures-skeleton"
    >
      {Array.from({ length: 2 }).map((_, index) => (
        <div key={index} className="skeleton-event-card">
          <div className="skeleton-spread">
            <Skeleton animationType="none" className="skeleton-subheading" />
            <Skeleton animationType="none" className="skeleton-chip" />
          </div>
          <Skeleton animationType="none" className="skeleton-line skeleton-line-mid" />
          <Skeleton animationType="none" className="skeleton-line skeleton-line-short" />
        </div>
      ))}
    </div>
  );
}

export function PlayerPastResultsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading past results"
      className="play-past-list skeleton--shimmer skeleton-group"
      data-testid="player-past-results-skeleton"
    >
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="skeleton-spread">
          <div className="skeleton-stack-sm" style={{ flex: 1 }}>
            <Skeleton animationType="none" className="skeleton-line skeleton-line-mid" />
            <Skeleton animationType="none" className="skeleton-line skeleton-line-short" />
          </div>
          <Skeleton animationType="none" className="skeleton-chip" />
        </div>
      ))}
    </div>
  );
}

export function PlayerDataSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading club data"
      className="play-data-grid skeleton--shimmer skeleton-group"
      data-testid="player-data-skeleton"
    >
      {Array.from({ length: 2 }).map((_, index) => (
        <div key={index} className="skeleton-stack-sm">
          <Skeleton animationType="none" className="skeleton-line skeleton-line-short" />
          <Skeleton animationType="none" className="skeleton-figure" />
        </div>
      ))}
    </div>
  );
}

export function MatchesSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading matches"
      className="stack skeleton--shimmer skeleton-group"
      data-testid="matches-skeleton"
    >
      {Array.from({ length: 2 }).map((_, index) => (
        <div key={index} className="skeleton-stack">
          <div className="skeleton-spread">
            <Skeleton animationType="none" className="skeleton-subheading" />
            <Skeleton animationType="none" className="skeleton-chip" />
          </div>
          <div className="form-grid">
            <Skeleton animationType="none" className="skeleton-input" />
            <Skeleton animationType="none" className="skeleton-input" />
          </div>
          <Skeleton animationType="none" className="skeleton-button" />
        </div>
      ))}
    </div>
  );
}

export function AttendanceSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading attendance"
      className="stack skeleton--shimmer skeleton-group"
      data-testid="attendance-skeleton"
    >
      <Skeleton animationType="none" className="skeleton-input" />
      <TableSkeleton columns={4} rows={5} label="Loading attendance rows" />
    </div>
  );
}
