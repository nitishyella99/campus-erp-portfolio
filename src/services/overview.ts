import { schemeOf } from "@/lib/mark-scheme";
import "server-only";
import { catalog } from "./catalog";
import { areasFor, access } from "./campus";
import { directory } from "./accounts";
import { persona, type Session } from "./session.service";
import { assigned } from "./duties";
import { readRegister, registerHealth, stage } from "./register";
import { studentRecords } from "./student-records";
import { workspace, reviewerCoverage } from "./work";
import {
  snapshot,
  shortDay,
  days,
  dayKey,
  money,
  courseUrl,
} from "@/student/data";
import {
  calendarUrl,
  academicEvents,
  type AcademicEvent,
} from "@/student/calendar";
import { canPrint } from "@/student/ledger";

type Line = {
  kind: string;
  label: string;
  detail: string;
  href: string;
  date?: string;
  hint?: string;
  fields?: string[];
  tags?: string[];
  batch?: string;
};
export type Profile = {
  id: string;
  name: string;
  branch: string;
  semester: number;
  lines: Line[];
  summary: [string, string][];
};
// Management receives department totals without student-level results or files.
export function academicSummary(s: Session) {
  if (s.role !== "system_admin" && s.role !== "hod") return [];
  const log = readRegister(s.activeTerm.id);
  const accounts = directory(log).filter(
    (a) =>
      a.role === "student" &&
      (s.role === "system_admin" || s.branch === a.branch),
  );
  return Array.from(new Set(accounts.map((a) => a.branch)))
    .sort()
    .map((branch) => {
      const students = accounts.filter((a) => a.branch === branch);
      let attended = 0,
        recorded = 0,
        enrolled = 0,
        graded = 0,
        assigned = 0,
        published = 0;
      const batches = new Set<string>();
      for (const student of students) {
        const data = studentRecords(persona(student, s.activeTerm), log);
        for (const course of data.courses) {
          batches.add(course.subjectBatchId);
          attended += course.attendedLecture;
          recorded += course.attendedLecture + course.absentLecture;
        }
        enrolled += data.courses.length;
        assigned += data.tasks.length;
        graded += data.tasks.filter((t) => t[3] === "Graded").length;
        published += data.published.length;
      }
      return {
        branch,
        students: students.length,
        sections: batches.size,
        attended,
        recorded,
        enrolled,
        graded,
        assigned,
        published,
      };
    });
}

export function overview(s: Session) {
  const log = readRegister(s.activeTerm.id);
  const rows = workspace(s, "/inbox").rows;
  const profiles: Profile[] = [];
  const agenda: AcademicEvent[] = [];
  const teachingSlots = new Set<string>();
  const performance: {
    id: string;
    name: string;
    batch: string;
    course: string;
    attended: number;
    recorded: number;
    submitted: number;
    assigned: number;
    exams: number[];
    coursework: number[];
    internal: number | null;
  }[] = [];
  let includedPeriods = false;
  const search: Line[] = [];
  const stats: Line[] = [];
  const role = s.role,
    self = role === "student",
    finance = role === "accounts_officer",
    controller = role === "exam_controller";
  let blockedCases = 0;
  let unassignedDuties = 0;
  const attention: Line[] = [];
  const review: Line[] = [];
  const reference = Number(
    log.findLast((e) => e.kind === "attendanceReference")?.value ??
      (s.demo ? 75 : 0),
  );
  const affected = new Set<string>();
  const stat = (
    label: string,
    value: number | string,
    href: string,
    hint?: string,
  ) =>
    stats.push({ kind: "Summary", label, detail: String(value), href, hint });
  const accounts = directory(log);
  let attended = 0,
    sessions = 0;
  let paid = 0,
    due = 0,
    pending = 0,
    open = 0,
    count = 0,
    marked = 0,
    low = 0,
    clearances = 0;
  if (role === "system_admin") {
    for (const a of accounts)
      search.push({
        kind: "Account",
        label: a.displayName + " · " + a.userId,
        detail: a.branch + " · " + a.role.replaceAll("_", " "),
        href: "/administration?q=" + encodeURIComponent(a.userId),
      });
    const coverage = reviewerCoverage(s, log);
    unassignedDuties = coverage.filter((c) => !c.owners.length).length;
    blockedCases = coverage.reduce((n, c) => n + c.blocked.length, 0);
    stat(
      "Unassigned responsibilities",
      unassignedDuties,
      "/operations/workflows?table=Delegations&filter=Unassigned",
      blockedCases + " pending cases without a reviewer",
    );
    stat(
      "Recorded operations",
      workspace(s, "/reports").rows.length,
      "/operations/health?table=Audit",
      "Institution audit · selected term",
    );
    stat(
      "Database",
      registerHealth().readable ? "Available" : "Unavailable",
      "/operations/health?table=System+health",
      "View check results",
    );
    for (const c of coverage.filter(
      (c) => c.blocked.length || !c.owners.length,
    ))
      attention.push({
        kind: "Delegation",
        label: c.duty,
        detail: c.blocked.length
          ? c.blocked.length + " blocked cases"
          : "Unassigned",
        href:
          "/operations/workflows?table=Delegations&q=" +
          encodeURIComponent(c.duty),
      });
  } else
    for (const a of accounts) {
      if (
        a.role !== "student" ||
        (self && a.userId !== s.userId) ||
        (!self &&
          !finance &&
          !controller &&
          s.branch !== a.branch &&
          !(role === "faculty" && s.branch === "SOE"))
      )
        continue;
      const person = persona(a, s.activeTerm);
      const data = studentRecords(person, log);
      const enrolled = data.courses
        .map((c, i) => ({ c, i }))
        .filter(
          ({ c }) =>
            role !== "faculty" || assigned(s, a.branch, c.subjectBatchId, log),
        );
      const registrar = access(s, "registrar", log);
      if (!enrolled.length && role === "faculty" && !registrar) continue;
      const id = a.userId;
      const href = "/students?id=" + encodeURIComponent(id);
      if (!self && !finance && enrolled.length) {
        const allowed = new Set(enrolled.map(({ c }) => c.subjectBatchId));
        for (const event of academicEvents(data)) {
          if (event.holiday || event.through) {
            if (!includedPeriods) agenda.push(event);
            continue;
          }
          // Only send schedule fields from authorized batches to staff calendars.
          if (
            !event.course ||
            !allowed.has(event.course.subjectBatchId) ||
            (controller && event.kind !== "Exams")
          )
            continue;
          const { subjectCode, subjectName, subjectBatchId, facultyName } =
            event.course;
          // Student schedules share teaching slots. Keep one card per faculty class.
          if (role === "faculty" && event.kind === "Classes") {
            const key = [
              subjectBatchId,
              event.date,
              event.time,
              event.repeatsUntil,
              event.room,
              event.excludedDates?.join(","),
              facultyName,
            ].join("/");
            if (teachingSlots.has(key)) continue;
            teachingSlots.add(key);
            agenda.push({
              ...event,
              course: { subjectCode, subjectName, subjectBatchId, facultyName },
              scope: [a.branch, subjectBatchId, facultyName]
                .filter(Boolean)
                .join(" · "),
              href: undefined,
            });
            continue;
          }
          agenda.push({
            ...event,
            course: { subjectCode, subjectName, subjectBatchId, facultyName },
            scope: a.branch + " · Semester " + person.semester + " · " + id,
            href,
            note: undefined,
            assignmentTarget: undefined,
          });
        }
        includedPeriods = true;
      }
      const lines: Line[] = [];
      const summary: [string, string][] = [];
      if (finance)
        summary.push([
          "Outstanding fees",
          data.ledgers.length
            ? money(data.ledgers.reduce((total, l) => total + l.Pending, 0))
            : "Not assessed",
        ]);
      else {
        const present = enrolled.reduce((n, { c }) => n + c.attendedLecture, 0);
        const scheduled =
          present + enrolled.reduce((n, { c }) => n + c.absentLecture, 0);
        attended += present;
        sessions += scheduled;
        summary.push(
          [
            role === "faculty" ? "Assigned courses" : "Enrolled courses",
            String(enrolled.length),
          ],
          [
            "Attendance",
            scheduled
              ? ((100 * present) / scheduled).toFixed(1) +
                "% · " +
                present +
                " of " +
                scheduled
              : "No recorded sessions",
          ],
        );
        if (role !== "faculty" && data.result.released === "allowed")
          summary.push(["Published CGPA", String(data.result.cgpa)]);
      }
      profiles.push({
        summary,
        id,
        name: a.displayName,
        branch: a.branch,
        semester: person.semester,
        lines,
      });
      if (!self)
        search.push({
          kind: "Student",
          label: a.displayName + " · " + id,
          detail: a.branch,
          href,
        });
      function add(
        kind: string,
        label: string,
        detail: string,
        path: string,
        date?: string,
        meta: Pick<Line, "tags" | "fields" | "batch"> = {},
      ) {
        const line = {
          ...meta,
          kind,
          label,
          detail,
          href: self ? path : href + "&section=" + encodeURIComponent(kind),
          date,
        };
        lines.push(line);
        if (kind !== "Weekly")
          search.push({ ...line, label: self ? label : id + " · " + label });
      }
      if (registrar) {
        const link = log.find(
          (e) =>
            e.branch === s.branch &&
            e.kind === "matriculation" &&
            e.fields?.student === id,
        );
        const source = log.find(
          (e) => e.kind === "admission" && e.id === link?.target,
        );
        if (source)
          add(
            "Admission",
            source.fields!.code,
            source.fields!.programme,
            "/campus?area=Admissions",
          );
        for (const doc of data.certificates)
          add(
            "Document",
            "Bonafide certificate",
            doc.issued.slice(0, 10) + " · " + doc.id,
            "/campus?area=Registrar",
          );
      }
      if (self && data.room)
        add("Hostel", "Room allocation", data.room, "/campus?area=Hostel");
      if (self && data.transport)
        add(
          "Transport",
          "Active pass",
          data.transport,
          "/campus?area=Transport",
        );
      if (finance || self) {
        data.ledgers.forEach((l) => {
          const path =
            "/finance?tab=" + (/hostel/i.test(l.label) ? "hostel" : "academic");
          paid += l.transactions
            .filter((tx) => tx.status === "Settled")
            .reduce((n, tx) => n + tx.amount, 0);
          due += l.Pending;
          add(
            "Finance",
            l.label,
            money(l.StudentPaid) +
              " paid · " +
              money(l.Pending) +
              " outstanding",
            path,
            undefined,
            {
              fields: [
                money(l.StudentPaid),
                money(l.Pending),
                l.dates.at(-1) ?? "Not configured",
              ],
              tags: l.Pending > 0 ? ["Balance due"] : [],
            },
          );
          l.dates.forEach((date, index) =>
            add("Instalment", l.label, date, path, date, {
              fields: [
                String(index + 1),
                date,
                money(l.installments[`installmentAmt${index + 1}`] ?? null),
              ],
            }),
          );
          for (const tx of l.transactions) {
            if (tx.status === "Pending") {
              pending++;
              review.push({
                kind: "Payment",
                label: tx.id,
                detail: money(tx.amount) + " · " + tx.date + " · Pending",
                href:
                  "/operations/refunds?filter=Pending&q=" +
                  encodeURIComponent(tx.id),
              });
            }
            add(
              canPrint(tx) ? "Receipt" : "Payment",
              tx.id,
              tx.date + " · " + money(tx.amount) + " · " + tx.status,
              canPrint(tx) ? "/print/receipt/" + tx.id : path,
              undefined,
              {
                fields: [
                  tx.date,
                  money(tx.amount),
                  tx.status,
                  canPrint(tx) ? "Issued" : "Not issued",
                ],
                tags:
                  finance && tx.status === "Settled" && !tx.receipt
                    ? [tx.status, "Needs receipt"]
                    : [tx.status],
              },
            );
          }
        });
      }
      if (finance || controller || self) {
        const clearance = data.clearance;
        const verification = log
          .findLast((e) => e.kind === "clearance" && e.owner === id)
          ?.history.at(-1);
        if (clearance !== "Verified") {
          clearances++;
          review.push({
            kind: "Clearance",
            label: id + " · Exam fee",
            detail:
              clearance === "Unknown" && !verification
                ? "Awaiting Accounts verification"
                : clearance,
            href:
              (finance
                ? "/operations/clearance"
                : "/operations/eligibility?table=Exam+fee+clearance") +
              (finance ? "?" : "&") +
              "filter=Unverified&q=" +
              encodeURIComponent(id),
          });
        }
        if (controller)
          add(
            "Eligibility",
            "Regular hall ticket",
            data.ticketReasons.join(" · ") ||
              (data.ticket.released === "allowed"
                ? "Released"
                : "Awaiting release"),
            "/exams",
            undefined,
            {
              fields: [
                data.schedules
                  .flatMap((x) => x.registrations)
                  .find(([t]) => t === "Regular")?.[1] ?? "Unknown",
                clearance,
                data.minimum === undefined
                  ? "Unconfigured"
                  : data.ticketReasons.some(
                        (r) =>
                          r.includes("Minimum") ||
                          r.includes("Attendance not yet available"),
                      )
                    ? "Check attendance"
                    : "Check complete",
              ],
            },
          );
        add("Clearance", "Exam fee", clearance, "/exams?tab=form", undefined, {
          fields: [
            clearance === "Unknown" && !verification
              ? "Awaiting verification"
              : clearance,
            verification?.actor ?? "Accounts",
            verification?.at ?? "Never verified",
          ],
          tags: clearance === "Verified" ? ["Verified"] : ["Unverified"],
        });
      }
      if (!finance)
        for (const { c, i } of enrolled) {
          const batch = c.subjectBatchId,
            name = c.subjectName + " · " + batch;
          count++;
          if (!c.locked) open++;
          const recorded = c.attendedLecture + c.absentLecture;
          const below =
            recorded > 0 && c.attendedLecture * 100 < recorded * data.reference;
          const recordLink =
            href + "&section=Attendance&batch=" + encodeURIComponent(batch);
          if (below) {
            low++;
            affected.add(id);
          }
          if ((role === "hod" && below) || (role === "faculty" && !c.locked))
            attention.push({
              kind: "Attendance",
              label: name,
              detail:
                role === "hod"
                  ? c.attendedLecture +
                    " of " +
                    recorded +
                    " attended · " +
                    c.percentageOfLec +
                    "%"
                  : "Unlocked · " + c.notEntered + " unentered",
              href: recordLink,
            });
          const score = data.published.find((m) => m.batch === batch);
          if (score) marked++;
          if (role === "faculty") {
            const tasks = data.tasks.filter((task) => +task[1] === i);
            performance.push({
              id,
              name: a.displayName,
              batch,
              course: c.subjectName,
              attended: c.attendedLecture,
              recorded,
              submitted: tasks.filter((task) =>
                ["Submitted", "Graded"].includes(task[3]),
              ).length,
              assigned: tasks.length,
              exams: data.conducted.flatMap((e) =>
                e.batch === batch && e.score !== null
                  ? [(100 * e.score) / e.max]
                  : [],
              ),
              coursework: data.assignmentScores.flatMap((e) =>
                e.batch === batch && e.max > 0 ? [(100 * e.score) / e.max] : [],
              ),
              // Percentage of the term maximum, so terms with different schemes compare.
              internal:
                score && Number.isFinite(Number(score.score))
                  ? (100 * Number(score.score)) / schemeOf(log).internal
                  : null,
            });
          }
          if (!self) {
            const mark = log.findLast(
              (e) =>
                e.owner === id &&
                e.batch === batch &&
                e.kind === "marks" &&
                e.status === "Pending",
            );
            const state = score
              ? "Published"
              : mark
                ? (["Submitted", "Verified", "Ready to publish"][stage(mark)] ??
                  "Submitted")
                : "Not submitted";
            add("Progress", name, state, "/exams/marks", undefined, {
              batch,
              fields: [
                state,
                score
                  ? score.score === "Absent"
                    ? "Absent"
                    : score.score + " / " + schemeOf(log).internal
                  : mark && (role === "hod" || controller || role === "faculty")
                    ? mark.value === "Absent"
                      ? mark.value
                      : mark.value + " / " + schemeOf(log).internal
                    : "Not published",
                mark?.history[0].actor ?? "—",
                mark?.history.find((h) => h.action === "Verify marks")?.at ??
                  "—",
              ],
              tags: [state],
            });
          }
          add(
            "Course",
            name,
            c.subjectCode +
              " · " +
              c.facultyName +
              " · " +
              c.credits +
              " credits",
            courseUrl(batch, data.term),
            undefined,
            { batch, fields: [c.facultyName, c.credits, "Not recorded"] },
          );
          add(
            "Attendance",
            name,
            c.attendedLecture + c.absentLecture === 0
              ? "No sessions recorded"
              : c.attendedLecture +
                  " attended · " +
                  c.absentLecture +
                  " absent · " +
                  c.percentageOfLec +
                  "%" +
                  (below
                    ? " · Below " + data.reference + "% planning reference"
                    : ""),
            "/academics/attendance",
            undefined,
            {
              batch,
              fields: [
                recorded ? c.percentageOfLec + "%" : "Unknown",
                c.attendedLecture + " / " + recorded,
                String(c.notEntered),
                c.locked ? "Locked" : "Open",
                below ? "Below " + data.reference + "%" : "—",
              ],
              tags: [
                c.locked ? "Locked" : "Open",
                ...(below ? ["Below reference"] : []),
              ],
            },
          );
          const [, date, time, room] = data.examDates[i];
          add("Exam", name, time + " · " + room, "/exams?tab=timetable", date, {
            batch,
            fields: [date || "Unscheduled", time, room],
          });
          if (score)
            add(
              "Marks",
              name,
              score.score === "Absent"
                ? "Absent · published"
                : score.score + " / " + schemeOf(log).internal + " published",
              "/exams",
            );
          if (controller) continue;
          data.week.forEach((day, d) =>
            day.forEach((x) => {
              if (x.course.subjectBatchId === batch)
                add(
                  "Weekly",
                  name,
                  x.time + " · " + x.room,
                  "/academics?tab=schedule",
                  days[d],
                );
            }),
          );
          for (const [date, b, detail] of data.extraClasses)
            if (b === batch)
              add("Class", name, detail, "/academics?tab=schedule", date);
          for (const [
            title,
            index,
            date,
            status,
            time,
            original = date,
          ] of data.tasks)
            if (+index === i)
              add(
                "Assignment",
                title,
                batch +
                  " · " +
                  (status === "Pending" &&
                  date < snapshot(0) &&
                  process.env.CAMPUS_XYZ_PASSWORDS === "true"
                    ? "Missing"
                    : status),
                "/academics?tab=assessment",
                self ? date : original,
                {
                  batch,
                  fields: [
                    batch,
                    [date, time].filter(Boolean).join(" "),
                    status === "Pending" &&
                    date < snapshot(0) &&
                    process.env.CAMPUS_XYZ_PASSWORDS === "true"
                      ? "Missing"
                      : status,
                  ],
                  tags: [status],
                },
              );
        }
      if (self) {
        data.notices.forEach(([title, office, date, body], index) =>
          search.push({
            kind: "Notice",
            label: title,
            detail: office + " · " + date + " · " + body,
            href: "/engagement/notices?filter=all&notice=" + index,
          }),
        );
        data.requests
          .filter((r) => r.kind === "document")
          .forEach((r) =>
            search.push({
              kind: "Document",
              label: r.name,
              detail: r.date + " · " + r.status,
              href: "/engagement?tab=documents",
            }),
          );
      }
    }
  if (self || role === "hod" || role === "faculty") {
    for (const area of areasFor(s, log))
      search.push({
        kind: "Service",
        label: area,
        detail: s.branch,
        href: "/campus?area=" + encodeURIComponent(area),
      });
  }
  for (const r of rows) {
    const line = {
      kind: catalog[r.kind]?.area ?? (r.request ? "Request" : "Activity"),
      label: r.title + " · " + r.label,
      detail: r.status + " · " + r.id,
      href: "/inbox?id=" + r.id,
      date: r.date,
    };
    search.push(line);
    if (
      r.date &&
      !r.released &&
      r.status === "Completed" &&
      [
        "event",
        "duty",
        "booking",
        "staffLeave",
        "drive",
        "loan",
        "outpass",
      ].includes(r.kind)
    )
      agenda.push({
        kind: "Notice",
        title: line.label,
        date: dayKey(r.date),
        note: r.value,
        href: line.href,
      });
  }
  const students = (n: number) => n + " student" + (n === 1 ? "" : "s");
  const context = students(profiles.length) + " · " + count + " enrolments";
  const ratio = sessions
    ? ((100 * attended) / sessions).toFixed(1) + "%"
    : "Unknown";
  const marks = () =>
    stat(
      "Internal marks published",
      marked + " of " + count,
      controller
        ? "/operations/publication?table=Marks+progress"
        : role === "hod"
          ? "/operations/assessments?table=Marks+progress"
          : "/exams/marks",
      "View publication status",
    );
  if (finance) {
    stat(
      "Collected",
      money(paid),
      "/operations/transactions?filter=Settled",
      "Settled transactions",
    );
    stat(
      "Outstanding",
      money(due),
      "/operations/fees?filter=Balance+due",
      "View positive balances",
    );
    stat(
      "Pending payments",
      pending,
      "/operations/refunds?filter=Pending",
      "Review reconciliation",
    );
  } else if (controller) {
    stat(
      "Unverified clearances",
      clearances,
      "/operations/eligibility?table=Exam+fee+clearance&filter=Unverified",
      "Review exam fees",
    );
    const registrations = rows.filter(
      (r) => r.kind === "registration" && r.action,
    ).length;
    const exam = agenda
      .filter(
        (e) =>
          e.course &&
          e.kind === "Exams" &&
          e.date >= dayKey(snapshot(s.activeTerm.id === "term-spring" ? 1 : 0)),
      )
      .sort(
        (a, b) => a.date - b.date || (a.time ?? "").localeCompare(b.time ?? ""),
      )[0];
    if (!registrations && exam)
      stat(
        "Next exam sitting",
        shortDay(new Date(exam.date).toISOString().slice(0, 10)),
        calendarUrl(exam.date, "Exams"),
        [exam.course?.subjectCode, exam.time, exam.room].join(" · "),
      );
    else
      stat(
        "Registrations for review",
        registrations,
        "/inbox?scope=Assigned&kind=registration",
        "Open registration queue",
      );
    marks();
  } else if (role === "hod" || role === "faculty") {
    if (role === "hod" && reference)
      stat(
        "Below " + reference + "% reference",
        low + " course record" + (low === 1 ? "" : "s"),
        "/operations/attendance?filter=Below+reference",
        students(affected.size) + " · View records",
      );
    stat(
      "Unlocked course records",
      open,
      "/operations/attendance?filter=Open",
      "View open registers",
    );
    if (role === "faculty")
      stat(
        "Recorded attendance",
        ratio,
        "/operations/attendance",
        attended + " / " + sessions + " sessions",
      );
    marks();
  }
  if (!self)
    for (const branch of new Set(profiles.map((p) => p.branch)))
      search.push({
        kind: "Department",
        label: branch,
        detail: "Student records",
        href: "/students?department=" + encodeURIComponent(branch),
      });
  return {
    profiles,
    performance,
    agenda,
    stats,
    search,
    rows,
    attention,
    blockedCases,
    unassignedDuties,
    review,
    context,
    ratio,
    reference,
  };
}
export type Overview = ReturnType<typeof overview>;
