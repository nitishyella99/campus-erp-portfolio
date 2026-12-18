"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { Grid } from "@/student/ui";
import type { CampusData } from "@/services/campus";

export function HostelDesk({
  hostel,
  records,
  inspect,
}: {
  hostel: NonNullable<CampusData["hostel"]>;
  records: CampusData["records"];
  inspect?: (id: string) => void;
}) {
  const { today, residents } = hostel;
  const [query, search] = useState(useSearchParams().get("resident") ?? "");
  const [status, filter] = useState("Residents");
  const [limit, show] = useState(25);
  const base = "/campus?area=Hostel";
  const rooms = records.filter((r) => r.kind === "room");
  const free = rooms.reduce((n, r) => n + (r.available ?? 0), 0);
  const away = residents.filter((r) => r.away.length);
  const groups: Record<string, typeof residents> = {
    Residents: residents,
    Present: residents.filter((r) => !r.away.length),
    "On leave": away,
    Overdue: away.filter((r) => r.away[0].end < today),
  };
  const matches = groups[status].filter((r) =>
    [r.name, r.id, r.room]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const pending = (kind: string) =>
    records.filter((r) => r.kind === kind && r.stage === "Pending").length;
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-xl font-semibold">Hostel students</h2>
        <div className="flex flex-wrap gap-2">
          <Link className="btn border" href={base + "&action=room"}>
            Add room
          </Link>
          {records.some((r) => r.kind === "room") && (
            <Link className="btn primary" href={base + "&action=assignRoom"}>
              Assign or change room
            </Link>
          )}
        </div>
      </div>
      <p className="tabular-nums">
        {rooms.length} rooms · {free} free beds · {residents.length} residents
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {Object.entries(groups).map(([label, group]) => (
          <button
            key={label}
            type="button"
            aria-pressed={status === label}
            className="text-left rounded-lg border px-4 py-3 hover:bg-sys-hover aria-pressed:bg-sys-active aria-pressed:text-sys-accent"
            onClick={() => {
              filter(label);
              show(25);
            }}
          >
            <span className="text-sm">{label}</span>
            <strong className="block text-2xl tabular-nums">
              {group.length}
            </strong>
          </button>
        ))}
      </div>
      <p className="text-xs text-sys-secondary">
        As of {today} · Estimated from approved outpasses. Leave starts on the
        departure date and ends when a return is recorded.
      </p>
      <div className="flex flex-wrap gap-2">
        {[
          ["outpass", "Outing requests"],
          ["accommodation", "Room requests"],
          ["hostelComplaint", "Complaints"],
        ].map(([kind, title]) => (
          <Link
            className="btn border text-sys-accent"
            key={kind}
            href={"/inbox?kind=" + kind}
          >
            {title} · {pending(kind)} pending
          </Link>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <input
          className="field flex-1"
          type="search"
          aria-label="Search hostel students"
          placeholder="Search name, student ID or room number"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            show(25);
          }}
        />
        <span className="text-sm text-sys-secondary" aria-live="polite">
          {Math.min(limit, matches.length)} of {matches.length}
        </span>
      </div>
      <Grid
        heads={[
          "Student",
          "Student ID",
          "Room",
          "Status",
          "Return due",
          ...(hostel.reviewFees ? ["Fee review"] : []),
          "Actions",
        ]}
        empty={
          !residents.length
            ? rooms.length
              ? "No rooms assigned this term. Choose Assign or change room to allocate a free bed."
              : "No rooms assigned this term. Add a room before assigning residents."
            : "No students match this view."
        }
        onInspect={inspect ? (i) => inspect(matches[i].allocation) : undefined}
        rows={matches.slice(0, limit).map((r) => [
          r.name,
          r.id,
          r.room,
          !r.away.length
            ? "Present"
            : r.away[0].end < today
              ? "On leave · overdue"
              : "On leave",
          r.away.map((a) => a.end).join(", ") || "—",
          ...(hostel.reviewFees
            ? [
                (() => {
                  const request = records.find(
                    (x) =>
                      x.kind === "hostelFeeCheck" &&
                      x.target === r.allocation &&
                      ["Pending", "Completed"].includes(x.stage),
                  );
                  return request ? (
                    <Link
                      key={request.id}
                      className="text-sys-accent"
                      href={"/inbox?id=" + request.id}
                    >
                      {request.stage}
                    </Link>
                  ) : (
                    <Link
                      key={r.id}
                      className="text-sys-accent"
                      href={
                        base + "&action=hostelFeeCheck&record=" + r.allocation
                      }
                    >
                      Request review
                    </Link>
                  );
                })(),
              ]
            : []),
          inspect ? (
            <div key={r.id} className="flex gap-3">
              {r.away.map((a) => (
                <button
                  className="text-sys-accent"
                  key={a.id}
                  onClick={() => inspect(a.id)}
                >
                  Record return
                </button>
              ))}
              <button
                className="text-sys-accent"
                onClick={() => inspect(r.allocation)}
              >
                Room details
              </button>
              <Link
                className="text-sys-accent"
                href={
                  base +
                  "&action=assignRoom&resident=" +
                  encodeURIComponent(r.id)
                }
              >
                Change room
              </Link>
            </div>
          ) : (
            <Link
              key={r.id}
              className="text-sys-accent"
              href={base + "&resident=" + encodeURIComponent(r.id)}
            >
              Manage
            </Link>
          ),
        ])}
      />
      {matches.length > limit && (
        <button className="btn border" onClick={() => show(limit + 25)}>
          Show more
        </button>
      )}
    </section>
  );
}
