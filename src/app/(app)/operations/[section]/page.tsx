import { SystemActivity } from "@/components/shell/SystemActivity";
import { systemActivity } from "@/services/activity";
import { FacultyCourses, FacultyAttendance } from "@/components/shell/Faculty";
import { redirect } from "next/navigation";
import { permittedSection } from "@/config/modules";
import { requireSession } from "@/services/session.service";
import { workspace, reviewerCoverage } from "@/services/work";
import { overview } from "@/services/overview";
import { readRegister, registerHealth } from "@/services/register";
import { rules } from "@/services/duties";
import { schemeOf } from "@/lib/mark-scheme";
import { OperationsTable } from "@/components/shell/OperationsTable";
import { snapshot, dayKey, shortDay } from "@/student/data";
import { eventsBetween, day } from "@/student/calendar";
import { Suspense } from "react";
import { PageLoading } from "@/components/core/PageLoading";
import { AssignmentDesk } from "@/components/shell/AssignmentDesk";
import { assignmentDesk } from "@/services/assignments";
import { ExamArchive } from "@/components/shell/ExamArchive";
import { examArchive } from "@/services/exam-archive";
import { ExamAdvising } from "@/components/shell/ExamAdvising";

export default function Page(props: PageProps<"/operations/[section]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <OperationsPage {...props} />
    </Suspense>
  );
}

async function OperationsPage({
  params,
  searchParams,
}: PageProps<"/operations/[section]">) {
  const s = await requireSession();
  const { section } = await params;
  const spec = permittedSection(s.role, section);
  if (!spec)
    redirect(
      process.env.CAMPUS_XYZ_PASSWORDS === "true" ? "/?restricted=1" : "/",
    );
  if (section === "activity" && s.role === "system_admin")
    return <SystemActivity events={systemActivity(s)} />;
  if (section === "advising" && s.role === "faculty") {
    const query = await searchParams;
    if (
      !query.register &&
      !query.id &&
      !query.table &&
      !query.filter &&
      !query.action
    )
      return (
        <ExamAdvising
          exams={examArchive(s)}
          selected={typeof query.exam === "string" ? query.exam : undefined}
        />
      );
  }
  if (section === "duties" && s.role === "faculty") {
    const query = await searchParams;
    if (!query.register && !query.id && !query.table && !query.filter)
      return (
        <ExamArchive
          actor={s.userId}
          term={s.activeTerm.id}
          exams={examArchive(s)}
        />
      );
  }
  if (
    section === "courses" &&
    s.role === "faculty" &&
    !(await searchParams).register
  )
    return <FacultyCourses session={s} />;
  if (section === "attendance" && s.role === "faculty") {
    const query = await searchParams;
    if (!query.register && !query.filter && !query.id && !query.table)
      return <FacultyAttendance session={s} />;
  }
  const data = workspace(s, spec.source);
  const forms = data.forms.filter((f) => spec.kinds.includes(f.kind));
  if (section === "assignments" && s.role === "faculty")
    return (
      <AssignmentDesk
        key={s.activeTerm.id}
        {...assignmentDesk(
          s,
          forms.find((f) => f.kind === "assignment"),
        )}
      />
    );
  const audit = spec.source === "/reports";
  const rows = (audit ? data.rows : workspace(s, "/inbox").rows).filter(
    (r) =>
      (audit || spec.kinds.includes(r.kind)) &&
      (section !== "publication" ||
        r.status === "Completed" ||
        r.action === "Publish marks") &&
      (section !== "moderation" ||
        (r.status === "Pending" && r.action === "Approve marks")),
  );
  type Table = {
    name: string;
    heads: string[];
    body: string[][];
    tags?: string[][];
    kind?: string;
    dates?: number[];
    members?: string[][];
    details?: string[][][];
  };
  const tables: Table[] = [];
  const model = spec.lines.length ? overview(s) : null;
  const profiles = model?.profiles ?? [];
  const log = readRegister(s.activeTerm.id);
  const today = snapshot(s.activeTerm.id === "term-spring" ? 1 : 0);
  const events = eventsBetween(
    model?.agenda ?? [],
    dayKey(today),
    dayKey(s.activeTerm.endsOn) + day,
  );
  const headers: Record<string, string[]> = {
    Attendance: [
      "Attendance",
      "Attended / recorded",
      "Unentered",
      "Register",
      "Reference",
    ],
    Finance: ["Paid", "Outstanding", "Last instalment date"],
    Instalment: ["Instalment", "Deadline", "Amount"],
    Payment: ["Date", "Amount", "State", "Receipt"],
    Receipt: ["Date", "Amount", "State", "Receipt"],
    Progress: [
      "Stage",
      "Internal / " + schemeOf(log).internal,
      "Submitted by",
      "Verification time",
    ],
    Clearance: ["State", "Office / source", "Last verified"],
    Exam: ["Date", "Session", "Room"],
    Course: ["Instructor", "Credits", "Capacity"],
    Eligibility: ["Registration", "Fees", "Attendance"],
  };

  if (spec.lines.length) {
    const captions: Record<string, string> = {
      Course: section === "moderation" ? "All courses" : "Courses",
      Progress: "Marks progress",
      Weekly: "Weekly timetable",
      Class: "Additional classes",
      Attendance: "Subject attendance",
      Exam: "Examination timetable",
      Assignment: "Assignments",
      Eligibility: "Eligibility checks",
      Clearance: "Exam fee clearance",
      Marks: "Published internal marks",
      Finance: "Balances",
      Instalment: "Instalment dates",
      Payment: "Transactions",
      Receipt: "Receipts",
    };
    for (const kind of spec.lines) {
      const dated = [
        "Weekly",
        "Class",
        "Exam",
        "Assignment",
        "Instalment",
      ].includes(kind);
      const entries = profiles.flatMap((p) =>
        p.lines.filter((l) => l.kind === kind).map((l) => ({ p, l })),
      );
      const label = ["Receipt", "Payment"].includes(kind)
        ? "Reference"
        : ["Finance", "Instalment"].includes(kind)
          ? "Account"
          : ["Eligibility", "Clearance"].includes(kind)
            ? "Requirement"
            : "Course";
      if (
        kind === "Assignment" ||
        kind === "Exam" ||
        (kind === "Course" && section === "courses")
      ) {
        const groups = Object.values(
          Object.groupBy(entries, ({ l }) =>
            JSON.stringify([
              l.label,
              l.batch,
              l.date,
              kind === "Exam" ? l.detail : "",
            ]),
          ),
        ).map((g) => g!);
        const table: Table = {
          name: captions[kind],
          kind,
          heads:
            kind === "Assignment"
              ? [
                  "Assignment",
                  "Section",
                  "Due",
                  "Submitted / expected",
                  "Ungraded",
                ]
              : kind === "Exam"
                ? [
                    "Course",
                    "Date",
                    "Session",
                    "Room",
                    "Enrolled",
                    ...(section === "operations" || section === "planning"
                      ? ["Invigilation"]
                      : []),
                  ]
                : ["Course", "Instructor", "Enrolled", "Next class"],
          body: [],
          members: [],
          tags: [],
        };
        for (const group of groups) {
          const { l } = group[0];
          table.members!.push(group.map((x) => x.p.id));
          const tags: string[] = [];
          if (kind === "Assignment") {
            const received = group.filter((x) =>
              ["Submitted", "Graded"].includes(x.l.fields![2]),
            ).length;
            const waiting = group.filter(
              (x) => x.l.fields![2] === "Submitted",
            ).length;
            if (waiting) tags.push("Ungraded");
            table.body.push([
              l.label,
              l.batch!,
              l.fields![1],
              received + " / " + group.length,
              String(waiting),
            ]);
          } else if (kind === "Exam") {
            (table.dates ??= []).push(dayKey(l.date!));
            const duty = log.filter(
              (e) =>
                e.kind === "duty" &&
                e.status === "Completed" &&
                e.batch === l.batch &&
                group.some(
                  ({ p }) => p.id === (e.fields?.candidate ?? e.owner),
                ) &&
                dayKey(e.date) === dayKey(l.date!),
            );
            const staffing = section === "operations" || section === "planning";
            if (staffing)
              tags.push(
                !l.date
                  ? "Unscheduled"
                  : duty.length
                    ? "Covered"
                    : "Needs invigilator",
              );
            table.body.push([
              l.label,
              ...l.fields!,
              String(group.length),
              ...(staffing
                ? [
                    !l.date
                      ? "Unscheduled"
                      : duty.length +
                        " assigned · " +
                        (duty.length ? "Covered" : "Needs invigilator"),
                  ]
                : []),
            ]);
          } else {
            const next = events.find(
              (e) =>
                e.kind === "Classes" && e.course?.subjectBatchId === l.batch,
            );
            table.body.push([
              l.label,
              l.fields![0],
              String(group.length),
              next
                ? shortDay(new Date(next.date).toISOString().slice(0, 10)) +
                  " · " +
                  next.time +
                  " · " +
                  next.room
                : "None scheduled",
            ]);
          }
          table.tags!.push(tags);
        }
        tables.push(table);
        continue;
      }
      tables.push({
        name: captions[kind],
        kind,
        heads: [
          "Student",
          label,
          ...(headers[kind] ?? [
            ...(dated ? [kind === "Weekly" ? "Weekday" : "Date"] : []),
            "Details",
          ]),
        ],
        body: entries.map(({ p, l }) => [
          p.id,
          l.label,
          ...(l.fields ?? [
            ...(dated ? [l.date ?? "Unscheduled"] : []),
            l.detail,
          ]),
        ]),
        tags: entries.map(({ l }) => l.tags ?? []),
      });
    }
  }
  if (section === "duties")
    tables.unshift({
      name: "Assigned duties",
      heads: ["Duty", "Reporting date", "Time and venue"],
      body: rows
        .filter((r) => r.kind === "duty" && r.status === "Completed")
        .map((r) => [r.label, r.date || "Unknown", r.value]),
    });
  if (section === "operations")
    tables.push({
      name: "Assigned duties",
      heads: ["Duty", "Reporting date", "Time and venue"],
      body: rows
        .filter((r) => r.kind === "duty")
        .map((r) => [r.label, r.date || "Unknown", r.value]),
    });
  if (section === "timetable" || section === "planning") {
    // A course meeting appears once per enrolled student. Compare unique meetings,
    // retaining their student scopes to catch overlapping rooms and individual schedules.
    const meetings = new Map<
      string,
      {
        event: (typeof events)[number];
        scopes: Set<string>;
        room: string;
        start: string;
        end?: string;
      }
    >();
    for (const event of events) {
      if (
        !event.time ||
        !event.course ||
        event.kind !== (section === "planning" ? "Exams" : "Classes")
      )
        continue;
      const [start, end] = event.time.split(" \u2013 ");
      const room = event.room?.trim().toLowerCase().replace(/\s+/g, " ") ?? "";
      const key = JSON.stringify([
        event.date,
        event.course.subjectBatchId,
        event.time,
        room,
      ]);
      const meeting = meetings.get(key) ?? {
        event,
        scopes: new Set<string>(),
        room,
        start,
        end,
      };
      if (event.scope) meeting.scopes.add(event.scope);
      meetings.set(key, meeting);
    }
    const sessions = [...meetings.values()];
    const conflicts = sessions
      .filter((a) =>
        sessions.some(
          (b) =>
            a !== b &&
            a.event.date === b.event.date &&
            (a.end ? b.start < a.end : b.start <= a.start) &&
            (b.end ? a.start < b.end : a.start <= b.start) &&
            ((a.room && a.room === b.room) ||
              [...a.scopes].some((scope) => b.scopes.has(scope))),
        ),
      )
      .map((m) => m.event);
    if (conflicts.length)
      tables.push({
        name: "Conflicts",
        heads: ["Course", "Date", "Session", "Room"],
        body: conflicts.map((e) => [
          e.title,
          shortDay(new Date(e.date).toISOString().slice(0, 10)),
          e.time!,
          e.room ?? "Unknown",
        ]),
      });
  }
  if (section === "users")
    tables.push({
      name: "Accounts",
      heads: ["Account and role", "Department", "Access"],
      body: data.info,
      details: data.accountDetails,
      tags: data.info.map((r) => [r[2]]),
    });
  if (section === "setup")
    tables.push({
      name: "Academic terms",
      heads: ["Term", "Starts", "Ends", "Selection"],
      body: (s.terms ?? [s.activeTerm]).map((t) => [
        t.name,
        t.startsOn,
        t.endsOn,
        t.id === s.activeTerm.id ? "Current selection" : "Available",
      ]),
    });
  if (section === "health") {
    const health = registerHealth();
    tables.push({
      name: "System health",
      heads: ["Check", "Value"],
      body: [
        ["SQLite read", health.readable ? "Available" : "Unavailable"],
        ["Revisions across terms", String(health.revisionCount)],
        ["Latest write", health.lastWrite ?? "No writes recorded"],
        ["Session signing", "Ephemeral key"],
        ["Database size", health.bytes.toLocaleString() + " bytes"],
        ["Integrity check", health.integrity ? "Passed" : "Failed"],
        ["Foreign key check", health.references ? "Passed" : "Failed"],
        [
          "Access mode",
          s.demo
            ? "Shared demo accounts"
            : process.env.CAMPUS_XYZ_PASSWORDS === "true"
              ? "University ID and password"
              : "Verified email",
        ],
      ],
    });
  }
  if (section === "workflows") {
    tables.push({
      name: "Review sequences",
      heads: ["Request", "Review steps"],
      body: Object.values(rules)
        .filter((r) => r.steps.length)
        .map((r) => [
          r.title,
          r.steps
            .map(([who, step]) => who.replaceAll("_", " ") + " · " + step)
            .join(" → "),
        ]),
    });
    const coverage = reviewerCoverage(s, log);
    tables.push({
      name: "Delegations",
      heads: [
        "Responsibility",
        "Assigned accounts",
        "Pending",
        "Blocked requests",
        "Blocked references",
      ],
      body: coverage.map((r) => [
        r.duty,
        r.owners.join(", ") || "Unassigned",
        String(r.waiting),
        String(r.blocked.length),
        r.blocked.join(", ") || "—",
      ]),
      tags: coverage.map((r) => [
        r.owners.length ? "Assigned" : "Unassigned",
        ...(r.blocked.length ? ["Blocked"] : []),
      ]),
    });
    tables.push({
      name: "Integrations",
      heads: ["Service", "Configuration"],
      body: [
        [
          "Payments",
          log.findLast((e) => e.kind === "paymentPolicy")?.value ??
            "No gateway configured",
        ],
        ["Notification delivery", "In-app only"],
      ],
    });
  }
  const defaults: Record<string, string[][]> = {
    academic: [
      [
        "Attendance planning reference",
        "attendanceReference",
        s.demo ? "75%" : "Unconfigured",
      ],
      ["Enrolment credit limit", "creditLimit", "Unconfigured"],
      ["Academic policy", "academicPolicy", "Unconfigured"],
    ],
    exams: [
      ["Attendance eligibility rule", "eligibilityPolicy", "Unconfigured"],
      ["Exam policy", "examPolicy", "Unconfigured"],
      ["Mark scheme (internal / end term)", "markScheme", "20/60"],
    ],
    finance: [["Payment mode", "paymentPolicy", "No gateway configured"]],
    campus: [["Campus policy", "campusPolicy", "Unconfigured"]],
  };
  if (defaults[section])
    tables.push({
      name: "Effective values",
      heads: ["Setting", "Current value", "Source"],
      body: defaults[section].map(([label, kind, value]) => {
        const e = log.findLast((x) => x.kind === kind);
        return [
          label,
          e
            ? e.value +
              (["attendanceReference", "eligibilityPolicy"].includes(kind)
                ? "%"
                : "")
            : value,
          e
            ? "Term override"
            : value === "Unconfigured"
              ? "Not set"
              : "Default",
        ];
      }),
    });
  return (
    <OperationsTable
      managementRole={
        s.role === "hod" || s.role === "system_admin" ? s.role : undefined
      }

      scope={s.department + " · " + s.activeTerm.name}
      key={section + s.activeTerm.id}
      section={section}
      title={spec.title}
      tables={tables}
      profiles={profiles}
      rows={rows}
      forms={forms}
    />
  );
}
