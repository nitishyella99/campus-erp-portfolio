import { useState } from "react";
import {
  CalendarPlus,
  MessageSquarePlus,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Inbox,
} from "lucide-react";
import type { CampusData } from "@/services/campus";
import { StatePill } from "@/components/core/StatePill";

import Link from "next/link";
import { dayKey, shortDay } from "@/student/data";
import { day, weekStart, minutes } from "@/student/calendar";
import { courseColor } from "./TeachingTables";
import s from "./TeachingTables.module.css";
type Period = { date: string; time: string; course: string };
const dateOf = (time: number) => new Date(time).toISOString().slice(0, 10);
export function AffectedClasses({ sessions }: { sessions: Period[] }) {
  if (!sessions.length) return null;
  return (
    <div className={s.wrap}>
      <table className={s.table} aria-label="Affected classes">
        <thead>
          <tr>
            <th>Date</th>
            <th>Time</th>
            <th>Course</th>
          </tr>
        </thead>
        <tbody>
          {sessions.map(({ date, time, course }) => {
            const [start, end] = time.split(" – ");
            const batch = course.split(" · ").at(-1)!;
            return (
              <tr key={date + time + course}>
                <td>{shortDay(date)}</td>
                <td>
                  {start}
                  <span className={s.sub}>{end}</span>
                </td>
                <th scope="row">
                  <span
                    className={"block " + s.course}
                    style={courseColor(batch)}
                  >
                    {course}
                  </span>
                </th>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
type RequestRow = CampusData["records"][number];
type Form = CampusData["forms"][number];

function duration(n: number) {
  return (
    [n >= 60 ? Math.floor(n / 60) + "h" : "", n % 60 ? (n % 60) + "m" : ""]
      .filter(Boolean)
      .join(" ") || "0m"
  );
}
function teachingTime(sessions: Period[]) {
  return sessions.reduce((n, x) => {
    const [start, end] = x.time.split(" – ");
    return n + (end ? minutes(end) - minutes(start) : 0);
  }, 0);
}

export function TeachingLoad({
  person,
  term,
  rows,
  forms,
  start,
  inspect,
  manage,
}: {
  person: CampusData["faculty"][number];
  term: { id: string; name: string; startsOn: string; endsOn: string };
  rows: RequestRow[];
  forms: Form[];
  start: (form: Form) => void;
  inspect: (row: RequestRow) => void;
  manage?: () => void;
}) {
  const current = weekStart(dayKey(person.observedOn));
  const [first, move] = useState(current);
  const begin = dayKey(term.startsOn),
    end = dayKey(term.endsOn);
  const from = dateOf(Math.max(first, begin)),
    to = dateOf(Math.min(first + 6 * day, end));
  const sessions = person.sessions.filter(
    (x) => x.date >= from && x.date <= to,
  );
  const courses = person.courses.map((course) => {
    const entries = sessions.filter((s) => s.course === course);
    return {
      course,
      batch: course.split(" · ").at(-1)!,
      entries,
      total: teachingTime(entries),
    };
  });
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = dateOf(first + i * day);
    const classes = sessions.filter((x) => x.date === date);
    return { date, classes, total: teachingTime(classes) };
  });
  const largest = Math.max(1, ...week.map((w) => w.total));
  const pending = rows.filter((r) => r.stage === "Pending").length;
  const leave = rows.filter((r) => r.kind === "staffLeave");
  const approved = leave.filter((r) => r.stage === "Completed");
  const days = approved.reduce(
    (n, r) => n + 1 + (dayKey(r.values.end) - dayKey(r.values.start)) / day,
    0,
  );
  const apply = forms.find((f) => f.kind === "staffLeave");
  const support = forms.find((f) => f.kind === "staffSupport");
  return (
    <div className="faculty max-w-6xl mx-auto p-4 sm:p-6 space-y-6 tabular-nums">
      <header className="flex flex-wrap gap-3 items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Leave &amp; Workload
          </h2>
          <p className="text-sys-secondary mt-1">
            {person.name} · {person.id} · {term.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {manage && (
            <button className="btn" onClick={manage}>
              HR records
            </button>
          )}
          {support && (
            <button className="btn border" onClick={() => start(support)}>
              <MessageSquarePlus size={15} />
              Request staff support
            </button>
          )}
          {apply && (
            <button className="btn primary" onClick={() => start(apply)}>
              <CalendarPlus size={15} />
              Apply for leave
            </button>
          )}
        </div>
      </header>
      <section className="rounded-xl border overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b px-4 sm:px-5 py-3">
          <h3 className="mr-auto">Weekly workload</h3>
          {first !== current && (
            <button
              className="btn text-sys-accent"
              onClick={() => move(current)}
            >
              This week
            </button>
          )}
          <div className="inline-flex items-center gap-1 border rounded-lg">
            <button
              className="btn disabled:opacity-40"
              aria-label="Previous week"
              disabled={first <= begin}
              onClick={() => move(first - 7 * day)}
            >
              <ChevronLeft size={15} />
            </button>
            <span aria-live="polite">
              {shortDay(from)} – {shortDay(to)}
            </span>
            <button
              className="btn disabled:opacity-40"
              aria-label="Next week"
              disabled={first + 7 * day > end}
              onClick={() => move(first + 7 * day)}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
        <div className="grid lg:grid-cols-[1.55fr_1fr]">
          <div className="min-w-0 p-4 sm:p-5">
            <div className="flex gap-2 items-baseline flex-wrap">
              <strong className="text-2xl font-semibold tracking-tight">
                {duration(teachingTime(sessions))}
              </strong>
              <span className="text-sys-secondary">
                Teaching time · {sessions.length}{" "}
                {sessions.length === 1 ? "class" : "classes"}
              </span>
            </div>
            {sessions.length ? (
              <div className="grid grid-cols-7 gap-1 text-center text-xs mt-4">
                {week.map(({ date, total, classes }, i) => {
                  const outside = date < from || date > to;
                  return (
                    <Link
                      key={date}
                      href={"/operations/attendance?date=" + date}
                      className={
                        "min-w-0 rounded py-1 hover:bg-sys-hover " +
                        (outside ? "invisible" : "")
                      }
                      aria-label={
                        date +
                        ", " +
                        classes.length +
                        " classes, " +
                        total +
                        " minutes"
                      }
                      title={shortDay(date) + " · " + duration(total)}
                    >
                      <span className="block text-[10px] sm:text-xs whitespace-nowrap">
                        {total ? duration(total).replace(" ", "") : "—"}
                      </span>
                      <span className="flex flex-col-reverse items-center mt-2 h-24 border-b">
                        {courses.map((c) => {
                          const time = teachingTime(
                            c.entries.filter((x) => x.date === date),
                          );
                          return (
                            time > 0 && (
                              <span
                                key={c.batch}
                                className="w-3/5 max-w-10 last:rounded-t-sm"
                                style={{
                                  ...courseColor(c.batch),
                                  background: "var(--course-color)",
                                  height: (100 * time) / largest + "%",
                                }}
                              />
                            )
                          );
                        })}
                      </span>
                      <span className="block mt-2 text-sys-secondary">
                        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="text-center text-sys-secondary py-14">
                No classes scheduled this week.
              </p>
            )}
          </div>
          <div className="border-t lg:border-t-0 lg:border-l p-4 sm:p-5 min-w-0">
            <h3 className="mb-2">By course</h3>
            {courses.map((c) => (
              <Link
                key={c.batch}
                className="flex items-center justify-between py-3 hover:bg-sys-hover gap-3"
                href={
                  "/operations/courses?batch=" + encodeURIComponent(c.batch)
                }
              >
                <span className={s.course} style={courseColor(c.batch)}>
                  {c.course.split(" · ")[0]}
                  <span className={s.sub}>
                    {c.batch} · {c.entries.length}{" "}
                    {c.entries.length === 1 ? "class" : "classes"}
                  </span>
                </span>
                <strong className="whitespace-nowrap font-medium">
                  {duration(c.total)}
                </strong>
              </Link>
            ))}
            {!courses.length && <p>No courses assigned for this term.</p>}
            <Link
              className="inline-flex items-center gap-1 text-sys-accent mt-2 hover:underline"
              href={"/calendar?date=" + from}
            >
              Open calendar <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      </section>
      <section>
        <div className="flex items-baseline justify-between gap-2 flex-wrap mb-3">
          <h3>My requests</h3>
          <p className="text-sys-secondary text-xs">
            {days} approved leave {days === 1 ? "day" : "days"} this term ·{" "}
            {pending} pending {pending === 1 ? "request" : "requests"}
          </p>
        </div>
        <Requests rows={rows} inspect={inspect} />
      </section>
    </div>
  );
}

function Requests({
  rows,
  inspect,
}: {
  rows: RequestRow[];
  inspect: (row: RequestRow) => void;
}) {
  const [kind, setKind] = useState("");
  const [query, setQuery] = useState("");
  const [state, setState] = useState("");
  const [limit, setLimit] = useState(10);
  if (!rows.length)
    return (
      <div className="border rounded-xl flex flex-col items-center text-center gap-2 p-7">
        <Inbox size={24} className="text-sys-muted" />
        <strong className="font-medium">No requests this term</strong>
        <p className="text-sys-secondary text-xs">
          Your leave applications and staff support requests will appear here.
        </p>
      </div>
    );
  const list = rows.filter(
    (r) =>
      (!kind || r.kind === kind) &&
      (!state || r.stage === state) &&
      [r.id, r.label, r.status, ...Object.values(r.values)]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="space-y-3">
      <div className="flex gap-2 items-center flex-wrap">
        <div className="inline-flex border rounded-lg p-1 mr-auto">
          {[
            ["", "All"],
            ["staffLeave", "Leave"],
            ["staffSupport", "Support"],
          ].map(([id, label]) => (
            <button
              key={id}
              className="btn aria-pressed:bg-sys-active aria-pressed:text-sys-accent"
              aria-pressed={id === kind}
              onClick={() => setKind(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="field max-w-52"
          placeholder="Search requests…"
          aria-label="Search requests"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="btn border bg-sys-panel"
          aria-label="Request status"
          value={state}
          onChange={(e) => setState(e.target.value)}
        >
          <option value="">All statuses</option>
          {["Pending", "Completed", "Rejected", "Withdrawn"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div className="border rounded-lg divide-y">
        {list.slice(0, limit).map((row) => {
          const leave = row.kind === "staffLeave";
          const label =
            row.stage === "Completed"
              ? leave
                ? "Approved"
                : "Resolved"
              : row.stage;
          return (
            <button
              key={row.id}
              onClick={() => inspect(row)}
              className="flex gap-3 items-center w-full p-4 text-left hover:bg-sys-hover"
            >
              <span className="min-w-0 flex-1 break-words">
                {leave
                  ? "Leave · " +
                    shortDay(row.values.start) +
                    " – " +
                    shortDay(row.values.end)
                  : row.values.name}
                <span className={s.sub}>
                  {leave ? "Leave request" : "Staff support"} ·{" "}
                  {row.id.slice(0, 8)}
                  {row.stage === "Pending"
                    ? " · " +
                      (row.status === "Changes requested"
                        ? row.status
                        : leave
                          ? "Awaiting department approval"
                          : "Awaiting staff support")
                    : ""}
                </span>
              </span>
              <StatePill label={label} />
              <ChevronRight size={14} />
            </button>
          );
        })}
        {!list.length && (
          <p className="p-4">
            No matching requests.{" "}
            <button
              className="btn text-sys-accent"
              onClick={() => {
                setKind("");
                setQuery("");
                setState("");
              }}
            >
              Clear filters
            </button>
          </p>
        )}
      </div>
      {list.length > limit && (
        <button className="btn border" onClick={() => setLimit(limit + 10)}>
          Show more
        </button>
      )}
    </div>
  );
}
