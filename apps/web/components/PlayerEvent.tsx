"use client";

import { ShowLineupButton } from "@/components/LineupPreviewModal";
import {
  eventHasStarted,
  eventSummary,
  eventTypeLabel,
  formatEventCardDate,
  formatLongDate,
  isWithinHoursOfStart,
  scoreResultClass,
  type ClubEvent,
} from "@myclub/shared";
import { Button, Card, Chip, Dropdown, Label } from "@heroui/react";

export const playerReplies = [
  { id: "unanswered", label: "RSVP" },
  { id: "present", label: "Yes" },
  { id: "maybe", label: "Maybe" },
  { id: "absent", label: "No" },
] as const;

export type PlayerReply = Exclude<(typeof playerReplies)[number]["id"], "unanswered">;

export function playerReplyLabel(status: string) {
  return playerReplies.find((reply) => reply.id === status)?.label ?? null;
}

export function PlayerEvent({
  event,
  clubName = "Our Team",
  pending,
  showLineup = false,
  lockWithin12Hours = false,
  onReply,
}: {
  event: ClubEvent;
  clubName?: string;
  pending: boolean;
  showLineup?: boolean;
  lockWithin12Hours?: boolean;
  onReply: (status: PlayerReply) => void;
}) {
  const status = event.myAttendance?.status ?? "unanswered";
  const unanswered = status === "unanswered";
  const pendingReply = unanswered && !eventHasStarted(event.date, event.startTime);
  const selected = playerReplyLabel(status) ?? "RSVP";
  const isMatchOrFriendly = event.type === "match" || event.type === "friendly";
  const lockedByTime = lockWithin12Hours && isMatchOrFriendly && isWithinHoursOfStart(event.date, event.startTime, 12);

  const rsvpDropdown = (
    <Dropdown>
      <Button aria-label={selected} variant="secondary" isDisabled={pending || lockedByTime}>
        {pending ? "Saving…" : selected}
      </Button>
      <Dropdown.Popover>
        <Dropdown.Menu
          aria-label="Reply"
          selectedKeys={new Set([unanswered ? "unanswered" : status])}
          selectionMode="single"
          onSelectionChange={(keys) => {
            if (keys === "all") return;
            const next = [...keys][0];
            if (next === "present" || next === "maybe" || next === "absent") onReply(next);
          }}
        >
          {playerReplies.map((reply) => (
            <Dropdown.Item key={reply.id} id={reply.id} textValue={reply.label}>
              <Dropdown.ItemIndicator />
              <Label>{reply.label}</Label>
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );

  if (isMatchOrFriendly && lockWithin12Hours) {
    return <MatchCard event={event} clubName={clubName} rsvp={rsvpDropdown} showLineup={showLineup} />;
  }

  return (
    <Card className="event-card">
      <Card.Header>
        <div className="event-card-title">
          <Card.Title>{event.name || formatEventCardDate(event.date)}</Card.Title>
          <Card.Description>
            {event.startTime}
            {event.location ? ` · ${event.location}` : ""}
          </Card.Description>
        </div>
        <Chip className={eventChipClass(event.type)} color={eventChipColor(event.type)} size="sm" variant="soft">
          {eventTypeLabel(event.type)}
        </Chip>
      </Card.Header>
      <Card.Content>
        {event.opponent ? <p>{eventSummary(event)}</p> : null}
        {event.notes ? <p>{event.notes}</p> : null}
        {event.result ? (
          <p>
            <span className={scoreResultClass(event.result)}>
              {event.scoreFor}–{event.scoreAgainst}
            </span>
          </p>
        ) : null}
        <div className="event-card-row">
          <div className="row">
            {unanswered && !pendingReply ? <span>Absent</span> : null}
            {rsvpDropdown}
          </div>
          {showLineup ? <ShowLineupButton event={event} /> : null}
        </div>
      </Card.Content>
    </Card>
  );
}

export function MatchCard({
  event,
  clubName,
  rsvp,
  showLineup = false,
}: {
  event: ClubEvent;
  clubName: string;
  rsvp?: React.ReactNode;
  showLineup?: boolean;
}) {
  return (
    <Card className="event-card">
      <Card.Header>
        <div className="play-match-top">
          <div className="play-match-head">
            <div className="play-match-title-row">
              <Card.Title>
                <strong>{event.name || formatEventCardDate(event.date)}</strong>
              </Card.Title>
              <Chip className={eventChipClass(event.type)} color={eventChipColor(event.type)} size="sm" variant="soft">
                {eventTypeLabel(event.type)}
              </Chip>
            </div>
            {event.location ? <Card.Description>{event.location}</Card.Description> : null}
          </div>
          {rsvp ? <div className="play-match-rsvp">{rsvp}</div> : null}
        </div>
      </Card.Header>
      <Card.Content>
        <div className="play-match-versus">
          <span className="play-match-team">{clubName}</span>
          <div className="play-match-when">
            <span className="muted">{formatLongDate(event.date)}</span>
            <span className="play-match-time">{event.startTime}</span>
          </div>
          <span className="play-match-team">{event.opponent || "Opponent"}</span>
        </div>
        {event.notes ? <p className="muted">{event.notes}</p> : null}
        {showLineup ? (
          <div className="play-match-footer">
            <ShowLineupButton event={event} />
          </div>
        ) : null}
      </Card.Content>
    </Card>
  );
}

function eventChipColor(type: string) {
  switch (type) {
    case "match":
      return "accent" as const;
    case "friendly":
      return "success" as const;
    case "training":
      return "warning" as const;
    default:
      return "default" as const;
  }
}

function eventChipClass(type: string) {
  return type === "leisure" ? "chip-leisure" : undefined;
}
