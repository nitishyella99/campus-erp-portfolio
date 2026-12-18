"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  ChevronLeft,
  ClipboardCheck,
  LockKeyhole,
  CircleCheck,
  ChevronRight,
  Columns3,
  List,
  MapPin,
  CalendarDays,
  FileText,
  GraduationCap,
  Megaphone,
} from "lucide-react";
import {
  ClassDrawer,
  classState,
  type ClassActions,
} from "@/components/shell/AttendanceCalendar";
import { courseColor } from "@/components/shell/TeachingTables";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import { useSession } from "@/context/SessionContext";
import { useRecords } from "./ui";
import { dayKey } from "./data";
import {
  academicEvents,
  eventsBetween,
  weekStart,
  day,
  minutes,
  type AcademicEvent,
} from "./calendar";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import s from "./AcademicCalendar.module.css";

const filters = ["All", "Classes", "Exams", "Deadlines"] as const;
const icons = {
  Classes: GraduationCap,
  Exams: CalendarDays,
  Deadlines: FileText,
  Notice: Megaphone,
};
function format(
  date: number,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) {
  return new Date(date).toLocaleDateString("en-GB", {
    ...options,
    timeZone: "UTC",
  });
}
function period(e: AcademicEvent) {
  return e.through
    ? format(e.date) + " – " + format(e.through)
    : format(e.date, { weekday: "long", day: "numeric", month: "long" });
}
function timing(e: AcademicEvent) {
  return e.kind === "Deadlines"
    ? e.time
      ? "Due " + e.time
      : "Due time unspecified"
    : e.time;
}
function timed(e: AcademicEvent) {
  if (e.kind === "Deadlines" || !e.time) return false;
  const [start, end] = e.time.split(" – ").map(minutes);
  return start >= 480 && start < 1080 && (end === undefined || end <= 1080);
}

function Block({
  event: e,
  open,
  style,
  agenda = false,
  faculty,
}: {
  event: AcademicEvent;
  open: (e: AcademicEvent) => void;
  style?: CSSProperties;
  agenda?: boolean;
  faculty?: ClassActions;
}) {
  const Icon = icons[e.kind];
  const slot = timed(e);
  const detail = [timing(e), e.room].filter(Boolean).join(" · ");
  const batch =
    faculty && e.kind === "Classes" ? e.course?.subjectBatchId : undefined;
  const exam =
    (faculty || e.href?.startsWith("/operations/planning")) &&
    e.kind === "Exams" &&
    e.course;
  const status =
    faculty && batch
      ? classState(faculty, {
          batch,
          time: e.time ?? "",
          room: e.room ?? "",
          date: new Date(e.date).toISOString().slice(0, 10),
        }).status
      : undefined;
  const StatusIcon =
    status === "Register locked"
      ? LockKeyhole
      : status === "Recorded"
        ? CircleCheck
        : ClipboardCheck;
  const action = exam
    ? "Exam details"
    : status === "Mark attendance"
      ? status
      : "Manage class";
  const label = [
    period(e),
    e.course?.subjectCode,
    e.title,
    detail,
    batch,
    status,
    exam || (status && action !== status) ? action : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <button
      onClick={() => open(e)}
      title={label}
      aria-label={label}
      style={
        batch || exam
          ? { ...style, ...courseColor(batch ?? e.course!.subjectBatchId) }
          : style
      }
      aria-haspopup={faculty || exam ? "dialog" : undefined}
      className={[
        s.block,
        batch || exam ? s.teachingSlot : "",
        s[e.kind],
        agenda ? s.entry : slot ? s.slot : s.milestone,
      ].join(" ")}
    >
      {batch || exam ? (
        <>
          <strong>
            {e.course?.subjectCode}
            <small>{e.room}</small>
          </strong>
          <span>{e.title}</span>
          <span>{e.time}</span>
          <span className={s.manage}>
            {exam ? <FileText size={12} /> : <StatusIcon size={12} />}
            {action}
            <ChevronRight size={13} />
          </span>
        </>
      ) : agenda ? (
        <>
          <Icon size={16} />
          <strong>
            {e.course?.subjectCode} {e.title}
          </strong>
          <span>{e.through ? period(e) : detail || "All day"}</span>
        </>
      ) : slot ? (
        <>
          <strong>
            {e.course?.subjectCode} <small>{e.time}</small>
          </strong>
          <span>{e.title}</span>
          <span>
            <MapPin size={11} />
            {e.room}
          </span>
        </>
      ) : (
        <>
          <strong>
            <Icon size={13} />
            {e.course?.subjectCode || e.title}
          </strong>
          {e.course && <span>{e.title}</span>}
          {e.through ? (
            <span>{period(e)}</span>
          ) : (
            detail && <span>{detail}</span>
          )}
        </>
      )}
    </button>
  );
}

function Inspector({
  event: e,
  close,
  clashes,
}: {
  clashes: string[];
  event: AcademicEvent;
  close: () => void;
}) {
  const { session } = useSession();
  const Icon = icons[e.kind];
  const rows = [
    ["Enrollment", e.scope],
    ["Clashes", clashes.join(", ")],
    ["Date", period(e)],
    ["Time", timing(e)],
    ["Course", e.course && e.course.subjectCode + " · " + e.course.subjectName],
    ["Instructor", e.course?.facultyName],
    ["Syllabus topic", e.topic],
    ["Batch", e.course?.subjectBatchId],
    [e.kind === "Exams" ? "Hall" : "Room", e.room],
    ["Status", e.status],
  ];
  return (
    <InspectorDrawer
      title={
        (session?.role === "faculty" || session?.role === "exam_controller") &&
        e.kind === "Exams"
          ? "Exam details"
          : "Event details"
      }
      close={close}
    >
      <div className={s[e.kind]}>
        <div className={s.kind}>
          <Icon size={16} />
          {e.kind === "Deadlines"
            ? "Assignment deadline"
            : e.kind === "Classes"
              ? "Class"
              : e.kind === "Exams"
                ? "Examination"
                : e.holiday
                  ? "Academic holiday"
                  : "Academic notice"}
        </div>
        <h2 className="mt-2 mb-5">{e.title}</h2>
        <dl>
          {rows.map(
            ([key, value]) =>
              value && (
                <div
                  className="grid grid-cols-[84px_1fr] border-b py-3"
                  key={key}
                >
                  <dt className="text-sys-secondary">{key}</dt>
                  <dd>{value}</dd>
                </div>
              ),
          )}
        </dl>
        {session?.role === "faculty" &&
          e.kind === "Classes" &&
          e.course &&
          e.time && (
            <Link
              className="btn primary mt-4"
              href={
                "/operations/attendance?" +
                new URLSearchParams({
                  date: new Date(e.date).toISOString().slice(0, 10),
                  course: e.course.subjectBatchId,
                  time: e.time,
                })
              }
            >
              Manage class
            </Link>
          )}
        {session?.role === "faculty" && e.kind === "Exams" && (
          <div className="grid gap-2 mt-5">
            <Link className="btn primary" href="/exams">
              Exam timetable
            </Link>
            <Link className="btn border" href="/operations/duties?register=1">
              Exam duties
            </Link>
            {e.course && (
              <Link
                className="btn border"
                href={
                  "/operations/courses?" +
                  new URLSearchParams({
                    batch: e.course.subjectBatchId,
                    tab: "Students",
                  })
                }
              >
                Class roster
              </Link>
            )}
          </div>
        )}
        {session?.role === "faculty" && e.kind === "Deadlines" && e.course && (
          <Link
            className="btn primary mt-4"
            href={
              "/operations/courses?" +
              new URLSearchParams({
                batch: e.course.subjectBatchId,
                tab: "Assignments",
              })
            }
          >
            Course assignments
          </Link>
        )}
        {e.href && (
          <Link className="btn text-sys-accent mt-4" href={e.href}>
            {session?.role === "exam_controller"
              ? "Open in exam planning"
              : e.assignmentTarget
                ? "View assignment"
                : e.kind === "Exams" && !e.scope
                  ? "View exam"
                  : e.kind === "Classes" && !e.scope
                    ? "View course"
                    : "View record"}
          </Link>
        )}
        {e.note && (
          <div className="mt-6">
            <strong>
              {e.kind === "Deadlines"
                ? "Submission guidelines"
                : e.kind === "Exams" && (e.course || e.through)
                  ? "Exam guidelines"
                  : "Details"}
            </strong>
            <p className="mt-2 text-sys-secondary">{e.note}</p>
          </div>
        )}
      </div>
    </InspectorDrawer>
  );
}

function Week({
  selectDay,
  faculty,
  dates,
  events,
  today,
  open,
}: {
  faculty?: ClassActions;
  selectDay?: (date: number) => void;
  dates: number[];
  events: AcademicEvent[];
  today: number;
  open: (e: AcademicEvent) => void;
}) {
  const [now, setNow] = useState(-1);
  useEffect(() => {
    function tick() {
      const d = new Date();
      setNow(d.getHours() * 60 + d.getMinutes());
    }
    tick();
    const timer = setInterval(tick, 15000);
    return () => clearInterval(timer);
  }, []);
  const days =
    selectDay && events.some((e) => e.date === dates[6])
      ? dates
      : dates.slice(0, 6);
  const columns = days.map((date) =>
    positionSlots(events.filter((e) => e.date === date && timed(e))),
  );
  // Size the time axis to the actual sessions. Start-only exams have no inferred end time.
  const times = events
    .filter(timed)
    .map((e) => e.time!.split(" – ").map(minutes));
  const firstHour =
    selectDay && times.length
      ? Math.floor(Math.min(...times.map(([start]) => start)) / 60)
      : 8;
  const lastHour =
    selectDay && times.length
      ? Math.ceil(
          Math.max(...times.map(([start, end]) => end ?? start + 60)) / 60,
        )
      : 18;
  const hours = Math.max(1, lastHour - firstHour);
  const offset = (minute: number) =>
    ((minute / 60 - firstHour) * 100) / hours + "%";
  const widths = columns.map((slots) =>
    Math.max(1, ...slots.map((slot) => slot.count)),
  );
  const sizing = {
    "--hours": hours,
    "--days": widths.map((width) => width + "fr").join(" "),
    minWidth: Math.max(
      selectDay ? 800 : 950,
      52 +
        widths.reduce(
          (total, width) => total + width * (faculty ? 124 : 120),
          0,
        ),
    ),
  } as CSSProperties;
  const milestones = events.filter(
    (e) => !timed(e) && e.date <= days[days.length - 1],
  );
  return (
    <div
      className={selectDay ? s.week + " " + s.teachingWeek : s.week}
      style={sizing}
    >
      <div className={s.sticky}>
        <div className={s.headers}>
          <div />
          {days.map((d) => (
            <div key={d} aria-current={d === today ? "date" : undefined}>
              {selectDay ? (
                <button
                  className={s.dayHeading}
                  disabled={
                    faculty &&
                    (d < dayKey(faculty.startsOn) || d > dayKey(faculty.endsOn))
                  }
                  aria-label={
                    "View " +
                    format(d, {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })
                  }
                  onClick={() => selectDay(d)}
                >
                  {format(d, { weekday: "short" })}
                  <b>{new Date(d).getUTCDate()}</b>
                </button>
              ) : (
                <>
                  {format(d, { weekday: "short" })}
                  <b>{new Date(d).getUTCDate()}</b>
                </>
              )}
            </div>
          ))}
        </div>
        {(!selectDay || milestones.length > 0) && (
          <div className={s.strip} aria-label="Milestones & Deadlines">
            <div className={s.allDay}>
              {faculty
                ? milestones.every((e) => e.holiday)
                  ? "Holiday"
                  : "Notices"
                : "All day"}
            </div>
            {days.map((d) => (
              <div className={s.divider} key={d} />
            ))}
            <div className={s.bands}>
              {milestones.map((e, i) => (
                <Block
                  faculty={faculty}
                  key={i}
                  event={e}
                  open={open}
                  style={{
                    gridColumn:
                      Math.max(0, (e.date - days[0]) / day) +
                      1 +
                      " / " +
                      (Math.min(
                        days.length - 1,
                        ((e.through ?? e.date) - days[0]) / day,
                      ) +
                        2),
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
      {(!selectDay || times.length > 0) && (
        <div className={s.grid}>
          <div />
          {Array.from({ length: hours + 1 }, (_, i) => (
            <div
              key={i}
              className={s.hour}
              style={{ top: (i * 100) / hours + "%" }}
            >
              <time>{String(i + firstHour).padStart(2, "0")}:00</time>
            </div>
          ))}
          {days.map((date, index) => (
            <div key={date} className={s.column}>
              {columns[index].map(({ event: e, lane, count }, i) => {
                const [start, end] = e.time!.split(" – ").map(minutes);
                return (
                  <Block
                    faculty={faculty}
                    key={i}
                    event={e}
                    open={open}
                    style={{
                      left: "calc(" + (100 * lane) / count + "% + 4px)",
                      right:
                        "calc(" +
                        (100 * (count - lane - 1)) / count +
                        "% + 4px)",
                      top: offset(start),
                      height: end
                        ? ((end - start) * 100) / (hours * 60) + "%"
                        : "auto",
                    }}
                  />
                );
              })}
              {date === today &&
                now >= firstHour * 60 &&
                now < lastHour * 60 && (
                  <div className={s.now} style={{ top: offset(now) }} />
                )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function positionSlots(events: AcademicEvent[]) {
  const slots: { event: AcademicEvent; lane: number; count: number }[] = [];
  let groupStart = 0;
  let ends: number[] = [];
  for (const event of events) {
    const [start, end] = event.time!.split(" – ").map(minutes);
    if (ends.every((t) => t <= start)) {
      groupStart = slots.length;
      ends = [];
    }
    const free = ends.findIndex((t) => t <= start);
    const lane = free < 0 ? ends.length : free;
    // Imported sessions have only a start time. Reserve space for the compact card.
    ends[lane] = end ?? start + 50;
    slots.push({ event, lane, count: 1 });
    for (let i = groupStart; i < slots.length; i++)
      slots[i].count = ends.length;
  }
  return slots;
}

type CalendarFilter = (typeof filters)[number];

export function AcademicCalendar({
  initialFilter = "All",
  initialDate,
}: {
  initialFilter?: CalendarFilter;
  initialDate?: number;
}) {
  const data = useRecords();
  return (
    <CalendarView
      source={academicEvents(data)}
      term={data.term}
      todayDate={dayKey(data.observedOn)}
      scope={data.branch + " · Semester " + data.semester}
      initialFilter={initialFilter}
      initialDate={initialDate}
    />
  );
}

export function CalendarView({
  faculty,
  todayDate,
  source,
  term,
  scope,
  initialFilter = "All",
  initialDate,
}: {
  source: AcademicEvent[];
  term: number;
  faculty?: ClassActions;
  todayDate: number;
  scope: string;
  initialFilter?: CalendarFilter;
  initialDate?: number;
}) {
  const params = useSearchParams();
  const requested = params.get("date") ?? "";
  const focus = /^\d{4}-\d{2}-\d{2}$/.test(requested) ? dayKey(requested) : NaN;
  const { session } = useSession();
  const controller = session?.role === "exam_controller";
  const filter = controller
    ? "Exams"
    : (filters.find((f) => f === params.get("filter")) ?? initialFilter);
  const today = todayDate;
  const start =
    Number.isFinite(focus) &&
    (!faculty ||
      (focus >= dayKey(faculty.startsOn) && focus <= dayKey(faculty.endsOn))) &&
    (!controller ||
      (focus >= dayKey(session.activeTerm.startsOn) &&
        focus <= dayKey(session.activeTerm.endsOn)))
      ? focus
      : (initialDate ?? today);
  return (
    <CalendarBody
      faculty={faculty}
      key={[term, start, filter].join("/")}
      source={source}
      today={today}
      scope={scope}
      initialDate={start}
      initialFilter={filter}
    />
  );
}

function CalendarBody({
  faculty,
  source,
  today,
  scope,
  initialFilter,
  initialDate,
}: {
  source: AcademicEvent[];
  today: number;
  scope: string;
  initialFilter: CalendarFilter;
  initialDate: number;
  faculty?: ClassActions;
}) {
  const { session } = useSession();
  const key =
    (faculty ? "teaching-calendar/" : "calendar/") +
    session?.userId +
    "/" +
    session?.activeTerm.id;
  const params = useSearchParams();
  const [focusDate, setFocusDate] = useState(initialDate);
  const monday = weekStart(focusDate);
  const [filter, setFilter] = useState<CalendarFilter>(initialFilter);
  const [chosenView, setView] = useState<string>();
  const student = session?.role === "student";
  const controller = session?.role === "exam_controller";
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (!student && !controller) return;
    const small = window.matchMedia("(max-width: 1050px)");
    const update = () => setCompact(small.matches);
    update();
    small.addEventListener("change", update);
    return () => small.removeEventListener("change", update);
  }, [student, controller]);
  const view =
    chosenView ?? ((student || controller) && compact ? "Agenda" : "Week");
  const explicit =
    initialFilter !== "All" || params.has("date") || params.has("filter");
  useEffect(() => {
    if (explicit) return;
    const frame = requestAnimationFrame(() => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
        if (
          !saved ||
          !Number.isFinite(saved.monday) ||
          !filters.includes(saved.filter)
        )
          return;
        setFocusDate(saved.focusDate ?? saved.monday);
        setFilter(saved.filter);
        setView(
          saved.view === "Day" && (faculty || student)
            ? "Day"
            : saved.view === "Agenda"
              ? "Agenda"
              : "Week",
        );
      } catch {}
    });
    return () => cancelAnimationFrame(frame);
  }, [key, explicit, faculty, student]);
  function change(date: number, type: CalendarFilter, mode: string) {
    setFocusDate(date);
    setFilter(type);
    setView(mode);
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({
          monday: weekStart(date),
          focusDate: date,
          filter: type,
          view: mode,
        }),
      );
    } catch {}
  }
  const [selected, open] = useState<AcademicEvent>();
  const daily = view === "Day";
  const first = daily ? focusDate : monday;
  const step = (daily ? 1 : 7) * day;
  const dates = Array.from(
    { length: daily ? 1 : 7 },
    (_, i) => first + i * day,
  );
  const bounds =
    faculty ?? (student || controller ? session.activeTerm : undefined);
  const from = bounds ? dayKey(bounds.startsOn) : -Infinity;
  const until = bounds ? dayKey(bounds.endsOn) : Infinity;
  const all = eventsBetween(source, first, first + step);
  const iso = (date: number) => new Date(date).toISOString().slice(0, 10);
  function navigate(date: number) {
    change(Math.max(from, Math.min(until, date)), filter, view);
  }
  const [batch, setBatch] = useState("");
  const courses = new Map(
    source.flatMap((e) =>
      (e.kind === "Classes" || controller) && e.course
        ? [[e.course.subjectBatchId, e.title] as const]
        : [],
    ),
  );
  const [room, setRoom] = useState("");
  const inCourse = (e: AcademicEvent) =>
    (!room || e.room === room) &&
    (!batch || !e.course || e.course.subjectBatchId === batch);
  const scoped = all.filter(inCourse);
  const examPeriod =
    faculty && scoped.find((e) => e.kind === "Exams" && e.through);
  const deadlines = scoped.filter((e) => e.kind === "Deadlines");
  const matches = (e: AcademicEvent) =>
    !(faculty && e.kind === "Exams" && e.through) &&
    (filter === "All" ? !faculty || e.kind !== "Deadlines" : filter === e.kind);
  const events = scoped.filter(matches);
  const examView =
    filter === "Exams" ||
    (filter === "All" &&
      events.some((e) => e.kind === "Exams") &&
      !events.some((e) => e.kind === "Classes"));
  const summary = (
    ["Classes", "Exams", "Holiday", "Notice", "Deadlines"] as const
  )
    .flatMap((kind) => {
      const count = events.filter(
        (e) => (e.holiday ? "Holiday" : e.kind) === kind,
      ).length;
      const noun = {
        Classes: "class",
        Exams: "exam",
        Holiday: "holiday",
        Notice: "notice",
        Deadlines: "deadline",
      }[kind];
      return count
        ? [
            count +
              " " +
              noun +
              (count === 1 ? "" : kind === "Classes" ? "es" : "s"),
          ]
        : [];
    })
    .join(" \u00b7 ");
  const nearby =
    bounds && !events.length
      ? eventsBetween(source, from, until + day).filter(
          (e) => inCourse(e) && matches(e),
        )
      : [];
  const previous = nearby.findLast((e) => e.date < first);
  const next = nearby.find((e) => e.date >= first + step);
  const listOnly = !!bounds && filter === "Deadlines";
  const end =
    monday +
    (events.some((e) => e.date === dates[6]) || view === "Agenda" || listOnly
      ? 6
      : 5) *
      day;
  const heading = daily
    ? format(first, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : (iso(monday).slice(0, 7) === iso(end).slice(0, 7)
        ? new Date(monday).getUTCDate()
        : format(monday)) +
      "–" +
      format(end, { day: "numeric", month: "short", year: "numeric" });
  const returnToday = (
    <button
      className={faculty ? s.returnToday : undefined}
      onClick={() => {
        if (faculty) setBatch("");
        change(
          Math.min(until, Math.max(from, today)),
          faculty ? "All" : filter,
          view,
        );
      }}
    >
      Today
    </button>
  );
  const clashes = selected
    ? all
        .filter((e) => {
          if (
            !timed(e) ||
            !timed(selected) ||
            e.date !== selected.date ||
            (e.title === selected.title &&
              e.time === selected.time &&
              e.scope === selected.scope)
          )
            return false;
          if (
            selected.scope &&
            e.scope !== selected.scope &&
            e.room !== selected.room &&
            e.course?.facultyName !== selected.course?.facultyName
          )
            return false;
          const [a, b] = e.time!.split(" – ").map(minutes),
            [x, y] = selected.time!.split(" – ").map(minutes);
          return a < (y ?? x + 1) && x < (b ?? a + 1);
        })
        .map((e) => e.title + " · " + e.time)
    : [];
  const extra = events.some((e) => e.date === dates[6]);
  return (
    <section
      className={s.calendar}
      data-exam-calendar={controller || undefined}
      aria-label={controller ? "Exam calendar" : "Academic Calendar"}
    >
      {controller && (
        <header className={s.examHeader}>
          <div>
            <h2>Exam calendar</h2>
            <span aria-live="polite">
              {summary || "No exams"} ·{" "}
              {new Set(events.map((e) => e.room).filter(Boolean)).size} rooms
            </span>
          </div>
          <Link
            className="btn border"
            href="/operations/operations?filter=Needs+invigilator"
          >
            Check staffing
          </Link>
          <Link className="btn primary" href="/operations/planning">
            Exam planning
          </Link>
        </header>
      )}
      {controller && (
        <div className={s.examFilters}>
          <select
            aria-label="Filter by course"
            value={batch}
            onChange={(e) => setBatch(e.target.value)}
          >
            <option value="">All courses</option>
            {[...courses].map(([id, title]) => (
              <option key={id} value={id}>
                {id} · {title}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by room"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
          >
            <option value="">All rooms</option>
            {[...new Set(source.map((e) => e.room))].map(
              (r) => r && <option key={r}>{r}</option>,
            )}
          </select>
          {(room || batch) && (
            <button
              className="btn"
              onClick={() => {
                setBatch("");
                setRoom("");
              }}
            >
              Clear filters
            </button>
          )}
          <span>
            {scope} · Today {format(today)}
          </span>
        </div>
      )}
      {student && <h2 className="sr-only">Academic calendar</h2>}
      {faculty && (
        <header className={s.teachingHeader}>
          <h2>
            {examView
              ? "Exam schedule"
              : filter === "Deadlines"
                ? "Assignment deadlines"
                : events.some((e) => e.kind === "Classes")
                  ? "Teaching schedule"
                  : "Faculty calendar"}
          </h2>
          <span aria-live="polite">
            {summary ||
              (daily ? "No events on this day" : "No events this week")}
            {summary && (daily ? " on this day" : " this week")}
          </span>
          {examPeriod && (filter === "All" || filter === "Exams") && (
            <button
              className={s.examPeriod}
              title={examPeriod.title}
              onClick={() => open(examPeriod)}
            >
              <CalendarDays size={13} /> Exams {period(examPeriod)}
            </button>
          )}
          <select
            aria-label="Filter calendar by course"
            value={batch}
            onChange={(event) => setBatch(event.target.value)}
          >
            <option value="">All courses</option>
            {[...courses].map(([id, title]) => (
              <option key={id} value={id}>
                {id} · {title}
              </option>
            ))}
          </select>
          {examView ? (
            <Link className="btn primary" href="/operations/duties?register=1">
              <ClipboardCheck size={15} />
              Exam duties
            </Link>
          ) : filter === "Deadlines" ? (
            <Link className="btn primary" href="/operations/assignments">
              <FileText size={15} />
              Assignments
            </Link>
          ) : (
            <Link className="btn primary" href="/operations/attendance">
              <ClipboardCheck size={15} />
              Attendance
            </Link>
          )}
        </header>
      )}
      <div className={bounds ? s.top + " " + s.dateToolbar : s.top}>
        {!bounds && (
          <h2 aria-live="polite">
            {format(monday, { month: "long", year: "numeric" })}
          </h2>
        )}
        <div className={s.nav}>
          <button
            aria-label={daily ? "Previous day" : "Previous week"}
            disabled={first <= from}
            onClick={() => navigate(focusDate - step)}
          >
            <ChevronLeft size={15} />
          </button>
          {bounds ? (
            <label className={s.datePicker} title="Go to date">
              <CalendarDays size={14} aria-hidden />
              <span aria-live="polite">{heading}</span>
              <input
                type="date"
                aria-label="Go to date"
                min={bounds.startsOn}
                max={bounds.endsOn}
                value={iso(focusDate)}
                onClick={(e) => {
                  if (typeof e.currentTarget.showPicker === "function") {
                    e.preventDefault();
                    e.currentTarget.showPicker();
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    e.currentTarget.showPicker?.();
                  }
                }}
                onChange={(event) => {
                  const date = dayKey(event.target.value);
                  if (date >= from && date <= until)
                    change(date, filter, "Day");
                }}
              />
            </label>
          ) : (
            returnToday
          )}
          <button
            aria-label={daily ? "Next day" : "Next week"}
            disabled={first + step > until}
            onClick={() => navigate(focusDate + step)}
          >
            <ChevronRight size={15} />
          </button>
        </div>
        {bounds &&
          (today < first || today >= (daily ? first + day : end + day)) &&
          returnToday}
        <div className={s.views}>
          {(bounds ? ["Day", "Week", "Agenda"] : ["Week", "Agenda"]).map(
            (v) => (
              <button
                key={v}
                onClick={() => change(focusDate, filter, v)}
                aria-pressed={view === v}
              >
                {v === "Day" ? (
                  <CalendarDays size={13} />
                ) : v === "Week" ? (
                  <Columns3 size={13} />
                ) : (
                  <List size={14} />
                )}
                {v}
              </button>
            ),
          )}
        </div>
      </div>
      {!controller && (
        <div className={s.filters}>
          {filters.map((f) => (
            <button
              key={f}
              className={s[f]}
              aria-pressed={filter === f}
              onClick={() => change(focusDate, f, view)}
            >
              {f !== "All" && <i />}
              {faculty && f === "All" ? "Schedule" : f}
              {faculty && f === "Deadlines"
                ? " (" + deadlines.length + ")"
                : ""}
            </button>
          ))}
          <span>
            {faculty && examView ? (
              <Link className="text-sys-accent" href="/exams">
                Exam timetable →
              </Link>
            ) : session?.role === "faculty" ? (
              <Link
                className="text-sys-accent"
                href={
                  "/operations/attendance?view=week&date=" +
                  iso(Math.max(first, from))
                }
              >
                Weekly timetable →
              </Link>
            ) : (
              scope
            )}
            <span className="hidden sm:inline"> · Today {format(today)}</span>
          </span>
        </div>
      )}
      <div className={s.scroll} key={first + view + filter}>
        {controller && view === "Week" ? (
          events.length > 0 && (
            <div className={s.examWeek}>
              {dates.map((date) => {
                const sittings = events.filter((e) => e.date === date);
                if (date < from || date > until || date > end) return null;
                return (
                  <section key={date}>
                    <button
                      className={s.examDate}
                      onClick={() => change(date, filter, "Day")}
                      aria-current={date === today ? "date" : undefined}
                    >
                      {format(date, { weekday: "short" })}
                      <strong>{format(date)}</strong>
                    </button>
                    <div>
                      {!sittings.length && <span>No exams</span>}
                      {sittings.map((e, i) => (
                        <button
                          key={i}
                          className={s.sitting}
                          onClick={() => open(e)}
                        >
                          <span>
                            {e.time} · {e.course?.subjectCode}
                          </span>
                          <strong>{e.title}</strong>
                          <span>
                            <MapPin size={13} aria-hidden />
                            {e.room || "Room pending"}
                          </span>
                          <ChevronRight size={16} aria-hidden />
                        </button>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )
        ) : view === "Week" && !listOnly ? (
          <Week
            selectDay={
              bounds ? (date) => change(date, filter, "Day") : undefined
            }
            faculty={faculty}
            dates={dates}
            events={events}
            today={today}
            open={open}
          />
        ) : (
          <div className={s.agenda}>
            {dates.map((d) => {
              const list = events.filter((e) => Math.max(e.date, first) === d);
              return (
                list.length > 0 && (
                  <section key={d}>
                    <h3>
                      {format(d, {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                      })}
                    </h3>
                    {list.map((e, i) => (
                      <Block
                        faculty={faculty}
                        key={i}
                        event={e}
                        open={open}
                        agenda
                      />
                    ))}
                  </section>
                )
              );
            })}
          </div>
        )}
        {!events.length &&
          (bounds ? (
            <div className={s.noSchedule} role="status">
              <CalendarDays size={24} />
              <h3>
                No{" "}
                {filter === "All" ? "scheduled events" : filter.toLowerCase()}{" "}
                {daily ? "on " + format(first) : "this week"}
              </h3>
              <div>
                {previous && (
                  <button
                    className="btn border"
                    onClick={() => navigate(previous.date)}
                  >
                    <ChevronLeft size={14} />
                    {format(previous.date)}
                  </button>
                )}
                {next && (
                  <button
                    className="btn border"
                    onClick={() => navigate(next.date)}
                  >
                    {format(next.date)}
                    <ChevronRight size={14} />
                  </button>
                )}
                {(batch || filter !== "All") && (
                  <button
                    className="btn text-sys-accent"
                    onClick={() => {
                      setBatch("");
                      change(focusDate, "All", view);
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className={s.empty}>
              No {filter === "All" ? "events" : filter.toLowerCase()}{" "}
              {daily ? "on this day" : "this week"}
            </div>
          ))}
      </div>
      {!bounds && view === "Week" && extra && (
        <button
          className="py-2 text-sys-accent"
          onClick={() => change(monday, filter, "Agenda")}
        >
          View Sunday events in Agenda
        </button>
      )}
      {selected &&
      faculty &&
      selected.kind === "Classes" &&
      selected.course &&
      selected.time ? (
        <ClassDrawer
          calendar
          p={faculty}
          clashes={clashes}
          close={() => open(undefined)}
          e={{
            batch: selected.course.subjectBatchId,
            date: new Date(selected.date).toISOString().slice(0, 10),
            name: selected.title,
            time: selected.time,
            room: selected.room ?? "",
            topic: selected.topic,
          }}
        />
      ) : (
        selected && (
          <Inspector
            event={selected}
            clashes={clashes}
            close={() => open(undefined)}
          />
        )
      )}
    </section>
  );
}
