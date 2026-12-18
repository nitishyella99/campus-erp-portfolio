import { TeachingSwitch } from "./TeachingSwitch";
import { DayTable, CourseTable } from "./TeachingTables";
import { CalendarView } from "@/student/AcademicCalendar";
import { AttendanceCalendar } from "./AttendanceCalendar";
import { canRead } from "@/services/campus";
import { readRegister } from "@/services/register";
import Link from "next/link";
import {
  CalendarDays,
  ClipboardCheck,
  Clock3,
  Table2,
  ChevronRight,
  Inbox,
  Users,
  FilePlus2,
  Megaphone,
  FolderUp,
  SquarePen,
} from "lucide-react";
import { overview } from "@/services/overview";
import { workspace } from "@/services/work";
import { demoEnabled, type Session } from "@/services/session.service";
import { issuesFor } from "@/config/triage";
import { dayKey, snapshot, shortDay } from "@/student/data";
import { eventsBetween, day, weekStart, minutes } from "@/student/calendar";

import { StaffQueue } from "./StaffQueue";
import { CourseDesk } from "./CourseDesk";

function teaching(s: Session) {
  const { profiles, agenda, rows, reference } = overview(s);
  const today =
    demoEnabled() || process.env.CAMPUS_XYZ_PASSWORDS === "true"
      ? snapshot(s.activeTerm.id === "term-spring" ? 1 : 0)
      : new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const start = dayKey(today);
  const periods = eventsBetween(
    agenda,
    dayKey(s.activeTerm.startsOn),
    start + day,
  ).filter((e) => e.kind === "Classes" && e.course && e.time);
  const courses = Array.from(
    new Set(
      profiles.flatMap((p) =>
        p.lines.filter((l) => l.kind === "Course").map((l) => l.batch!),
      ),
    ),
  ).map((batch) => {
    const roster = profiles.flatMap((p) => {
      const lines = p.lines.filter((l) => l.batch === batch);
      const attendance = lines.find((l) => l.kind === "Attendance");
      if (!attendance) return [];
      const [percent, count, missing, status] = attendance.fields!;
      return [
        {
          id: p.id,
          name: p.name,
          semester: p.semester,
          percent,
          count,
          missing: status === "Open" ? Number(missing) : 0,
          status,
          below: attendance.tags!.includes("Below reference"),
          marks: lines.find((l) => l.kind === "Progress")!.fields!,
          assignments: lines.filter((l) => l.kind === "Assignment"),
        },
      ];
    });
    const course = profiles
      .flatMap((p) => p.lines)
      .find((l) => l.batch === batch && l.kind === "Course")!;
    const records = rows.filter((r) => r.courseBatch === batch);
    const totals = roster.reduce(
      ([a, b], r) => {
        const [present, total] = r.count.split(" / ").map(Number);
        return [a + present, b + total];
      },
      [0, 0],
    );
    return {
      batch,
      name: course.label.split(" · ")[0],
      detail: course.detail,
      roster,
      records,
      attendance: totals[1]
        ? ((100 * totals[0]) / totals[1]).toFixed(1) + "%"
        : "No attendance recorded",
      missing: new Set(
        periods
          .filter(
            (e) =>
              e.course!.subjectBatchId === batch &&
              roster.some(
                (r) =>
                  r.missing > 0 &&
                  !records.some(
                    (x) =>
                      ["attendance", "correction"].includes(x.kind) &&
                      x.studentId === r.id &&
                      x.date === new Date(e.date).toISOString().slice(0, 10) &&
                      (!x.sessionSlot ||
                        x.sessionSlot === e.time + " · " + (e.room ?? "")) &&
                      !["Rejected", "Withdrawn"].includes(x.status),
                  ),
              ),
          )
          .map((e) => e.date + "/" + e.time),
      ).size,
      marks: roster.filter((r) => r.marks[0] === "Not submitted").length,
      low: roster.filter((r) => r.below).length,
      evaluations: records.filter((r) => r.action === "Grade submission")
        .length,
      progress: records.find((r) => r.kind === "progress"),
    };
  });
  const week = weekStart(start);
  const classes = Array.from(
    new Map(
      eventsBetween(agenda, week, week + 7 * day)
        .filter((e) => e.kind === "Classes" && e.course)
        .map((e) => [[e.date, e.time, e.course!.subjectBatchId].join("/"), e]),
    ).values(),
  );
  // Each enrolled student carries a copy of the sitting. Show each paper once.
  const exams = Array.from(
    new Map(
      eventsBetween(agenda, start, dayKey(s.activeTerm.endsOn) + day)
        .filter((e) => e.kind === "Exams" && e.course)
        .map((e) => [
          [e.course!.subjectBatchId, e.date, e.time, e.room].join("/"),
          e,
        ]),
    ).values(),
  ).slice(0, 5);
  return { courses, rows, reference, today, start, classes, exams };
}
export type TeachingCourse = ReturnType<typeof teaching>["courses"][number];
export function FacultyCourses({ session: s }: { session: Session }) {
  const { courses, reference } = teaching(s);
  const forms = [
    ...workspace(s, "/academics").forms,
    ...workspace(s, "/exams/marks").forms,
    ...workspace(s, "/engagement").forms,
  ].filter((f) =>
    [
      "attendance",
      "marks",
      "assignment",
      "notice",
      "resource",
      "progress",
      "mentoring",
    ].includes(f.kind),
  );
  return (
    <CourseDesk
      key={s.userId + s.activeTerm.id}
      {...{ courses, forms, reference }}
      scope={s.department + " · " + s.activeTerm.name}
    />
  );
}
export function FacultyToday({
  session: s,
  title,
}: {
  session: Session;
  title: string;
}) {
  const { courses, rows, reference, today, start, classes, exams } =
    teaching(s);
  const schedule = classes.filter((e) => e.date === start);
  const duration = classes.reduce((n, e) => {
    const times = e.time?.match(/\d{1,2}:\d{2}/g);
    return times?.length === 2 ? n + minutes(times[1]) - minutes(times[0]) : n;
  }, 0);
  const review = rows.filter((r) => r.action);
  const due = review.filter((r) => r.due).length;
  const course = (batch: string, tab = "Overview") =>
    "/operations/courses?" + new URLSearchParams({ batch, tab });
  const tasks = review
    .map((r) => ({
      icon: Inbox,
      name: r.assignmentTitle || r.label || r.title,
      detail: [
        r.kind === "submission" ? r.studentId : r.title,
        r.missingAttachment ? "Offline review required" : "",
        r.due ? "Review by " + shortDay(r.due) : "",
      ]
        .filter(Boolean)
        .join(" · "),
      action: r.action!,
      href:
        r.kind === "submission" && r.courseBatch
          ? course(r.courseBatch, "Assignments") + "&review=" + r.id
          : "/inbox?id=" + r.id,
      due: r.due || "9999",
    }))
    .sort((a, b) => a.due.localeCompare(b.due));
  const log = readRegister(s.activeTerm.id);
  const contacted = new Set(
    log
      .filter((e) => e.kind === "attendanceContact" && e.status === "Completed")
      .map((e) => e.target),
  );
  for (const request of log) {
    if (
      request.kind !== "attendanceFollowUp" ||
      !canRead(s, request, log) ||
      contacted.has(request.id)
    )
      continue;
    tasks.push({
      name: "Attendance follow-up · " + request.fields?.student,
      detail: "Contact by " + request.fields?.deadline,
      icon: Users,
      action: "Record contact",
      href:
        "/campus?area=Academic%20review&action=attendanceContact&record=" +
        request.id,
      due: request.fields?.deadline || "",
    });
  }
  for (const c of courses) {
    const name = c.name + " · " + c.batch;
    if (c.missing)
      tasks.push({
        name,
        icon: ClipboardCheck,
        detail:
          c.missing +
          (c.missing === 1 ? " unmarked session · " : " unmarked sessions · ") +
          c.roster.filter((r) => r.missing).length +
          " students",
        action: "Mark attendance",
        href:
          "/operations/attendance?view=pending&course=" +
          encodeURIComponent(c.batch),
        due: "",
      });
    if (c.marks) {
      const deadline = log.findLast(
        (e) => e.kind === "marksDeadline" && e.fields?.name === c.batch,
      )?.fields?.deadline;
      tasks.push({
        name,
        icon: SquarePen,
        detail:
          c.marks +
          (c.marks === 1 ? " mark pending" : " marks pending") +
          (deadline
            ? (deadline < today ? " · Overdue since " : " · Due ") +
              shortDay(deadline)
            : ""),
        action: "Enter marks",
        href: course(c.batch, "Marks"),
        due: deadline ?? "",
      });
    }
    if (c.low)
      tasks.push({
        name,
        icon: Users,
        detail: c.low + " below " + reference + "% attendance",
        action: "Review students",
        href: course(c.batch, "Students") + "&filter=below",
        due: "",
      });
  }
  const announcement = workspace(s, "/").announcement;
  const bulletins = rows.filter(
    (r) => r.kind === "bulletin" && r.status === "Completed",
  );
  const attendanceHref = "/operations/attendance?view=pending";
  const actions = [
    ["Mark attendance", "Attendance", ClipboardCheck],
    ["Create assignment", "Assignments&action=assignment", FilePlus2],
    ["Enter marks", "Marks", SquarePen],
    ["Post announcement", "Notices&action=notice", Megaphone],
    ["Share material", "Materials&action=resource", FolderUp],
    ["Apply for leave", "", CalendarDays],
  ] as const;
  return (
    <section data-view="record">
      <StaffQueue items={issuesFor(s, "/")} route="/" title={title}>
        <div className="p-4 sm:p-6 space-y-6 faculty max-w-6xl mx-auto">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg">
                {s.teachingAsHod ? "My teaching" : "Welcome, " + s.displayName}
              </h2>
              <p className="text-sys-secondary">
                {new Date(start).toLocaleDateString("en-GB", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  timeZone: "UTC",
                })}{" "}
                · {s.department} {demoEnabled() && "· Demo"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {s.teachingAsHod && <TeachingSwitch />}
              <div className="flex gap-2">
                <Link className="btn primary" href="/operations/attendance">
                  <CalendarDays size={15} />
                  Attendance
                </Link>
                <details className="relative">
                  <summary className="btn border cursor-pointer">
                    Quick actions
                  </summary>
                  <div className="absolute right-0 z-20 bg-sys-panel border rounded-lg shadow-lg p-2 min-w-52">
                    {actions
                      .filter(([, tab]) => !tab || courses.length > 0)
                      .map(([label, tab, Icon]) => (
                        <Link
                          className="btn w-full justify-start"
                          key={label}
                          href={
                            tab === "Attendance"
                              ? "/operations/attendance"
                              : tab
                                ? "/operations/courses?tab=" + tab
                                : "/campus?area=Faculty%20%26%20HR&action=staffLeave"
                          }
                        >
                          <Icon size={15} />
                          {label}
                        </Link>
                      ))}
                  </div>
                </details>
              </div>
            </div>
          </header>
          {log
            .filter(
              (e) =>
                e.kind === "duty" &&
                e.owner === s.userId &&
                e.status === "Completed" &&
                e.date >= today,
            )
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((e) => (
              <Link
                key={e.id}
                className="btn border"
                href={"/inbox?id=" + e.id}
              >
                Exam duty · {e.date} · {e.batch} · {e.value}
              </Link>
            ))}
          {exams.length > 0 && (
            <section
              aria-label="Upcoming exams"
              className="rounded-lg border bg-sys-surface px-4 py-3"
            >
              <h2 className="mb-2">Upcoming exams</h2>
              <ul className="space-y-1">
                {exams.map((e) => (
                  <li
                    key={[e.course!.subjectBatchId, e.date, e.time].join("/")}
                  >
                    <Link
                      className="hover:text-sys-accent"
                      href={
                        "/calendar?date=" +
                        new Date(e.date).toISOString().slice(0, 10) +
                        "&filter=Exams"
                      }
                    >
                      {shortDay(new Date(e.date).toISOString().slice(0, 10))} ·{" "}
                      {e.course!.subjectName} · {e.course!.subjectBatchId} ·{" "}
                      {[e.time, e.room].filter(Boolean).join(" · ")}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 rounded-lg border bg-sys-surface py-3">
            {[
              ["Classes today", schedule.length, "/operations/attendance"],
              [
                "Pending attendance",
                courses.reduce((n, c) => n + c.missing, 0),
                attendanceHref,
              ],
              [
                "To evaluate",
                review.filter((r) => r.kind === "submission").length,
                "/operations/assignments?filter=Ungraded",
              ],
              ["Review deadlines", due, "#attention"],
            ].map(([label, count, href]) => (
              <Link
                className="px-4 py-1 hover:text-sys-accent sm:border-l first:border-0"
                key={label}
                href={String(href)}
              >
                <span className="block text-xs text-sys-secondary">
                  {label}
                </span>
                <strong className="text-lg tabular-nums">{count}</strong>
              </Link>
            ))}
          </div>
          <div className="grid lg:grid-cols-2 gap-7">
            <section id="schedule" className="min-w-0">
              <div className="flex justify-between items-center mb-2">
                <h2>Today’s schedule</h2>
                <Link
                  className="btn text-sys-accent"
                  href="/operations/attendance"
                >
                  View calendar
                </Link>
              </div>
              {schedule.length > 0 && (
                <DayTable
                  classes={schedule.map((e) => ({
                    name: e.title,
                    time: e.time!,
                    room: e.room ?? "",
                    batch: e.course!.subjectBatchId,
                    date: today,
                  }))}
                />
              )}
              {!schedule.length && (
                <p className="py-3 text-sys-secondary">
                  No classes scheduled today.
                </p>
              )}
              <div className="flex items-center flex-wrap gap-2 py-3 text-sys-secondary text-xs">
                <Clock3 size={14} />
                <span className="mr-auto">
                  {classes.length} classes · {Math.floor(duration / 60)}h{" "}
                  {duration % 60}m this week
                </span>
                <Link
                  className="btn text-sys-accent"
                  href="/operations/attendance?view=week"
                >
                  <Table2 size={14} />
                  Timetable
                </Link>
              </div>
            </section>
            <section id="attention" className="min-w-0">
              <h2 className="mb-2 flex items-center min-h-7">
                Needs attention · {tasks.length}
              </h2>
              {tasks.map((t, i) => (
                <Link
                  key={t.href + i}
                  href={t.href}
                  className="flex items-center flex-wrap gap-2 border-t py-3 hover:bg-sys-hover"
                >
                  <t.icon
                    size={15}
                    className="text-sys-secondary shrink-0"
                    aria-hidden
                  />
                  <span className="flex-1 min-w-28 break-words">
                    {t.name}
                    <span className="block text-xs text-sys-secondary mt-1">
                      {t.detail}
                    </span>
                  </span>
                  <span className="text-sys-accent inline-flex items-center gap-1 text-xs">
                    {t.action}
                    <ChevronRight size={14} />
                  </span>
                </Link>
              ))}
              {!tasks.length && <p>You’re up to date.</p>}
            </section>
          </div>
          <section>
            <h2 className="mb-2">My courses</h2>
            {courses.length > 0 && (
              <CourseTable courses={courses} href={(b) => course(b)} />
            )}
            {!courses.length && <p>No assigned courses this term.</p>}
          </section>
          <section>
            <h2>University announcements</h2>
            <p className="py-2 text-sys-secondary break-words">
              {announcement ||
                (!bulletins.length && "No university announcements.")}
            </p>
            {bulletins.map((r) => (
              <Link
                className="dashboard-row"
                key={r.id}
                href={"/inbox?id=" + r.id}
              >
                {r.value}
              </Link>
            ))}
          </section>
        </div>
      </StaffQueue>
    </section>
  );
}

export function FacultyAttendance({
  session: s,
  calendar = false,
}: {
  session: Session;
  calendar?: boolean;
}) {
  const { agenda, profiles } = overview(s);
  const { startsOn, endsOn, id } = s.activeTerm;
  const today =
    demoEnabled() || process.env.CAMPUS_XYZ_PASSWORDS === "true"
      ? snapshot(id === "term-spring" ? 1 : 0)
      : new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const data = workspace(s, "/academics/attendance");
  const roster = profiles.flatMap((p) =>
    p.lines
      .filter((l) => l.kind === "Attendance")
      .map((l) => ({
        batch: l.batch!,
        id: p.id,
        name: p.name,
        locked: l.fields![3] === "Locked",
        missing: Number(l.fields![2]),
      })),
  );
  const actions = {
    startsOn,
    endsOn,
    roster,
    form: data.forms.find((f) => f.kind === "attendance"),
    records: data.rows,
  };
  if (calendar) {
    const current = dayKey(today);
    // Shared exams and assignments occur once per roster member in the source.
    const seen = new Set<string>();
    const schedule = agenda
      .filter((event) => {
        if (!event.course || !["Exams", "Deadlines"].includes(event.kind))
          return true;
        const key = JSON.stringify([
          event.kind,
          event.course.subjectBatchId,
          event.date,
          event.time,
          event.room,
          event.title,
        ]);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((event) =>
        event.course && event.kind !== "Classes"
          ? { ...event, scope: undefined, href: undefined, status: undefined }
          : event,
      );
    const lastClass = eventsBetween(
      agenda,
      dayKey(startsOn),
      current + day,
    ).findLast((e) => e.kind === "Classes");
    const hasSchedule = eventsBetween(
      agenda,
      weekStart(current),
      weekStart(current) + 7 * day,
    ).some((e) => e.kind !== "Deadlines");
    return (
      <CalendarView
        source={schedule}
        term={id === "term-spring" ? 1 : 0}
        scope={s.department}
        faculty={actions}
        todayDate={current}
        initialDate={hasSchedule ? current : lastClass?.date}
      />
    );
  }
  const events = eventsBetween(agenda, dayKey(startsOn), dayKey(endsOn) + day);
  const classes = Array.from(
    new Map(
      events
        .filter((e) => e.kind === "Classes" && e.course && e.time)
        .map((e) => {
          const date = new Date(e.date).toISOString().slice(0, 10),
            batch = e.course!.subjectBatchId;
          return [
            [date, batch, e.time].join("/"),
            {
              date,
              batch,
              name: e.title,
              time: e.time!,
              room: e.room ?? "",
              topic: e.topic,
            },
          ];
        }),
    ).values(),
  );
  const changes = readRegister(id)
    .filter(
      (e) =>
        e.kind === "classChange" &&
        e.branch === s.branch &&
        roster.some((r) => r.batch === e.batch),
    )
    .map((e) => ({
      id: e.id,
      date: e.date,
      label: e.label,
      next: e.fields!.nextDate,
      detail: e.value,
    }));
  return (
    <AttendanceCalendar
      key={id + s.userId}
      {...{ today, classes, changes }}
      holidays={events
        .filter((e) => e.holiday)
        .map((e) => ({
          date: new Date(e.date).toISOString().slice(0, 10),
          title: e.title,
        }))}
      {...actions}
    />
  );
}
