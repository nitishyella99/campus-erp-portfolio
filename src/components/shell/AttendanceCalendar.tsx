"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Table2,
  CalendarDays,
  CalendarClock,
  CalendarX2,
  Users,
  ClipboardCheck,
  BookOpen,
  Clock3,
  FileText,
  ChartColumn,
  ListChecks,
  Megaphone,
} from "lucide-react";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import { dayKey } from "@/student/data";
import { day, weekStart } from "@/student/calendar";
import { DayTable, courseColor } from "./TeachingTables";
import styles from "./TeachingTables.module.css";
import { EntryGrid } from "./EntrySheet";
import { useSubmission } from "./Operations";
import type { Workspace } from "@/services/work";

export type SessionSlot = {
  date: string;
  time: string;
  batch: string;
  name: string;
  room: string;
  topic?: string;
};
type Props = {
  today: string;
  startsOn: string;
  endsOn: string;
  classes: SessionSlot[];
  holidays: { date: string; title: string }[];
  roster: {
    batch: string;
    id: string;
    name: string;
    locked: boolean;
    missing: number;
  }[];
  form?: Workspace["forms"][number];
  records: Workspace["rows"];
  changes: {
    id: string;
    date: string;
    label: string;
    next: string;
    detail: string;
  }[];
};
const path = "/operations/attendance";
const iso = (n: number) => new Date(n).toISOString().slice(0, 10);
const format = (
  d: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    day: "numeric",
    month: "long",
  },
) => new Date(d).toLocaleDateString("en-GB", { timeZone: "UTC", ...options });
export type ClassActions = Pick<
  Props,
  "roster" | "records" | "form" | "startsOn" | "endsOn"
>;
export function classState(
  p: ClassActions,
  e: Pick<SessionSlot, "date" | "batch" | "time" | "room">,
) {
  const roster = p.roster.filter((r) => r.batch === e.batch);
  const entries = p.records.filter(
    (r) =>
      r.date === e.date &&
      (!r.sessionSlot || r.sessionSlot === e.time + " · " + e.room) &&
      r.courseBatch === e.batch &&
      !["Rejected", "Withdrawn"].includes(r.status),
  );
  const locked = roster.every((r) => r.locked);
  const marked = entries.filter((r) => r.kind === "attendance");
  const available =
    p.form?.list.filter(
      (t) =>
        t.batch === e.batch && !entries.some((r) => r.studentId === t.owner),
    ) ?? [];
  const status =
    marked.length === roster.length
      ? "Recorded"
      : locked
        ? "Register locked"
        : available.length
          ? "Mark attendance"
          : entries.length
            ? "Review records"
            : "No open entries";
  return { roster, entries, marked, available, status };
}
export function AttendanceCalendar(p: Props) {
  const q = useSearchParams();
  const week = q.get("view") === "week";
  const requested = q.get("date") ?? "";
  const valid = (date: string) =>
    date >= p.startsOn &&
    date <= p.endsOn &&
    Number.isFinite(dayKey(date)) &&
    iso(dayKey(date)) === date;
  const date = valid(requested)
    ? requested
    : valid(p.today)
      ? p.today
      : p.startsOn;
  const month = dayKey(date.slice(0, 7) + "-01"),
    first = weekStart(month);
  const next = dayKey(iso(month + 32 * day).slice(0, 7) + "-01");
  const prev = iso(month - day),
    after = iso(next);
  const sessions = p.classes.filter((e) => e.date === date);
  const selected = sessions.find(
    (e) => e.batch === q.get("course") && e.time === q.get("time"),
  );
  function choose(d: string, slot?: SessionSlot, weekly = week) {
    const params = new URLSearchParams({ date: d });
    if (weekly) params.set("view", "week");
    if (slot) {
      params.set("course", slot.batch);
      params.set("time", slot.time);
    }
    window.history.replaceState(null, "", path + "?" + params);
  }
  if (q.get("view") === "pending") {
    const course = q.get("course");
    const slots = p.classes.flatMap((slot) => {
      if (slot.date > p.today || (course && course !== slot.batch)) return [];
      const { available, roster } = classState(p, slot);
      const missing = available.filter((t) =>
        roster.some((r) => r.id === t.owner && !r.locked && r.missing > 0),
      );
      return missing.length
        ? [{ ...slot, students: missing.map((t) => t.owner) }]
        : [];
    });
    return (
      <section className="faculty mx-auto max-w-4xl space-y-4 p-4 sm:p-7">
        <h2>Pending attendance {course && " · " + course}</h2>
        <p>
          Scheduled classes through {format(p.today)} with open entries. Confirm
          the class took place before recording attendance.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href={path} className="btn border">
            Attendance calendar
          </Link>
          {course && (
            <Link href={path + "?view=pending"} className="btn border">
              All courses
            </Link>
          )}
        </div>
        {!slots.length && (
          <p>
            No open scheduled classes found through today. Check the course
            register for unmatched entries.
          </p>
        )}
        {slots.map((slot) => (
          <article
            key={[slot.batch, slot.date, slot.time].join("/")}
            className="border-t py-3"
          >
            <Link
              href={
                path +
                "?" +
                new URLSearchParams({
                  date: slot.date,
                  time: slot.time,
                  course: slot.batch,
                  mark: "1",
                })
              }
              className="block text-sys-accent hover:underline"
            >
              {slot.batch} · {slot.name} · {format(slot.date)} · {slot.time} ·
              Mark attendance
            </Link>
            <details className="mt-2 text-sys-secondary">
              <summary className="cursor-pointer">
                {slot.date === p.today ? "Today" : "Past class"} ·{" "}
                {slot.students.length} unmarked
              </summary>
              {slot.students.join(", ")}
            </details>
          </article>
        ))}
      </section>
    );
  }
  if (selected && q.get("mark") === "1") {
    const { roster, entries, available } = classState(p, selected);
    return (
      <section className="faculty mx-auto max-w-5xl space-y-5 p-4 sm:p-7">
        <Link
          className="inline-flex items-center gap-1 text-sys-secondary hover:text-sys-primary"
          href={path + "?date=" + date + (week ? "&view=week" : "")}
        >
          <ChevronLeft size={15} /> Attendance
        </Link>
        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-semibold">{selected.name}</h2>
            <span className="rounded-md border bg-sys-surface px-2 py-1 text-xs">
              {selected.batch}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sys-secondary">
            <span className="flex items-center gap-2">
              <CalendarDays size={15} />
              {format(date, {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
            <span className="flex items-center gap-2">
              <Clock3 size={15} />
              {selected.time}
            </span>
            {selected.room && (
              <span className="flex items-center gap-2">
                <MapPin size={15} />
                {selected.room}
              </span>
            )}
            <span className="flex items-center gap-2">
              <Users size={15} />
              {roster.length} enrolled
            </span>
          </div>
          {selected.topic && <p>{selected.topic}</p>}
        </header>
        {available.length && p.form ? (
          <EntryGrid
            key={JSON.stringify(selected)}
            session={selected}
            students={roster}
            date={date}
            records={entries}
            form={{
              ...p.form,
              list: available.map((t) => ({
                ...t,
                label:
                  (roster.find((r) => r.id === t.owner)?.name ?? "Student") +
                  " · " +
                  t.owner,
              })),
            }}
          />
        ) : (
          <p>
            Attendance is closed for this session.{" "}
            <Link className="text-sys-accent" href={path + "?register=1"}>
              View register
            </Link>
          </p>
        )}
      </section>
    );
  }
  const changes = p.changes.filter((x) => x.date === date);
  return (
    <div className="faculty p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <header className="flex gap-2 flex-wrap items-center">
        <h2 className="text-lg mr-auto">Attendance</h2>
        <Link className="btn border" href={path + "?register=1"}>
          View register
        </Link>
        <Link className="btn" href="/inbox?kind=correction">
          Corrections
        </Link>
      </header>
      <div
        className="inline-flex border p-1 rounded-lg gap-1"
        role="group"
        aria-label="Attendance view"
      >
        <button
          className="btn aria-pressed:bg-sys-active aria-pressed:text-sys-accent"
          aria-pressed={!week}
          onClick={() => choose(date, undefined, false)}
        >
          <CalendarDays size={15} />
          Day
        </button>
        <button
          className="btn aria-pressed:bg-sys-active aria-pressed:text-sys-accent"
          aria-pressed={week}
          onClick={() => choose(date, undefined, true)}
        >
          <Table2 size={15} />
          Weekly timetable
        </button>
      </div>
      {week ? (
        <WeekTable p={p} date={date} choose={choose} />
      ) : (
        <div className="grid lg:grid-cols-[minmax(268px,32%)_1fr] items-start gap-6 xl:gap-9">
          <section
            aria-label="Class calendar"
            className="border rounded-xl p-3"
          >
            <div className="flex items-center gap-1 mb-3">
              <h3 className="mr-auto pl-1">
                {format(date, { month: "long", year: "numeric" })}
              </h3>
              <button
                className="btn"
                disabled={!valid(prev)}
                aria-label="Previous month"
                onClick={() => choose(iso(dayKey(prev.slice(0, 7) + "-01")))}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                className="btn"
                disabled={!valid(after)}
                aria-label="Next month"
                onClick={() => choose(after)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
            <div className="grid grid-cols-7 text-center gap-y-1">
              {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
                <span className="text-xs text-sys-secondary pb-1" key={d}>
                  {d}
                </span>
              ))}
              {Array.from(
                { length: Math.ceil((next - first) / (day * 7)) * 7 },
                (_, i) => {
                  const n = first + i * day,
                    d = iso(n),
                    count = p.classes.filter((e) => e.date === d).length;
                  if (n < month || n >= next) return <span key={d} />;
                  return (
                    <button
                      key={d}
                      type="button"
                      className={
                        "relative rounded-lg h-10 tabular-nums " +
                        (d === date
                          ? "bg-sys-accent text-sys-panel"
                          : "hover:bg-sys-hover " +
                            (d === p.today ? "border border-sys-accent" : ""))
                      }
                      aria-label={format(d) + ", " + count + " classes"}
                      aria-pressed={d === date}
                      disabled={!valid(d)}
                      onClick={() => choose(d)}
                    >
                      {Number(d.slice(-2))}
                      {count > 0 && (
                        <span
                          className={
                            "absolute bottom-1 left-1/2 -translate-x-1/2 size-1 rounded-full " +
                            (d === date ? "bg-current" : "bg-sys-accent")
                          }
                        />
                      )}
                    </button>
                  );
                },
              )}
            </div>
            <div className="flex items-center justify-between border-t mt-3 pt-2 text-xs text-sys-secondary">
              <span className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-sys-accent" />
                Class scheduled
              </span>
              <button
                className="btn text-sys-accent"
                disabled={!valid(p.today)}
                onClick={() => choose(p.today)}
              >
                Today
              </button>
            </div>
          </section>
          <section className="min-w-0" aria-label="Daily classes">
            <div className="flex items-center gap-2 flex-wrap mb-4">
              <button
                className="btn border"
                aria-label="Previous day"
                disabled={date === p.startsOn}
                onClick={() => choose(iso(dayKey(date) - day))}
              >
                <ChevronLeft size={15} />
              </button>
              <h2 aria-live="polite" className="flex-1 text-center">
                {format(date)}
              </h2>
              <button
                className="btn border"
                aria-label="Next day"
                disabled={date === p.endsOn}
                onClick={() => choose(iso(dayKey(date) + day))}
              >
                <ChevronRight size={15} />
              </button>
            </div>
            {p.holidays
              .filter((h) => h.date === date)
              .map((h) => (
                <p key={h.title}>{h.title} · Academic holiday</p>
              ))}
            {sessions.length > 0 && (
              <DayTable
                classes={sessions}
                select={(e) => choose(date, e)}
                status={(e) => classState(p, e).status}
              />
            )}
            {!sessions.length && (
              <p className="border-t py-6 text-center text-sys-secondary">
                No classes scheduled for this day.
              </p>
            )}
            {changes.map((x) => (
              <div key={x.id} className="border-t py-4 break-words">
                <strong>{x.label}</strong>
                <p className="mt-1 text-sys-secondary">{x.detail}</p>
                {x.next && x.next !== date && (
                  <button
                    className="btn text-sys-accent"
                    onClick={() => choose(x.next)}
                  >
                    View new date
                  </button>
                )}
              </div>
            ))}
          </section>
        </div>
      )}
      {selected && (
        <ClassDrawer
          key={selected.batch + date + selected.time}
          p={p}
          e={selected}
          close={() => choose(date)}
        />
      )}
    </div>
  );
}
export function ClassDrawer({
  calendar = false,
  clashes = [],
  p,
  e,
  close,
}: {
  calendar?: boolean;
  clashes?: string[];
  p: ClassActions;
  e: SessionSlot;
  close: () => void;
}) {
  const [mode, setMode] = useState<"view" | "move" | "cancel">("view");
  const weekly = useSearchParams().get("view") === "week";
  const { send, busy, error } = useSubmission();
  const { entries, roster, available, marked, status } = classState(p, e);
  const link = (tab: string) =>
    "/operations/courses?" +
    new URLSearchParams({ batch: e.batch, tab, date: e.date });
  const [start, end] = e.time.split(" – ");
  return (
    <InspectorDrawer title={e.name} close={close}>
      <div className="space-y-4 faculty">
        <div>
          <div className="flex items-center gap-2 font-medium">
            <CalendarDays size={15} className="text-sys-secondary" />
            {format(e.date)}
            <span
              style={courseColor(e.batch)}
              className="ml-auto flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs"
            >
              <span className="size-2 rounded-full bg-(--course-color)" />
              {e.batch}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sys-secondary">
            <span className="flex items-center gap-2">
              <Clock3 size={15} /> {e.time}
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin size={15} /> {e.room}
            </span>
          </div>
          {e.topic && <p className="mt-2">{e.topic}</p>}
          {clashes.length > 0 && (
            <p className="mt-2">Overlaps with {clashes.join(", ")}</p>
          )}
        </div>
        {mode !== "view" && (
          <button
            className="btn text-sys-accent"
            disabled={busy}
            onClick={() => setMode("view")}
          >
            ← Class details
          </button>
        )}
        {mode === "view" ? (
          <>
            <section className="space-y-3 rounded-xl border bg-sys-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="mb-0">Attendance</h3>
                <span className="text-xs text-sys-secondary">
                  {roster.length} enrolled
                </span>
              </div>
              {marked.map((r) => (
                <p key={r.id}>
                  {r.studentId} · {r.value}
                </p>
              ))}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {available.length ? (
                  <Link
                    className="btn primary min-h-8"
                    href={
                      path +
                      "?" +
                      new URLSearchParams({
                        date: e.date,
                        course: e.batch,
                        time: e.time,
                        mark: "1",
                        ...(weekly ? { view: "week" } : {}),
                      })
                    }
                  >
                    <ClipboardCheck size={15} />
                    Mark attendance
                  </Link>
                ) : (
                  <p className="text-sys-secondary">
                    {status === "Register locked"
                      ? "Attendance is locked for this course."
                      : status}
                  </p>
                )}
                <Link
                  className="flex min-h-8 items-center gap-1 text-xs font-medium text-sys-secondary hover:text-sys-primary max-md:min-h-11"
                  href={link("Attendance")}
                >
                  Attendance history <ChevronRight size={13} />
                </Link>
              </div>
            </section>
            <nav aria-label="Course" className="-mx-2 grid">
              {(
                [
                  ["Students", "Class roster", Users],
                  ["Assignments", "Assignments", FileText],
                  ["Marks", "Internal marks", ChartColumn],
                  ["Syllabus", "Syllabus progress", ListChecks],
                  ["Materials", "Course materials", BookOpen],
                  ["Notices", "Post announcement", Megaphone],
                ] as const
              ).map(([tab, label, Icon]) => (
                <Link
                  key={tab}
                  className="group flex min-h-9 items-center gap-3 rounded-md px-2 hover:bg-sys-hover focus-visible:bg-sys-hover max-md:min-h-11"
                  href={link(tab) + (tab === "Notices" ? "&action=notice" : "")}
                >
                  <Icon size={16} className="text-sys-secondary" />
                  {label}
                  <ChevronRight
                    size={14}
                    className="ml-auto text-sys-muted group-hover:text-sys-primary"
                  />
                </Link>
              ))}
            </nav>
            {entries.length ? (
              <p>
                Attendance or a correction is on file. This session cannot be
                moved or cancelled.
              </p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                <button className="btn min-h-8" onClick={() => setMode("move")}>
                  <CalendarClock size={15} />
                  Reschedule class
                </button>
                <button
                  className="btn min-h-8 text-red-600"
                  onClick={() => setMode("cancel")}
                >
                  <CalendarX2 size={15} />
                  Cancel class
                </button>
              </div>
            )}
          </>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              const f = new FormData(event.currentTarget);
              const nextDate = String(f.get("date") ?? "");
              void send(
                {
                  kind: "classChange",
                  operation: mode,
                  course: e.batch,
                  date: e.date,
                  time: e.time,
                  room: e.room,
                  value: f.get("reason"),
                  nextDate,
                  slot:
                    f.get("start") +
                    " – " +
                    f.get("end") +
                    " · " +
                    String(f.get("room")).trim(),
                },
                (calendar ? "/calendar" : path) +
                  "?date=" +
                  (nextDate || e.date) +
                  (weekly ? "&view=week" : ""),
              );
            }}
          >
            <h3>
              {mode === "move" ? "Reschedule class" : "Cancel this class?"}
            </h3>
            <p className="text-sys-secondary">
              Only this session will change. Students will see the update and
              reason in their notices.
            </p>
            {mode === "move" && (
              <>
                <label>
                  New date
                  <input
                    className="field"
                    type="date"
                    name="date"
                    defaultValue={e.date}
                    required
                    min={p.startsOn}
                    max={p.endsOn}
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label>
                    Start
                    <input
                      type="time"
                      name="start"
                      className="field"
                      required
                      defaultValue={start}
                    />
                  </label>
                  <label>
                    End
                    <input
                      name="end"
                      className="field"
                      type="time"
                      required
                      defaultValue={end}
                    />
                  </label>
                </div>
                <label>
                  Room
                  <input
                    name="room"
                    required
                    maxLength={100}
                    defaultValue={e.room}
                    className="field"
                  />
                </label>
              </>
            )}
            <label>
              Reason
              <textarea
                className="field"
                required
                maxLength={500}
                name="reason"
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="btn primary">
              {busy
                ? "Saving…"
                : mode === "move"
                  ? "Confirm reschedule"
                  : "Confirm cancellation"}
            </button>
          </form>
        )}
      </div>
    </InspectorDrawer>
  );
}

function WeekTable({
  p,
  date,
  choose,
}: {
  p: Props;
  date: string;
  choose: (date: string, e?: SessionSlot, weekly?: boolean) => void;
}) {
  const monday = weekStart(dayKey(date)),
    sunday = monday + 6 * day;
  const days = Array.from({ length: 7 }, (_, i) =>
    iso(monday + i * day),
  ).filter((d) => d >= p.startsOn && d <= p.endsOn);
  const events = p.classes.filter((e) => days.includes(e.date));
  const slots = [...new Set(events.map((e) => e.time))].sort();
  const label = (d: string) => format(d, { day: "numeric", month: "short" });
  const clamp = (n: number) =>
    iso(Math.max(dayKey(p.startsOn), Math.min(dayKey(p.endsOn), n)));
  return (
    <section
      aria-label="Weekly teaching timetable"
      className="space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          className="btn border"
          onClick={() => choose(clamp(monday - 7 * day))}
          disabled={monday <= dayKey(p.startsOn)}
          aria-label="Previous week"
        >
          <ChevronLeft size={16} />
        </button>
        <h2 aria-live="polite">
          {label(days[0])} – {label(days[days.length - 1])}
        </h2>
        <button
          className="btn border"
          onClick={() => choose(clamp(monday + 7 * day))}
          disabled={sunday >= dayKey(p.endsOn)}
          aria-label="Next week"
        >
          <ChevronRight size={16} />
        </button>
        <button
          className="btn text-sys-accent ml-auto"
          onClick={() => choose(clamp(dayKey(p.today)))}
        >
          Today
        </button>
      </div>
      {!events.length ? (
        <p className="text-sys-secondary text-center border rounded-lg py-8">
          No classes scheduled this week.
        </p>
      ) : (
        <div
          className={styles.wrap}
          tabIndex={0}
          role="region"
          aria-label="Timetable by day and time"
        >
          <table
            className={styles.table + " " + styles.week}
            style={{ "--periods": slots.length } as React.CSSProperties}
            aria-label="Weekly timetable"
          >
            <thead>
              <tr>
                <th scope="col">Day</th>
                {slots.map((t) => (
                  <th scope="col" key={t}>
                    <span className={styles.long}>{t}</span>
                    <span className={styles.short}>
                      {t.split(" – ")[0]}
                      <br />
                      {t.split(" – ")[1]}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days.map((d) => {
                const holiday = p.holidays.find((h) => h.date === d);
                const empty = !events.some((e) => e.date === d);
                const changes = p.changes.filter((x) => x.date === d);
                return (
                  <tr key={d} data-today={p.today === d}>
                    <th scope="row">
                      <button
                        className="w-full py-2 hover:text-sys-accent"
                        aria-label={"View " + format(d)}
                        onClick={() => choose(d, undefined, false)}
                      >
                        {format(d, { weekday: "short" })}
                        <span className={styles.sub}>{label(d)}</span>
                        {changes.length > 0 && (
                          <span className="block text-xs text-sys-accent">
                            Updated
                          </span>
                        )}
                      </button>
                    </th>
                    {empty ? (
                      <td
                        colSpan={slots.length}
                        className="text-sys-muted text-xs"
                      >
                        {holiday?.title ?? "No classes"}
                      </td>
                    ) : (
                      slots.map((t) => {
                        const items = events.filter(
                          (e) => e.date === d && e.time === t,
                        );
                        return (
                          <td key={t}>
                            {!items.length ? (
                              <span className="text-sys-muted">—</span>
                            ) : (
                              items.map((e) => (
                                <button
                                  key={e.batch}
                                  className={styles.slot}
                                  style={courseColor(e.batch)}
                                  onClick={() => choose(d, e)}
                                  title={classState(p, e).status}
                                  aria-label={[
                                    e.name,
                                    format(d),
                                    e.time,
                                    e.room,
                                    classState(p, e).status,
                                  ].join(", ")}
                                >
                                  <strong>
                                    <span className={styles.long}>
                                      {e.name}
                                    </span>
                                    <span className={styles.short}>
                                      {e.batch}
                                    </span>
                                  </strong>
                                  <span className={styles.sub}>
                                    <span className={styles.long}>
                                      {e.batch}
                                    </span>
                                    <MapPin className={styles.long} size={12} />
                                    {e.room}
                                  </span>
                                </button>
                              ))
                            )}
                          </td>
                        );
                      })
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <ul className={styles.legend}>
            {Array.from(
              new Map(events.map((e) => [e.batch, e.name])),
              ([batch, name]) => (
                <li key={batch} style={courseColor(batch)}>
                  <strong>{batch}</strong> {name}
                </li>
              ),
            )}
          </ul>
        </div>
      )}
    </section>
  );
}
