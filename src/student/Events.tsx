"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, ArrowUpRight } from "lucide-react";
import { useSubmission } from "@/components/shell/Operations";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import { useRecords, Heading, DetailLines, Pill } from "./ui";
const demoEvents = [
  [
    "18",
    "Campus research day",
    "Office of Research",
    "Event",
    "Auditorium · 10:00",
  ],
  [
    "19",
    "Design workshop",
    "Design collective",
    "Workshop",
    "Studio 2 · 14:00",
  ],
  [
    "21",
    "Robotics club",
    "Engineering society",
    "Club",
    "Robotics lab · 16:00",
  ],
  ["22", "Literary society", "Student affairs", "Club", "Library · 15:30"],
];
export function Events() {
  const { registrations, term, demo, events, termName, observedOn } = useRecords(),
    { send, owner, busy, error } = useSubmission();
  const [selection, open] = useState<number>();
  const calendar = demo
    ? demoEvents.map(([day, ...rest]) => [
        (term ? "2026-06-" : "2026-12-") + day,
        ...rest,
      ])
    : events;
  const status = (title: string) =>
    registrations.findLast((r) => r.title === title)?.status;
  function action(row: string[]) {
    const [, title, , category] = row;
    const state = status(title),
      registered = state === "Completed",
      waiting = state === "Pending";
    if (!demo && !waiting && !registered && category !== "Club" && row[0] < observedOn) return <Pill label="Closed" />;
    if (waiting)
      return (
        <Link
          className="btn border"
          href={"/inbox?q=" + encodeURIComponent(title)}
        >
          {category === "Club" ? "Membership requested" : "RSVP sent"}
        </Link>
      );
    return (
      <button
        className={
          "btn min-w-20 " +
          (registered || waiting ? "border text-sys-secondary" : "primary")
        }
        disabled={busy || registered || waiting}
        onClick={() =>
          void send({
            kind: category === "Club" ? "join" : "register",
            target: owner,
            value: title,
          })
        }
      >
        {registered && <Check size={14} />}
        {registered ? "Registered" : category === "Club" ? "Join club" : "RSVP"}
      </button>
    );
  }
  const selected = selection === undefined ? undefined : calendar[selection];
  return (
    <section className="p-4 md:p-6">
      <Heading title="Events & clubs">
        <span className="text-xs text-sys-muted">{termName}</span>
      </Heading>
      <div className="mt-5">
        {!calendar.length && (
          <p role="status">No events or clubs published this term.</p>
        )}
        {calendar.map((row, i) => {
          const [day, title, organizer, category] = row;
          return (
            <div
              className="event-row flex gap-3 items-center h-[52px]"
              key={title}
            >
              <button
                data-row={title}
                className="justify-start text-left h-full gap-4 min-w-0 flex-1"
                onClick={() => open(i)}
              >
                <span className="grid text-center w-10 shrink-0 bg-sys-surface rounded-md leading-tight p-1">
                  <span className="uppercase text-[10px] text-sys-secondary">
                    {new Date(day).toLocaleString("en-GB", {
                      month: "short",
                      timeZone: "UTC",
                    })}
                  </span>
                  <strong className="text-sm">{day.slice(-2)}</strong>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{title}</span>
                  <span className="block truncate text-xs text-sys-secondary">
                    {organizer}
                  </span>
                </span>
                <span className="max-sm:hidden">
                  <Pill
                    label={category}
                    tone={
                      category === "Event"
                        ? "positive"
                        : category === "Workshop"
                          ? "warning"
                          : "neutral"
                    }
                  />
                </span>
              </button>
              {action(row)}
            </div>
          );
        })}
      </div>
      {error && <p role="alert">{error}</p>}
      {selected && (
        <InspectorDrawer title={selected[1]} close={() => open(undefined)}>
          <DetailLines
            items={[
              ["Date", selected[0]],
              ["Organizer", selected[2]],
              ["Category", selected[3]],
              ["Location", selected[4]],
              ["Confirmation", status(selected[1]) ?? "Not registered"],
            ]}
          />
          {action(selected)}
          {error && <p role="alert">{error}</p>}
          <Link className="btn ml-2" href="/engagement?tab=work">
            View activity <ArrowUpRight size={14} />
          </Link>
        </InspectorDrawer>
      )}
    </section>
  );
}
