import { canRead } from "@/services/campus";
import { catalog } from "@/services/catalog";
import { systemActivity } from "@/services/activity";
import { TeachingSwitch } from "./TeachingSwitch";
import Link from "next/link";
import {
  Activity,
  BookOpen,
  Building2,
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  FileCheck2,
  GraduationCap,
  History,
  Inbox,
  Network,
  ShieldCheck,
  Users,
  Wallet,
  UserRoundCog,
  UserRoundSearch,
  Clock3,
} from "lucide-react";
import { assigned as teaches } from "@/services/duties";
import { readRegister } from "@/services/register";
import { teachingSession } from "@/services/session.service";
import { academicSummary, overview } from "@/services/overview";

import type { Session } from "@/services/session.service";
import { dayKey, shortDay, snapshot } from "@/student/data";
import { departmentSchedule, eventsBetween, day, calendarUrl } from "@/student/calendar";
import { StaffDashboard, TaskLink, type Task } from "./StaffDashboard";

const adminLinks: Task[] = [
  {
    icon: UserRoundCog,
    label: "Users & permissions",
    detail: "Create accounts, change access or assign responsibilities.",
    href: "/administration",
  },
  {
    icon: Network,
    label: "Workflows & integrations",
    detail: "Check who reviews requests and find gaps in coverage.",
    href: "/operations/workflows",
  },
  {
    icon: Building2,
    label: "Institution setup",
    detail: "Manage academic structure, sections and enrolments.",
    href: "/administration#structure",
  },
  {
    icon: BookOpen,
    label: "Academic configuration",
    detail: "Set the attendance reference, credit limit and academic policy.",
    href: "/operations/academic",
  },
  {
    icon: GraduationCap,
    label: "Exam configuration",
    detail: "Review exam policy and attendance requirements.",
    href: "/operations/exams",
  },
  {
    icon: Wallet,
    label: "Finance configuration",
    detail: "Check the payment mode and update payment policy.",
    href: "/operations/finance",
  },
  {
    icon: Users,
    label: "Campus configuration",
    detail: "Review or update campus policy.",
    href: "/operations/campus",
  },
  {
    icon: Activity,
    label: "Audit logs & system health",
    detail: "Inspect system checks and the institution’s activity log.",
    href: "/operations/health",
  },
];
const hodLinks: Task[] = [
  {
    icon: Users,
    label: "Faculty & workload",
    detail: "Check teaching loads and staff records.",
    href: "/campus?area=Faculty%20%26%20HR",
  },
  {
    icon: CalendarDays,
    label: "Faculty leave",
    detail: "Check leave requests and review dates.",
    href: "/inbox?kind=staffLeave",
  },
  {
    icon: BookOpen,
    label: "Academics & curriculum",
    detail: "Review courses and assign instructors.",
    href: "/operations/curriculum",
  },
  {
    icon: ClipboardCheck,
    label: "Attendance",
    detail: "Check open registers and students below the reference.",
    href: "/operations/attendance",
  },
  {
    icon: Clock3,
    label: "Timetable & resources",
    detail: "Check class times, rooms and scheduling conflicts.",
    href: "/operations/timetable",
  },
  {
    icon: FileCheck2,
    label: "Assessments & results",
    detail: "Track marks from submission to publication.",
    href: "/operations/assessments",
  },
  {
    icon: ChartColumn,
    label: "Department reports",
    detail: "Review totals and export department activity.",
    href: "/reports",
  },
];
const auditHref = "/operations/activity";
const blockedHref = "/operations/workflows?table=Delegations&filter=Blocked";
const assignedHref = "/inbox?scope=Assigned";

export function ManagementDashboard({
  session,
  title,
}: {
  session: Session;
  title: string;
}) {
  const admin = session.role === "system_admin";
  const academics = academicSummary(session);
  const {
    profiles,
    stats,
    agenda,
    rows,
    attention,
    context,
    ratio,
    blockedCases,
    unassignedDuties,
  } = overview(session);
  const log = admin ? [] : readRegister(session.activeTerm.id);
  const followUps = log.filter(e => e.kind === "attendanceFollowUp" && canRead(session, e, log));
  const contacted = new Set(log.filter(e => e.kind === "attendanceContact" && e.status === "Completed" && canRead(session, e, log)).map(e => e.target));
  const teacher = teachingSession(session);
  const myClasses = [
    ...new Set(
      profiles.flatMap((p) =>
        p.lines
          .filter(
            (line) =>
              line.kind === "Course" &&
              line.batch &&
              teaches(teacher, p.branch, line.batch, log),
          )
          .map((line) => line.label),
      ),
    ),
  ];
  const assigned = rows
    .filter((r) => r.action)
    .sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"));
  const tasks: Task[] = [];
  if (assigned.length)
    tasks.push({
      icon: Inbox,
      label: "Review assigned requests",
      detail: [assigned[0].label || assigned[0].title, assigned[0].due]
        .filter(Boolean)
        .join(" · "),
      href: assignedHref,
      count: assigned.length,
    });
  if (admin) {
    if (blockedCases)
      tasks.push({
        icon: ShieldCheck,
        label: "Resolve blocked requests",
        detail: "Find responsibilities with cases waiting for a reviewer.",
        href: blockedHref,
        count: blockedCases,
      });
    if (unassignedDuties)
      tasks.push({
        icon: UserRoundSearch,
        label: "Assign reviewers",
        detail: "Find responsibilities with no assigned account.",
        href: stats[0].href,
        count: unassignedDuties,
      });
  } else {
    const registers = profiles.flatMap((p) => p.lines.filter((l) => l.kind === "Attendance" && l.fields?.[3] === "Open"));
    const missing = registers.reduce((n, l) => n + Number(l.fields![2]), 0);
    if (missing)
      tasks.push({
        icon: ClipboardCheck,
        label: "Check unentered attendance",
        detail: [new Set(registers.filter(l => Number(l.fields![2])).map(l => l.batch)).size + " batches", "Includes scheduled entries. Check dates with instructors."].join(" · "),
        href: "/operations/attendance?filter=Open",
        count: missing,
      });
    if (attention.length)
      tasks.push({
        icon: ClipboardCheck,
        label: "Review low attendance",
        detail: [stats[0].label, stats[0].hint].filter(Boolean).join(" · "),
        href: stats[0].href,
        count: attention.length,
      });
    const submitted = rows.filter((r) => r.kind === "marks" && r.action);
    if (submitted.length)
      tasks.push({
        icon: FileCheck2,
        label: "Review submitted marks",
        detail: "Open each submission to check the marks.",
        href: "/inbox?kind=marks&scope=Assigned",
        count: submitted.length,
      });
  }
  const activity = admin ? systemActivity(session) : [];
  const metrics = admin
    ? [
        { label: "Blocked requests", detail: blockedCases, href: blockedHref },
        ...stats.map(metric => metric.label === "Recorded operations"
          ? { ...metric, label: "System activity", detail: activity.length, href: auditHref }
          : metric),
      ]
    : [
        {
          label: "Assigned reviews",
          detail: assigned.length,
          href: assignedHref,
        },
        ...stats,
      ];
  const recent: Task[] = admin
    ? activity
        .slice(0, 3)
        .map((e) => ({
          icon: History,
          label: e.action + " · " + e.actor,
          detail: e.at.replace("T", " ") + " UTC",
          href: auditHref + "?q=" + encodeURIComponent(e.actor),
        }))
    : eventsBetween(
        departmentSchedule(agenda),
        dayKey(snapshot(session.activeTerm.id === "term-spring" ? 1 : 0)),
        dayKey(session.activeTerm.endsOn) + day,
      )
        .slice(0, 3)
        .map((e) => ({
          icon: CalendarDays,
          label: e.title,
          detail: [
            shortDay(new Date(e.date).toISOString().slice(0, 10)),
            e.time,
            e.room,
            e.course?.subjectBatchId,
            e.course?.facultyName,
          ]
            .filter(Boolean)
            .join(" · "),
          href: calendarUrl(e.date),
        }));
  return (
    <StaffDashboard
      session={session}
      title={title}
      summary={admin ? "System summary" : "Department summary"}
      context={
        admin ? undefined : context + " · " + (ratio === "Unknown" ? "No attendance recorded" : ratio + " of recorded entries attended")
      }
      metrics={metrics}
      tasks={tasks}
      shortcuts={admin ? adminLinks : hodLinks}
      empty={
        admin
          ? "All responsibilities have reviewers. No pending workflow exceptions."
          : "No assigned reviews or low attendance flags in recorded data."
      }
      buttons={
        admin ? (
          <>
            <Link className="btn primary" href="/administration">
              <UserRoundCog size={16} aria-hidden />
              Users & permissions
            </Link>
            <Link className="btn border" href={auditHref}>
              <History size={16} aria-hidden />
              Audit log
            </Link>
          </>
        ) : (
          <>
            <Link className="btn primary" href={assignedHref}>
              <Inbox size={16} aria-hidden />
              Assigned reviews
            </Link>
            <Link className="btn border" href="/students">
              <Users size={16} aria-hidden />
              Students
            </Link>
          </>
        )
      }
    >
      {!admin && catalog.attendanceFollowUp && (
        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>Attendance follow-ups</h2>
            <Link className="btn border" href="/campus?area=Academic%20review&action=attendanceFollowUp">
              Assign follow-up
            </Link>
          </div>
          {!followUps.length && (
            <p className="mt-2 text-sys-secondary">
              Assign an instructor and a response date for an attendance concern.
            </p>
          )}
          {followUps.map(row => {
            const fields = row.fields;
            return (
              <Link key={row.id} href="/campus?area=Academic%20review"
                className="block border-b py-3 hover:text-sys-accent">
                <strong>{fields?.student} · {contacted.has(row.id) ? "Contact recorded" : "Awaiting contact"}</strong>
                <span className="block text-sys-secondary">
                  {fields?.faculty && fields.faculty + " · "}Due {fields?.deadline}
                </span>
              </Link>
            );
          })}
        </section>
      )}
      <section className="mt-6">
        <h2 className="mb-3">Academic progress</h2>
        {!academics.length && (
          <p className="text-sys-secondary">No student accounts in scope.</p>
        )}
        {academics.map((a) => (
          <article key={a.branch} className="py-3 border-t">
            <h3 className="mb-2">
              <Link
                className="text-sys-accent hover:underline"
                href={
                  admin
                    ? "/administration#structure"
                    : "/students?department=" + encodeURIComponent(a.branch)
                }
              >
                {a.branch}
              </Link>
              <span className="text-sys-secondary">
                {" "}
                · {a.students} students · {a.sections} course batches
              </span>
            </h3>
            {admin && a.students > 0 && !a.recorded && (
              <p className="text-sys-secondary mb-2">
                No attendance recorded this term.{" "}
                <Link className="text-sys-accent hover:underline" href={"/operations/users?q=" + encodeURIComponent(a.branch)}>
                  Find department staff
                </Link>
              </p>
            )}
            {(
              [
                ["Attendance", a.attended, a.recorded],
                ["Assignments graded", a.graded, a.assigned],
                ["Internal marks published", a.published, a.enrolled],
              ] as const
            ).map(([name, value, total]) => (
              <div
                key={name}
                className="grid grid-cols-[1.5fr_1fr_auto] items-center gap-2 py-1"
              >
                <span>{name}</span>
                {total > 0 ? (
                  <>
                    <progress
                      aria-label={name + " " + a.branch}
                      max={total}
                      value={value}
                      className="w-full h-2 accent-sys-accent"
                    />
                    <span className="tabular-nums">
                      {value} / {total} ({Math.round((100 * value) / total)}%)
                    </span>
                  </>
                ) : (
                  <span className="col-span-2 text-right text-sys-secondary">
                    No records
                  </span>
                )}
              </div>
            ))}
          </article>
        ))}
      </section>
      {!admin && (
        <section className="mt-6 border rounded-lg bg-sys-surface p-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2>My classes · {myClasses.length}</h2>
            <TeachingSwitch />
          </div>
          {myClasses.length ? (
            <>
              <ul className="my-2 space-y-1">
                {myClasses.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
              <p className="text-sys-secondary">
                Open My teaching for attendance, assignments, marks and other
                faculty tools.
              </p>
            </>
          ) : (
            <p className="mt-2">
              No classes assigned to this HOD account. Separate faculty assignments appear under Faculty & workload.{" "}
              <Link
                href="/operations/curriculum"
                className="text-sys-accent underline"
              >
                Check course assignments
              </Link>
            </p>
          )}
        </section>
      )}
      <div className="mt-6 mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2>{admin ? "Recent audit activity" : "Upcoming schedule"}</h2>
        <Link
          className="btn text-sys-accent"
          href={admin ? auditHref : "/calendar"}
        >
          {admin ? "View audit log" : "Open calendar"}
        </Link>
      </div>
      {recent.map((task, index) => (
        <TaskLink task={task} key={task.href + index} />
      ))}
      {!recent.length && (
        <p className="text-sys-secondary">
          {admin
            ? "No activity recorded this term."
            : "No upcoming events this term."}
        </p>
      )}
    </StaffDashboard>
  );
}
