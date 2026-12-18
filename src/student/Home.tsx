"use client";
import { SummaryStrip } from "@/components/shell/SummaryStrip";
import { useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  MapPin,
  Clock3,
  ChevronRight,
  Zap,
  ClipboardCheck,
  BookOpenCheck,
  FileClock,
  CalendarPlus,
  GraduationCap,
} from "lucide-react";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import { useRecords, DetailLines, Empty } from "./ui";
import { dayKey, shortDay, courseUrl, money } from "./data";

import { paymentSchedule } from "./ledger";
import { academicEvents, eventsBetween, calendarUrl } from "./calendar";
type Event = {
  milestone?: boolean;
  calendar?: string;
  title: string;
  meta: string;
  time: string;
  date: string;
  link: string;
  cta: string;
  kind: string;
  detail: string;
  tone: string;
};
function QuickActions() {
  const [show, setShow] = useState(false);
  const { tasks, attendance } = useRecords();
  const pending = tasks.filter((task) => task[3] === "Pending").length;
  const actions = [
    [
      FileClock,
      "Due assignments",
      "/academics?tab=assessment&status=due",
      pending + " pending",
    ],
    [ClipboardCheck, "View attendance", "/academics/attendance", attendance],
    [BookOpenCheck, "View marks", "/academics?tab=marks", ""],
    [GraduationCap, "Exam timetable", "/exams?tab=timetable", ""],
    [CalendarPlus, "Apply for leave", "/engagement?tab=leave&new=leave", ""],
  ] as const;
  return (
    <>
      <button
        className="btn primary student-quick px-3"
        aria-haspopup="dialog"
        aria-expanded={show}
        onClick={() => setShow(true)}
      >
        <Zap size={15} />
        Quick Actions
      </button>
      {show && (
        <InspectorDrawer title="Quick Actions" close={() => setShow(false)}>
          <nav aria-label="Student shortcuts" className="grid gap-2">
            {actions.map(([Icon, label, href, value]) => (
              <Link key={href} href={href} className="student-action">
                <span className="action-icon">
                  <Icon size={18} />
                </span>
                <span>{label}</span>
                <span className="ml-auto text-xs text-sys-secondary">
                  {value}
                </span>
                <ChevronRight size={15} />
              </Link>
            ))}
          </nav>
        </InspectorDrawer>
      )}
    </>
  );
}

export default function Home({ pendingRequests }: { pendingRequests: number }) {
  const records = useRecords();
  const {
    term,
    hold,
    offers,
    credits,
    ledgers,
    attendance,
    reference,
    announcement,
  } = records;
  const [selected, open] = useState<Event>();
  const today = records.observedOn;
  const start = dayKey(today);
  const timeline: Event[] = eventsBetween(
    academicEvents(records),
    start,
    Date.UTC(new Date(start).getUTCFullYear() + 1, 0, 1),
  )
    .filter(
      (e) =>
        (e.kind !== "Classes" || e.date === start) &&
        (e.kind !== "Deadlines" || e.status === "Pending"),
    )
    .map((e) => {
      const date = new Date(e.date).toISOString().slice(0, 10);
      const calendar = calendarUrl(e.date, e.kind);
      const base = { title: e.title, date, time: e.time ?? "", calendar };
      if (e.kind === "Classes" && e.course)
        return {
          ...base,
          kind: "Class",
          meta: [e.course.subjectCode, e.room].join(" · "),
          detail: [e.course.facultyName, e.course.subjectBatchId, e.topic]
            .filter(Boolean)
            .join(" · "),
          link: courseUrl(e.course.subjectBatchId, term),
          cta: "View course",
          tone: "done",
        };
      if (e.kind === "Deadlines" && e.course)
        return {
          ...base,
          kind: "Assignment",
          meta: [e.course.subjectName, e.time && "Due " + e.time]
            .filter(Boolean)
            .join(" · "),
          detail: e.course.subjectCode,
          link:
            "/academics?tab=assessment&submit=1&assignment=" +
            encodeURIComponent(e.assignmentTarget!),
          cta: "Submit assignment",
          tone: "pending",
        };
      if (e.kind === "Exams" && e.course)
        return {
          ...base,
          kind: "Examination",
          meta: ["Exam", e.time, e.room].filter(Boolean).join(" · "),
          detail: e.note ?? "",
          link: "/exams?tab=timetable",
          cta: "Exam timetable",
          tone: "danger",
        };
      return {
        ...base,
        kind: e.kind === "Exams" ? "Examination" : "Academic notice",
        milestone: true,
        meta: e.through
          ? shortDay(date) +
            " – " +
            shortDay(new Date(e.through).toISOString().slice(0, 10))
          : e.holiday
            ? "Academic holiday"
            : "Notice",
        detail: e.note ?? "",
        link: calendar,
        cta: "View in calendar",
        tone: e.kind === "Exams" ? "danger" : "tag",
      };
    });
  const recorded = records.courses.filter(
    (c) => c.attendedLecture + c.absentLecture > 0,
  );
  const unentered = records.courses.reduce((n, c) => n + c.notEntered, 0);
  const history = records.tasks
    .filter((task) => task[3] !== "Pending")
    .sort((a, b) => dayKey(b[2]) - dayKey(a[2]));
  const assignments = records.tasks
    .filter((task) => task[3] === "Pending")
    .sort(
      (a, b) => Math.abs(dayKey(a[2]) - start) - Math.abs(dayKey(b[2]) - start),
    );
  // Only marks released through the approval workflow appear here.
  const marks = records.termMarks.flatMap((m) => {
    const parts = [
      m.internal != null &&
        "Internal " +
          (m.internal === "Absent"
            ? "Absent"
            : m.internal + " / " + records.scheme.internal),
      m.endTerm != null &&
        "End term " + m.endTerm + " / " + records.scheme.final,
    ].filter(Boolean);
    return parts.length
      ? [{ batch: m.batch, course: m.course, text: parts.join(" · ") }]
      : [];
  });
  const upcoming = timeline.filter(
    (e) => !e.milestone && e.kind !== "Assignment" && dayKey(e.date) > start,
  );
  const alerts: Event[] = [];
  if (offers.length)
    alerts.push({
      title: "Elective registration",
      meta: offers.length + " offered · " + credits + " credits enrolled",
      kind: "Registration",
      date: "",
      time: "",
      tone: "pending",
      detail: offers
        .map((o) => o.name + " · " + (o.reason || "Awaiting confirmation"))
        .join("\n"),
      link: "/academics?tab=courses",
      cta: "Review offers",
    });
  if (hold)
    alerts.push({
      title: "Course registration on hold",
      meta: "Finance & fees",
      time: "",
      date: "",
      kind: "Registration",
      detail:
        "Review academic and hostel clearance independently. Academic balance · " +
        money(ledgers[0].Pending) +
        " · Hostel balance · " +
        money(ledgers[1].Pending),
      tone: "danger",
      link: "/finance",
      cta: "Review fees",
    });
  if (parseFloat(attendance) < reference)
    alerts.push({
      title: "Attendance at " + attendance,
      meta: "View subject attendance",
      time: "",
      date: "",
      kind: "Attendance",
      detail:
        "Below the " +
        reference +
        "% planning reference. Eligibility depends on the applicable academic policy.",
      tone: "danger",
      link: "/academics/attendance",
      cta: "Check attendance",
    });
  if (announcement)
    alerts.push({
      title: "Institutional announcement",
      meta: "Campus office",
      time: "",
      date: "",
      kind: "Campus",
      detail: announcement,
      tone: "tag",
      link: "/engagement",
      cta: "View campus",
    });
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-2 px-5 md:px-8 pt-5">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Student overview
          </h2>
          <time className="ml-auto text-sys-secondary text-xs" dateTime={today}>
            {records.demo && "Demo · "}
            {new Date(today).toLocaleDateString("en-GB", {
              weekday: "long",
              month: "long",
              day: "numeric",
              timeZone: "UTC",
            })}
          </time>
        </div>
        <QuickActions />
      </header>
      <div className="student-summary px-5 md:px-8 pt-4">
        <SummaryStrip
          metrics={[
            {
              label: "Attendance",
              detail: recorded.length
                ? attendance
                : records.courses.length
                  ? "Awaiting entries"
                  : "No courses enrolled",
              hint: records.courses.length
                ? recorded.length +
                  " of " +
                  records.courses.length +
                  " courses recorded · " +
                  unentered +
                  " unentered sessions" +
                  (reference > 0 ? " · " + reference + "% planning target" : "")
                : undefined,
              href: "/academics/attendance",
            },
            {
              label: "Enrolled credits",
              detail: String(credits),
              href: "/academics?tab=courses",
            },
            {
              label: "Outstanding fees",
              detail: ledgers.length
                ? money(ledgers.reduce((sum, l) => sum + l.Pending, 0))
                : "No fees assessed",
              hint: ledgers.some((l) => l.Pending > 0)
                ? paymentSchedule(ledgers, today)
                : undefined,
              href: "/finance",
            },
          ]}
        />
      </div>
      {alerts.length > 0 && (
        <section className="px-5 md:px-8 pt-5">
          <h2>Needs attention</h2>
          {alerts.map((event) => (
            <button
              key={event.title}
              className="dashboard-row flex-wrap"
              onClick={() => open(event)}
            >
              <span className="timeline-dot" data-tone={event.tone} />
              <span className="dashboard-title">{event.title}</span>
              <span className="text-sys-accent">{event.cta}</span>
            </button>
          ))}
        </section>
      )}
      <div className="grid lg:grid-cols-[3fr_2fr]">
        <section className="min-w-0 px-5 md:px-8 py-7">
          <div className="flex gap-2 items-center mb-6">
            <CalendarDays size={14} className="text-sys-muted" />
            <h2>Today</h2>
            <Link
              className="ml-auto min-h-11 inline-flex items-center text-xs text-sys-accent"
              href="/inbox?scope=Pending"
            >
              Pending requests (
              {pendingRequests +
                records.imported.filter((r) =>
                  ["Pending", "Submitted"].includes(r.status),
                ).length}
              )
            </Link>
          </div>
          {["today", "later"].map((group) => {
            const list = timeline.filter((t) =>
              group === "today"
                ? dayKey(t.date) <= start
                : t.milestone && dayKey(t.date) > start,
            );
            return (
              <section key={group} className="mb-7">
                <h3 className="text-xs text-sys-secondary mb-2">
                  {group === "today"
                    ? "Today’s schedule"
                    : "Academic milestones"}
                  <span className="text-sys-muted">{list.length}</span>
                </h3>
                {list.length ? (
                  list.map((t, i) => (
                    <button
                      className="group w-full flex gap-3 text-left justify-start items-center min-h-16 whitespace-normal hover:bg-sys-hover rounded-md"
                      data-row={"timeline-" + i}
                      key={i}
                      onClick={() => open(t)}
                    >
                      <span className="w-14 shrink-0 text-xs text-sys-secondary">
                        {t.time ? t.time.slice(0, 5) : shortDay(t.date)}
                      </span>
                      <span className="relative self-stretch flex items-center">
                        {i > 0 && (
                          <span className="absolute bottom-1/2 left-1/2 h-[calc(50%-6px)] border-l" />
                        )}
                        <span className="timeline-dot" data-tone={t.tone} />
                        {i < list.length - 1 && (
                          <span className="absolute top-1/2 mt-1.5 left-1/2 h-[calc(50%-6px)] border-l" />
                        )}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block truncate font-medium">
                          {t.title}
                        </span>
                        <span className="mt-1 flex items-center gap-1 text-xs text-sys-secondary">
                          {t.time ? <MapPin size={12} /> : <Clock3 size={12} />}
                          <span className="truncate">{t.meta}</span>
                        </span>
                      </span>
                      <ChevronRight
                        size={14}
                        className="opacity-0 group-hover:opacity-100 text-sys-muted"
                      />
                    </button>
                  ))
                ) : (
                  <Empty>
                    {group === "today"
                      ? "No classes or deadlines today"
                      : "No upcoming milestones"}
                  </Empty>
                )}
              </section>
            );
          })}
        </section>
        <section className="min-w-0 border-t lg:border-t-0 lg:border-l px-5 md:px-7 py-7">
          <div className="flex items-center gap-2 mb-6">
            <CalendarDays size={14} className="text-sys-muted" />
            <h2>Exams & deadlines</h2>
            <Link
              className="ml-auto min-h-11 inline-flex items-center text-xs text-sys-accent"
              href="/academics?tab=assessment&status=due"
            >
              Due assignments ({assignments.length})
            </Link>
          </div>
          {assignments
            .slice(0, 3)
            .map(([name, index, date, status, time, original = date]) => {
              const course = records.courses[+index],
                target = [course.subjectBatchId, name, original].join("/");
              const late = status === "Pending" && dayKey(date) < start;
              return (
                <Link
                  key={target}
                  href={
                    "/academics?tab=assessment&assignment=" +
                    encodeURIComponent(target)
                  }
                  className="flex items-center gap-3 border-b py-3 hover:bg-sys-hover"
                >
                  <ClipboardCheck
                    size={16}
                    className="text-sys-accent shrink-0"
                  />
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate">{name}</strong>
                    <span className="text-xs text-sys-secondary">
                      {course.subjectCode} · Due {shortDay(date)} {time}
                    </span>
                  </span>
                  <span
                    className={late ? "text-tone-danger" : "text-sys-accent"}
                  >
                    {late ? "Overdue" : status}
                  </span>
                  <ChevronRight size={14} />
                </Link>
              );
            })}
          {assignments.length > 3 && (
            <Link
              className="btn text-sys-accent"
              href="/academics?tab=assessment&status=due"
            >
              All due assignments ({assignments.length})
            </Link>
          )}
          {upcoming.slice(0, 5).map((event, i) => (
            <button
              data-row={"deadline-" + i}
              key={event.title + event.date + event.kind}
              className="flex w-full whitespace-normal justify-start gap-3 text-left py-4 px-1 border-b border-[var(--sys-row-line)] hover:bg-sys-hover"
              onClick={() => open(event)}
            >
              <span className="timeline-dot" data-tone={event.tone} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {event.title}
                </span>
                <span className="block text-xs text-sys-secondary mt-1 truncate">
                  {event.meta}
                </span>
              </span>
              <span className="text-sys-muted text-xs">
                {shortDay(event.date)}
              </span>
            </button>
          ))}
          {!assignments.length && !upcoming.length && (
            <Empty>No upcoming exams or deadlines</Empty>
          )}
          {marks.length > 0 && (
            <section className="mt-5 border-t pt-4" aria-label="Published marks">
              <div className="flex items-center justify-between">
                <h3>Published marks</h3>
                <Link
                  className="min-h-11 inline-flex items-center text-xs text-sys-accent"
                  href="/academics?tab=marks"
                >
                  View marks
                </Link>
              </div>
              {marks.map(({ batch, course, text }) => (
                <Link
                  key={batch}
                  href="/academics?tab=marks"
                  className="flex items-center gap-3 border-b py-3 hover:bg-sys-hover"
                >
                  <BookOpenCheck size={16} className="text-sys-accent shrink-0" />
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate">{course}</strong>
                    <span className="text-xs text-sys-secondary">{text}</span>
                  </span>
                  <ChevronRight size={14} />
                </Link>
              ))}
            </section>
          )}
          {history.length > 0 && (
            <section className="mt-5 border-t pt-4">
              <h3>Submission history</h3>
              {history
                .slice(0, 3)
                .map(([name, index, date, status, , original = date]) => {
                  const course = records.courses[+index];
                  const target = [course.subjectBatchId, name, original].join(
                    "/",
                  );
                  return (
                    <Link
                      key={target}
                      href={
                        "/academics?tab=assessment&assignment=" +
                        encodeURIComponent(target)
                      }
                      className="flex items-center gap-3 border-b py-3 hover:bg-sys-hover"
                    >
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate">{name}</strong>
                        <span className="text-xs text-sys-secondary">
                          {course.subjectCode} · Due {shortDay(date)}
                        </span>
                      </span>
                      <span className="text-sys-secondary">{status}</span>
                      <ChevronRight size={14} />
                    </Link>
                  );
                })}
              {history.length > 3 && (
                <Link
                  className="btn text-sys-accent"
                  href="/academics?tab=assessment"
                >
                  All coursework
                </Link>
              )}
            </section>
          )}
          <Link href="/calendar" className="btn mt-3 text-sys-accent">
            View academic calendar
          </Link>
        </section>
        {selected && (
          <InspectorDrawer title={selected.title} close={() => open(undefined)}>
            <DetailLines
              items={[
                [selected.kind, selected.meta],
                ...(selected.date
                  ? [["Date", shortDay(selected.date)] as [string, string]]
                  : []),
                ...(selected.time
                  ? [["Time", selected.time] as [string, string]]
                  : []),
              ]}
            />
            <p className="mb-5 text-sys-secondary whitespace-pre-wrap">
              {selected.detail}
            </p>
            <Link href={selected.link} className="btn primary">
              {selected.cta}
            </Link>
            {selected.calendar && selected.link !== selected.calendar && (
              <Link className="btn text-sys-accent" href={selected.calendar}>
                View in calendar
              </Link>
            )}
          </InspectorDrawer>
        )}
      </div>
    </>
  );
}
