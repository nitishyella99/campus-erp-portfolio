import { isGrievance } from "./workflow-time";
import { businessTime, reviewDeadline, overdue } from "./workflow-time";
import { periodLocked, officeLedger } from "./office-ledger";
import { isDemo } from "./mode";
import "server-only";
import { catalog, holdsOffice } from "./catalog";
import {
  teachingSessions,
  canRead,
  access,
  checkApproval,
  createRecord,
  releaseAction,
  hostelRoster,
} from "./campus";
import { docs } from "@/student/documents";
import { ScheduleError, checkSlot } from "./schedule";
import { randomUUID } from "node:crypto";
import { parseScheme, schemeOf, validScore } from "@/lib/mark-scheme";
import { directory } from "./accounts";
import { persona, teachingSession, type Session } from "./session.service";
import { studentRecords } from "./student-records";
import { assigned, responsible, rules, duties, type Domain } from "./duties";
import {
  stage,
  assignmentMax,
  readRegister,
  commit,
  accountEnabled,
  type Entry,
  type SubmissionFile,
} from "./register";
import { academicEvents, eventsBetween, day } from "@/student/calendar";
import { money, days, snapshot, dayKey } from "@/student/data";
import {
  navigation,
  routeTitles,
  permission,
  type Route,
} from "@/config/navigation";

type Target = {
  section?: string;
  recipients?: number;
  sitting?: string;
  sittingDate?: string;
  venue?: string;
  payments?: { id: string; label: string }[];
  absenceDates?: { date: string; slot?: string }[];
  attendance?: { attended: number; recorded: number; reference: number };
  id: string;
  owner: string;
  branch: string;
  semester: number;
  batch: string;
  label: string;
};
type Info = [string, string, string];
export function roster(s: Session, log: Entry[]) {
  const targets: Record<string, Target[]> = {};
  const info: Record<string, Info[]> = {
    academics: [],
    finance: [],
    exams: [],
    administration: [],
    engagement: [],
  };
  const role = s.role;
  if (role === "office") return { targets, info };
  function add(
    scope: string,
    person: Pick<Session, "userId" | "branch" | "semester">,
    batch: string,
    label: string,
    key = batch,
    context?: Pick<Target, "absenceDates" | "attendance" | "payments">,
  ) {
    (targets[scope] ??= []).push({
      ...context,
      id: [person.userId, key].join("/"),
      owner: person.userId,
      branch: person.branch,
      semester: person.semester,
      batch,
      label,
    });
  }
  if (role === "system_admin") {
    add("system", s, "", "Institution");
    for (const a of directory(log)) {
      const label =
        (isDemo ? "" : a.displayName + " · ") +
        a.userId +
        " · " +
        a.role.replaceAll("_", " ");
      info.administration.push([
        label,
        a.branch,
        accountEnabled(a.userId) ? "Enabled" : "Disabled",
      ]);
      if (a.userId !== s.userId)
        add("account", { ...a, semester: 0 }, "", label);
      if (a.role === "faculty" || a.role === "hod")
        for (const duty of duties) {
          const state =
            log.findLast(
              (e) =>
                e.kind === "delegation" &&
                e.owner === a.userId &&
                e.batch === duty,
            )?.value ?? "Unassigned";
          add(
            "delegate",
            { ...a, semester: 0 },
            duty,
            label + " · " + duty.replaceAll("_", " ") + " · " + state,
          );
        }
    }
    return { targets, info };
  }
  for (const a of directory(log)) {
    if (
      a.role !== "student" ||
      (role === "student" && a.userId !== s.userId) ||
      (["hod", "faculty"].includes(role) &&
        a.branch !== s.branch &&
        !(role === "faculty" && s.branch === "SOE"))
    )
      continue;
    const person = persona(a, s.activeTerm),
      data = studentRecords(person, log);
    if (
      role === "faculty" &&
      !data.courses.some((c) => assigned(s, a.branch, c.subjectBatchId, log))
    )
      continue;
    const prefix =
      role === "student"
        ? ""
        : (isDemo ? "" : a.displayName + " · ") + a.userId + " · ";
    add(
      "student",
      person,
      "",
      (isDemo ? "" : a.displayName + " · ") +
        a.userId +
        " · " +
        a.branch +
        " · Sem " +
        person.semester,
    );
    if (
      role === "student" &&
      (data.marksComplete || data.result.released === "allowed")
    )
      add(
        "publishedTerm",
        person,
        data.ticketId,
        s.activeTerm.name + " · Semester " + person.semester,
      );
    if (role === "student")
      for (const o of data.offers)
        if (!o.reason)
          add(
            "offer",
            person,
            o.batch,
            [o.name, o.batch, o.credits + " credits", o.date, o.slot].join(
              " · ",
            ),
            o.id,
          );
    if (role === "exam_controller") {
      if (!data.ticketReasons.length)
        add(
          "eligible",
          person,
          data.ticketId,
          prefix + "Regular exam · " + data.ticketId,
        );
      info.exams.push([
        prefix + "Regular hall ticket",
        data.ticketReasons.join(" · ") || "Checks passed",
        data.ticket.released === "allowed" ? "Released" : "Not released",
      ]);
    }
    if (role === "accounts_officer" || role === "exam_controller") {
      const clearance = data.clearance;
      info[role === "accounts_officer" ? "exams" : "finance"].push([
        isDemo ? a.userId : a.displayName + " · " + a.userId,
        a.branch + " · Sem " + person.semester,
        clearance,
      ]);
    }
    if (role === "accounts_officer" || role === "student") {
      for (const l of data.ledgers) {
        add("ledger", person, l.label, prefix + l.label, l.label, {
          payments: l.transactions
            .filter((t) => t.status === "Settled")
            .map((t) => ({
              id: t.id,
              label:
                (t.receiptId ?? t.reference ?? t.id) + " · " + money(t.amount),
            })),
        });
        l.dates.forEach((date, i) =>
          add(
            "installment",
            person,
            l.label + "/" + i,
            prefix + l.label + " · Instalment " + (i + 1) + " · " + date,
          ),
        );
        info.finance.push([
          prefix + l.label,
          money(l.StudentPaid) + " paid",
          money(l.Pending) + " due",
        ]);
        for (const tx of l.transactions) {
          const label =
            prefix + l.label + " · " + tx.id + " · " + money(tx.amount);
          if (tx.status === "Pending") add("transaction", person, tx.id, label);
          if (tx.status === "Settled" && !tx.receipt)
            add("receipt", person, tx.id, label);
          if (role === "accounts_officer")
            info.finance.push([
              tx.id,
              tx.channel + " · " + money(tx.amount),
              tx.status + (tx.receipt ? " · Receipt issued" : ""),
            ]);
        }
      }
    }
    if (role === "accounts_officer") continue;
    if (role === "student")
      data.schedules.forEach((schedule, index) => {
        for (const [track, ids] of Object.entries(schedule.record.subjects)) {
          if (ids?.length)
            add(
              "examForm",
              person,
              index + "/" + track,
              schedule.name +
                " · " +
                track +
                " · " +
                ids.map((i) => data.courses[i].subjectBatchId).join(", "),
            );
        }
      });
    data.courses.forEach((c, i) => {
      const b = c.subjectBatchId;
      if (role === "faculty" && !assigned(s, a.branch, b, log)) return;
      const label = prefix + c.subjectName + " · " + b;
      add("course", person, b, label);
      if (role === "student" && data.termMarks[i]?.endTerm != null)
        add("resultCourse", person, b, label);
      if (c.absentLecture > 0 && role === "student") {
        // Demo totals include imported absences without a dated register.
        if (isDemo) add("absence", person, b, label);
        else {
          const target = person.userId + "/" + b;
          const entries = log.filter((e) => e.target === target);
          const claimed = entries.filter(
            (e) =>
              e.kind === "correction" &&
              !["Rejected", "Withdrawn"].includes(e.status),
          );
          const absenceDates = entries
            .filter(
              (e) =>
                e.kind === "attendance" &&
                e.value === "Absent" &&
                !claimed.some(
                  (x) =>
                    x.date === e.date &&
                    (!x.fields?.sessionSlot ||
                      x.fields.sessionSlot === e.fields?.sessionSlot),
                ),
            )
            .map((e) => ({ date: e.date!, slot: e.fields?.sessionSlot }))
            .sort((a, b) => b.date.localeCompare(a.date));
          if (absenceDates.length)
            add("absence", person, b, label, b, { absenceDates });
        }
      }
      if (!c.locked && c.notEntered > 0)
        add("open", person, b, label, b, {
          attendance: {
            attended: c.attendedLecture,
            recorded: c.attendedLecture + c.absentLecture,
            reference: data.reference,
          },
        });
      for (const [name, index, due, , , original = due] of data.tasks)
        if (Number(index) === i)
          add(
            "assignment",
            person,
            b,
            label + " · " + name + " · " + due,
            [b, name, original].join("/"),
          );
      if (role !== "student") {
        info.academics.push([
          label,
          c.subjectCode + " · " + c.credits + " credits",
          c.attendedLecture + c.absentLecture
            ? c.percentageOfLec + "%" + (c.locked ? " · Locked" : "")
            : "No sessions",
        ]);
        info.exams.push([
          label,
          data.examDates[i].slice(1).join(" · "),
          role === "exam_controller" ? "Exam schedule" : "Timetable",
        ]);
        if (role !== "exam_controller")
          data.week.forEach((day, d) =>
            day.forEach((x) => {
              if (x.course.subjectBatchId === b)
                info.academics.push([days[d] + " · " + b, x.time, x.room]);
            }),
          );
      }
    });
  }
  return { targets, info };
}
function choices(s: Session, log: Entry[], targets: Record<string, Target[]>) {
  return Object.entries(rules).flatMap(([kind, r]) => {
    if (
      (s.activeTerm.id === "setup" && r.domain !== "administration") ||
      ["charge", "payment", "examFee", "campusEvent", "holiday"].includes(
        kind,
      ) ||
      (!isDemo && ["account", "provision"].includes(kind)) ||
      kind === "noDues" ||
      kind === "classChange" ||
      kind === "examMark" ||
      kind === "assignmentGrade" ||
      Object.hasOwn(catalog, kind) ||
      s.role !== r.creator ||
      !permission(s.role, ("/" + r.domain) as Route).allowed
    )
      return [];
    const options =
      !isDemo && (kind === "join" || kind === "register")
        ? log
            .filter(
              (e) =>
                (e.kind === "campusEvent" ||
                  (e.kind === "event" &&
                    e.branch === s.branch &&
                    e.status === "Completed")) &&
                (e.fields?.category === "Club") === (kind === "join") &&
                (kind === "join" || e.date >= businessTime().slice(0, 10)),
            )
            .map((e) => e.value)
        : r.options;
    if (options && !options.length && !["allocation", "offer"].includes(kind))
      return [];
    const scope =
      !isDemo && ["revaluation", "supplementary"].includes(kind)
        ? "resultCourse"
        : kind === "attendance"
          ? "open"
          : kind === "correction"
            ? "absence"
            : r.scope;
    let list = (targets[scope] ?? []).filter(
      (t) =>
        !r.single ||
        r.dated ||
        !log.some(
          (e) =>
            (e.kind === kind ||
              (kind === "submission" && e.kind === "assignmentGrade")) &&
            e.target === t.id &&
            e.status !== "Rejected" &&
            e.status !== "Withdrawn",
        ),
    );
    const pilot = process.env.CAMPUS_XYZ_PASSWORDS === "true";
    if (kind === "extension" || (pilot && kind === "submission")) {
      // Live institutions review extensions; the fixed demo register does not.
      if (isDemo && !pilot) return [];
      list = list.filter((t) => {
        const task = log.find(
          (e) =>
            e.kind === "assignment" &&
            [e.owner, e.batch, e.value, e.date].join("/") === t.id,
        );
        if (!task) return false;
        if (kind === "submission")
          return (
            (task.fields?.deadline ?? task.date).slice(0, 10) >= snapshot(0)
          );
        return !log.some(
          (e) =>
            e.target === t.id &&
            ((e.kind === "extension" && e.status === "Pending") ||
              (["submission", "assignmentGrade"].includes(e.kind) &&
                ["Pending", "Completed"].includes(e.status))),
        );
      });
    }
    // Live institutions choose an invigilator per sitting, like the pilot.
    const sittings = pilot || !isDemo;
    const staff =
      sittings && kind === "duty"
        ? directory(log).filter(
            (a) => a.role === "faculty" && accountEnabled(a.userId),
          )
        : [];
    if (
      (pilot && ["schedule", "timetable", "duty"].includes(kind)) ||
      (sittings && kind === "duty")
    ) {
      list = list.flatMap((t) => {
        const enrolled = log.find(
          (e) =>
            e.kind === "enrol" && e.owner === t.owner && e.batch === t.batch,
        );
        const section = enrolled?.fields?.section;
        const sitting =
          kind === "duty"
            ? log.findLast(
                (e) =>
                  e.kind === "schedule" &&
                  e.owner === t.owner &&
                  e.batch === t.batch &&
                  e.status === "Completed",
              )
            : undefined;
        if (kind === "duty" && (!sitting || sitting.date < snapshot(0)))
          return [];
        const recipients = section
          ? log.filter(
              (e) =>
                e.kind === "enrol" &&
                e.batch === t.batch &&
                e.fields?.section === section,
            ).length
          : 1;
        return [
          {
            ...t,
            section,
            recipients,
            sitting: sitting?.id,
            sittingDate: sitting?.date,
            venue: sitting?.value,
            label: [
              t.batch,
              enrolled?.offer?.name,
              section || t.owner,
              sitting?.date,
              sitting?.value,
            ]
              .filter(Boolean)
              .join(" · "),
          },
        ];
      });
    }
    if (!list.length) return [];
    return [
      {
        kind,
        domain: r.domain,
        title: r.title,
        field: staff.length
          ? "Invigilator"
          : r.score
            ? r.field + " out of " + schemeOf(log).internal
            : r.field,
        max: r.score ? schemeOf(log).internal : undefined,
        staffNames: Object.fromEntries(
          staff.map((a) => [a.userId, a.displayName]),
        ),
        halls:
          pilot && kind === "schedule"
            ? log
                .filter(
                  (e) => e.kind === "facility" && e.status === "Completed",
                )
                .map((e) => ({
                  code: e.fields!.code,
                  capacity: e.fields!.capacity,
                }))
            : [],
        request: r.steps.length > 0,
        options: staff.length
          ? staff.map((a) => a.userId)
          : kind === "allocation" || kind === "offer"
            ? directory(log)
                .filter(
                  (a) =>
                    (a.role === "faculty" || a.role === "hod") &&
                    a.branch === s.branch &&
                    accountEnabled(a.userId),
                )
                .map((a) => a.userId)
            : options,
        electiveCatalog: pilot && kind === "offer",
        dated: r.dated,
        score: r.score,
        list,
      },
    ];
  });
}
// The two XYZ department heads teach under separate profiles. A decision
// made by either profile disqualifies the other from reviewing it.
function reviewer(e: Entry, log: Entry[]) {
  const step = rules[e.kind]?.steps[stage(e)];
  if (process.env.CAMPUS_XYZ_PASSWORDS !== "true" || step?.[0] !== "hod")
    return step;
  const staff = directory(log);
  const heads = new Set(
    staff
      .filter((a) => a.role === "hod" && a.branch === e.branch)
      .map((a) => a.email),
  );
  const conflict = staff.some(
    (a) => heads.has(a.email) && e.history.some((h) => h.actor === a.userId),
  );
  return conflict || (!heads.size && e.kind === "staffLeave")
    ? (["dean", step[1]] as const)
    : step;
}
function reviewStep(s: Session, e: Entry, log: Entry[]) {
  if (e.status !== "Pending") return;
  if (!isDemo) {
    const accounts = directory(log);
    const email = accounts.find((a) => a.userId === s.userId)?.email;
    const peers = new Set(
      accounts.filter((a) => a.email === email).map((a) => a.userId),
    );
    const evidence =
      e.kind === "admission" &&
      stage(e) === 1 &&
      e.history[0].actor === s.userId;
    if (
      !evidence &&
      (peers.has(e.history[0].actor) ||
        e.history.some(
          (h) =>
            peers.has(h.actor) &&
            (h.role !== s.role || h.action === "Recommend procurement"),
        ))
    )
      return;
    if (evidence)
      return responsible(s, e, "admissions_officer", log)
        ? "Record acceptance evidence"
        : undefined;
  }
  if (
    catalog[e.kind] &&
    e.history[0].actor === s.userId &&
    catalog[e.kind].author === "faculty"
  )
    return;
  // Switching workspaces cannot authorize one's own submission or verification.
  if (
    s.role === "hod" &&
    (e.history[0].actor === s.userId ||
      e.history.some(
        (h) => h.actor === s.userId && h.action === "Verify absence",
      ))
  )
    return;
  const step = reviewer(e, log);
  if (e.status === "Pending" && step && responsible(s, e, step[0], log))
    return step[1];
}
// An assignment narrows current authority. A disabled or revoked reviewer
// returns the pending step to the original group.
function assignee(s: Session, e: Entry, log: Entry[]) {
  if (!e.assignedTo || e.status !== "Pending") return;
  const account = directory(log).find((a) => a.userId === e.assignedTo);
  if (!account || !accountEnabled(account.userId)) return;
  const target = persona(account, s.activeTerm);
  if (reviewStep(target, e, log) && visible(target, e, log))
    return account.userId;
}
function next(s: Session, e: Entry, log: Entry[]) {
  const action = reviewStep(s, e, log);
  if (!action || e.needsReply) return;
  const reviewer = assignee(s, e, log);
  if (!reviewer || reviewer === s.userId) return action;
}
export function reviewerCoverage(s: Session, log: Entry[]) {
  if (s.role !== "system_admin") return [];
  const staff = directory(log)
    .filter((a) => a.role !== "student" && accountEnabled(a.userId))
    .map((a) => persona(a, s.activeTerm));
  return duties
    .map((duty) => {
      const owners = staff.filter(
        (a) =>
          holdsOffice(a, duty) ||
          log.findLast(
            (e) =>
              e.kind === "delegation" &&
              e.owner === a.userId &&
              e.batch === duty,
          )?.value === "Assigned",
      );
      const waiting = log.filter(
        (e) =>
          e.status === "Pending" &&
          !e.needsReply &&
          rules[e.kind]?.steps[stage(e)]?.[0] === duty,
      );
      const blocked = waiting.filter(
        (e) => !staff.some((a) => visible(a, e, log) && next(a, e, log)),
      );
      return {
        duty: duty.replaceAll("_", " "),
        owners: owners.map((a) => a.userId),
        waiting: waiting.length,
        blocked: blocked.map((e) => e.id.slice(0, 8)),
      };
    })
    .sort(
      (a, b) => b.blocked.length - a.blocked.length || b.waiting - a.waiting,
    );
}
function alternatives(s: Session, e: Entry, log: Entry[]) {
  return directory(log).flatMap((a) => {
    if (
      a.userId === s.userId ||
      a.role === "student" ||
      a.userId === e.history[0].actor
    )
      return [];
    const target = persona(a, s.activeTerm);
    return reviewStep(target, e, log) &&
      visible(target, e, log) &&
      accountEnabled(a.userId)
      ? [a.userId]
      : [];
  });
}
export function visible(s: Session, e: Entry, log: Entry[]) {
  if (
    s.role === "office" &&
    s.branch === "dean" &&
    e.status === "Pending" &&
    reviewer(e, log)?.[0] === "dean"
  )
    return true;
  if (e.kind === "duty" && e.fields?.invigilator)
    return (
      s.role === "exam_controller" ||
      (s.role === "faculty" && s.userId === e.fields.invigilator)
    );
  if (catalog[e.kind]) return canRead(s, e, log);
  const r = rules[e.kind];
  if (s.role === "student")
    return (
      !r.private &&
      e.kind !== "delegation" &&
      e.kind !== "account" &&
      e.owner === s.userId &&
      e.branch === s.branch &&
      e.semester === s.semester &&
      (r.creator === "student" || e.status === "Completed")
    );
  if (
    e.history[0].actor === s.userId &&
    s.role === r.creator &&
    (s.role !== "faculty" || assigned(s, e.branch, e.batch, log))
  )
    return true;
  if (s.role === "exam_controller" && e.kind === "clearance") return true;
  if (
    [
      "duty",
      "timetable",
      "classChange",
      "resource",
      "assignment",
      "assignmentGrade",
      "progress",
      "attendance",
    ].includes(e.kind) &&
    assigned(s, e.branch, e.batch, log)
  )
    return true;
  if (s.role === "hod" && s.branch === e.branch && r.domain === "academics")
    return true;
  return r.steps.some(
    ([who], i) => i <= stage(e) && responsible(s, e, who, log),
  );
}
function mayComment(s: Session, e: Entry, log: Entry[]) {
  return (
    e.status === "Pending" &&
    [
      "serviceReview",
      "readiness",
      "grievance",
      "staffSupport",
      "Attendance",
      "Finance",
      "Leave",
      "Examination",
      "hostelComplaint",
      "hostelRepair",
      "repair",
      "service",
      "document",
    ].includes(e.kind) &&
    visible(s, e, log) &&
    (e.history[0].actor === s.userId || !!next(s, e, log))
  );
}
function domainOf(route: Route) {
  const root = route.split("/")[1];
  return (root === "settings" ? "administration" : root) as Domain;
}
const separateForms = [
  "leave",
  "document",
  "Attendance",
  "Finance",
  "Examination",
  "Leave",
];
export function actionLinks(s: Session) {
  const log = readRegister(s.activeTerm.id);
  return choices(s, log, roster(s, log).targets)
    .filter((f) => !separateForms.includes(f.kind))
    .map((f) => ({
      label: f.title,
      href: "/" + f.domain + "?tab=work&action=" + f.kind,
    }));
}
function accountDetails(s: Session, log: Entry[]) {
  return directory(log).map((a) => {
    const enabled = accountEnabled(a.userId);
    const pages = Object.keys(navigation[a.role])
      .filter(
        (k) =>
          permission(a.role, k as Route).allowed && !k.startsWith("/print/"),
      )
      .map((k) => routeTitles[k as Route]);
    const delegated = duties.filter(
      (d) =>
        log.findLast(
          (e) =>
            e.kind === "delegation" && e.owner === a.userId && e.batch === d,
        )?.value === "Assigned",
    );
    return [
      [enabled ? "Accessible pages" : "Pages if enabled", pages.join(", ")],
      [
        "Delegations · " + s.activeTerm.name,
        delegated.map((d) => d.replaceAll("_", " ")).join(", ") || "None",
      ],
      ["Term ends", s.activeTerm.endsOn],
      [
        "Access change",
        enabled
          ? "Disabling invalidates existing sessions and removes this account from review queues. Check coverage first."
          : "Enabling restores sign-in with this role and its current delegations.",
      ],
    ];
  });
}
export function workspace(s: Session, route: Route) {
  if (!permission(s.role, route).allowed) throw Error("Restricted route");
  const log = readRegister(s.activeTerm.id);
  const scheme = schemeOf(log);
  const { targets, info } =
    route === "/inbox" || route === "/notifications" || route === "/reports"
      ? { targets: {}, info: {} as Record<string, Info[]> }
      : roster(s, log);
  const domain = domainOf(route);
  const announcement =
    route === "/"
      ? log.findLast((e) => e.kind === "settings")?.value
      : undefined;
  if (route === "/" && s.role !== "student") {
    const main =
      s.role === "accounts_officer"
        ? "finance"
        : s.role === "system_admin"
          ? "administration"
          : s.role === "exam_controller"
            ? "exams"
            : "academics";
    info[domain] = info[main]
      .filter(
        ([a]) => main !== "academics" || !days.some((d) => a.startsWith(d)),
      )
      .slice(0, 4);
  }
  const focus: Partial<Record<Route, string[]>> = {
    "/academics/attendance": ["attendance", "correction"],
    "/exams/marks": ["marks", "examMark"],
    "/exams/results": ["marks", "examMark", "revaluation"],
  };
  const kinds = focus[route];
  const forms = choices(s, log, targets).filter(
    (f) =>
      (!kinds || kinds.includes(f.kind)) &&
      f.domain === domain &&
      !separateForms.includes(f.kind),
  );
  const hostel =
    route === "/inbox" || route === "/" ? hostelRoster(s, log) : undefined;
  const residents = new Map(hostel?.residents.map((r) => [r.id, r]));
  const rows = log
    .slice()
    .reverse()
    .flatMap((e) => {
      const r = rules[e.kind],
        action = next(s, e, log);
      if (kinds && !kinds.includes(e.kind)) return [];
      if (
        route === "/notifications" &&
        process.env.CAMPUS_XYZ_PASSWORDS === "true" &&
        e.history.at(-1)?.actor === s.userId &&
        !action
      )
        return [];
      const own = visible(s, e, log);
      const confidential = isGrievance(e.kind);
      if (
        confidential &&
        e.status === "Pending" &&
        s.role !== "student" &&
        !action &&
        e.assignedTo &&
        assignee(s, e, log) !== undefined &&
        e.assignedTo !== s.userId
      )
        return [];
      if (
        catalog[e.kind] &&
        !["/inbox", "/notifications", "/reports", "/"].includes(route)
      )
        return [];
      if (
        catalog[e.kind] &&
        !r.steps.length &&
        route === "/notifications" &&
        ![
          "bulletin",
          "evidenceRequest",
          "attendanceFollowUp",
          "messMenu",
          "hostelNotice",
          "routeNotice",
          "resourceLink",
          "drillPlan",
          "interview",
          "feeReminder",
          "leaveBalance",
        ].includes(e.kind)
      )
        return [];
      if (
        route === "/inbox" &&
        s.role === "student" &&
        e.kind === "campusNotice"
      )
        return [];
      if (route === "/inbox" || route === "/notifications") {
        if (!own) return [];
      } else if (route === "/reports") {
        if (s.role !== "system_admin" && !own) return [];
      } else if (
        !own ||
        (route === "/"
          ? s.role !== "student" && !action
          : r.domain !== domain &&
            !(
              e.kind === "clearance" &&
              domain === "exams" &&
              s.role === "accounts_officer"
            ))
      )
        return [];
      const audit = route === "/reports";
      const instructor =
        !audit && e.kind === "staffLeave" && e.fields?.start && e.fields.end
          ? directory(log).find(
              (a) =>
                (a.role === "faculty" || a.role === "hod") &&
                a.userId === e.owner &&
                a.branch === s.branch,
            )
          : undefined;
      const history = e.history.filter(
        (h) => !audit || s.role !== "faculty" || h.actor === s.userId,
      );
      if (!history.length) return [];
      const assignment =
        !audit && e.kind === "submission"
          ? log.find(
              (a) =>
                a.kind === "assignment" &&
                [a.owner, a.batch, a.value, a.date].join("/") === e.target,
            )
          : undefined;
      return [
        {
          id: e.id,
          requiresOffer:
            action === "Record offer" &&
            process.env.CAMPUS_XYZ_PASSWORDS === "true",
          digestBatch:
            route === "/notifications" && e.kind === "attendance"
              ? e.batch
              : undefined,
          assignmentTitle: assignment?.value,
          assignmentDeadline:
            assignment?.fields?.deadline?.slice(0, 16).replace("T", " ") ||
            assignment?.date,
          missingAttachment:
            !audit &&
            e.kind === "submission" &&
            e.fields?.attachment === "missing" &&
            !e.fields.pdf,
          maxMarks:
            e.kind === "assignment"
              ? Number(e.fields?.maxMarks ?? 100)
              : e.kind === "submission"
                ? assignmentMax(log, e.target)
                : e.kind === "examMark"
                  ? Number(e.fields?.maxMarks ?? scheme.final)
                  : e.kind === "marks"
                    ? scheme.internal
                    : undefined,
          coverage:
            !audit && e.kind === "progress" ? e.fields?.coverage : undefined,
          lesson:
            !audit && e.kind === "progress" ? e.fields?.lesson : undefined,
          rubric: audit
            ? undefined
            : e.kind === "assignment"
              ? e.fields?.rubric
              : e.kind === "submission"
                ? assignment?.fields?.rubric
                : undefined,
          courseBatch:
            s.role === "faculty" ||
            (action === "Publish marks" && s.role === "office")
              ? e.batch
              : undefined,
          studentId: s.role === "faculty" && e.batch ? e.owner : undefined,
          pdf: !audit && e.kind === "submission" ? e.fields?.pdf : undefined,
          kind: e.kind,
          outcome:
            r.steps.length > 0 && e.status === "Completed"
              ? e.history.at(-1)?.action
              : undefined,
          comment: !audit && !e.needsReply && mayComment(s, e, log),
          needsReply: e.status === "Pending" && !!e.needsReply,
          reply:
            !audit &&
            e.status === "Pending" &&
            !!e.needsReply &&
            e.history[0].actor === s.userId,
          reassigned: e.history.some((h) => h.action === "Reassign"),
          candidates: !audit && action ? alternatives(s, e, log) : [],
          withdraw:
            !audit &&
            e.status === "Pending" &&
            s.role === "student" &&
            e.history[0].actor === s.userId,
          request: r.steps.length > 0,
          mine: e.history[0].actor === s.userId,
          requester:
            audit || isGrievance(e.kind)
              ? undefined
              : s.role === "student"
                ? r.creator.replaceAll("_", " ")
                : e.history[0].actor,
          department: confidential ? "Confidential" : e.branch,
          reviewer:
            e.status === "Pending"
              ? ((!audit && s.role !== "student"
                  ? assignee(s, e, log)
                  : undefined) ?? reviewer(e, log)?.[0].replaceAll("_", " "))
              : undefined,
          overdue: overdue(e, businessTime()),
          due: reviewDeadline(e)?.slice(0, 10),
          dueTime: reviewDeadline(e)?.includes("T")
            ? reviewDeadline(e)
            : undefined,
          sessionSlot: e.fields?.sessionSlot,
          bulk: !audit && !!action && bulkKinds.includes(e.kind),
          submitted: e.history[0].at,
          updated: e.history.at(-1)!.at,
          priority: e.priority ?? "Normal",
          revision: e.history.length,
          title:
            (!audit || s.role === "system_admin") &&
            ["join", "register"].includes(e.kind)
              ? e.value
              : r.title,
          domain: catalog[e.kind]?.area ?? r.domain,
          label: isGrievance(e.kind)
            ? "Confidential case " + e.id.slice(0, 8)
            : hostel && e.kind === "outpass"
              ? [
                  hostel.names[e.owner],
                  e.owner,
                  residents.get(e.owner)?.room ?? "No room assigned",
                  e.fields!.start + " – " + e.fields!.end,
                  e.released ? "Returned" : "",
                ]
                  .filter(Boolean)
                  .join(" · ")
              : audit
                ? [e.owner, e.batch].filter(Boolean).join(" · ") ||
                  e.id.slice(0, 8)
                : e.kind === "provision"
                  ? "staff-" + e.id.slice(0, 12) + " · " + e.value
                  : r.creator === "student" &&
                      s.role !== "student" &&
                      !e.label.split(" · ").includes(e.owner)
                    ? e.owner + " · " + e.label
                    : [...new Set(e.label.split(" · "))].join(" · "),
          released: e.released,
          date: e.date,
          status: e.status,
          value: audit || isGrievance(e.kind) ? "" : e.value,
          confidentialDetail:
            confidential && route === "/inbox" && own
              ? [e.fields?.category, e.value].filter(Boolean).join(" · ")
              : undefined,
          affected: instructor
            ? teachingSessions(
                teachingSession(persona(instructor, s.activeTerm)),
                log,
                e.fields!.start,
                e.fields!.end,
              )
            : undefined,
          action: audit ? undefined : action,
          history: history.map((h) =>
            [
              h.at.slice(0, 16).replace("T", " ") + " UTC",
              s.role === "student" || isGrievance(e.kind)
                ? h.role.replaceAll("_", " ")
                : h.actor,
              h.action,
              audit ||
              (isGrievance(e.kind) && route !== "/inbox") ||
              (s.role === "student" &&
                (e.kind === "marks" || h.action === "Reassign"))
                ? ""
                : h.note,
            ]
              .filter(Boolean)
              .join(" · "),
          ),
        },
      ];
    });
  if (
    route === "/notifications" &&
    process.env.CAMPUS_XYZ_PASSWORDS === "true"
  ) {
    const grouped = new Map<string, typeof rows>();
    for (const r of rows) {
      if (!r.digestBatch || r.action) continue;
      const id = JSON.stringify([r.department, r.date, r.digestBatch]);
      const group = grouped.get(id) ?? [];
      group.push(r);
      grouped.set(id, group);
    }
    const hide = new Set<string>();
    for (const batch of grouped.values()) {
      if (batch.length < 2) continue;
      const [latest, ...rest] = batch;
      latest.history = batch.map((r) =>
        [r.sessionSlot, r.label, r.value].filter(Boolean).join(" · "),
      );
      latest.label = latest.digestBatch + " · " + latest.date;
      latest.value = batch.length + " attendance entries";
      latest.title = "Attendance summary";
      latest.sessionSlot = undefined;
      rest.forEach((r) => hide.add(r.id));
    }
    return {
      domain,
      announcement,
      forms,
      rows: rows.filter((r) => !hide.has(r.id)),
      accountDetails: undefined,
      info: [],
    };
  }
  if (route === "/reports") {
    info.reports = Object.entries(Object.groupBy(rows, (r) => r.domain)).map(
      ([area, list]) => [
        area,
        (list ?? []).length + " records",
        (list ?? []).filter((r) => r.status === "Pending").length + " pending",
      ],
    );
  }
  return {
    domain,
    announcement,
    forms,
    rows: route === "/" && s.role === "student" ? rows.slice(0, 4) : rows,
    accountDetails:
      route === "/administration" && s.role === "system_admin"
        ? accountDetails(s, log)
        : undefined,
    info:
      kinds && route !== "/academics/attendance" ? [] : (info[domain] ?? []),
  };
}
export type Workspace = ReturnType<typeof workspace>;
export const broadcastKinds = ["examNotice", "feeNotice", "announcement"];
const bulkKinds = [
  "marks",
  "examMark",
  "leave",
  "staffLeave",
  "event",
  "join",
  "register",
  "outpass",
];
function validateInvigilator(
  s: Session,
  log: Entry[],
  target: Target,
  date: string,
  id: string,
) {
  const staff = directory(log).find(
    (a) => a.role === "faculty" && a.userId === id && accountEnabled(id),
  );
  if (!staff || target.sittingDate !== date || !target.venue)
    throw new ScheduleError(
      "Select a scheduled sitting and an active invigilator.",
    );
  const [start, end] = target.venue.split(" · ")[0].split(" – ");
  const clash = (slot: string) => {
    const [a, b] = slot.split(" · ")[0].split(" – ");
    return !b || (a < end && start < b);
  };
  if (
    log.some(
      (e) =>
        e.kind === "duty" &&
        e.status === "Completed" &&
        e.date === date &&
        e.fields?.invigilator === id &&
        clash(e.value),
    ) ||
    teachingSessions(persona(staff, s.activeTerm), log, date, date).some((e) =>
      clash(e.time),
    )
  )
    throw new ScheduleError("This invigilator has an overlapping commitment.");
  return staff;
}
export function previewSlot(s: Session, input: Record<string, unknown>) {
  const log = readRegister(s.activeTerm.id);
  const { kind, date, value } = input;
  if (
    (kind !== "schedule" && kind !== "timetable" && kind !== "duty") ||
    typeof value !== "string" ||
    typeof date !== "string"
  )
    return false;
  const target = choices(s, log, roster(s, log).targets)
    .find((f) => f.kind === kind)
    ?.list.find((t) => t.id === input.target);
  if (!target) return false;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date ||
    date < s.activeTerm.startsOn ||
    date > s.activeTerm.endsOn
  )
    throw new ScheduleError("Choose a date in this term.");
  if (kind === "duty" && target.sitting) {
    validateInvigilator(s, log, target, date, value);
    return true;
  }
  if (kind === "duty") {
    const teachers = directory(log)
      .filter(
        (a) =>
          (a.role === "faculty" || a.role === "hod") &&
          accountEnabled(a.userId),
      )
      .map((a) => teachingSession(persona(a, s.activeTerm)))
      .filter((f) => assigned(f, target.branch, target.batch, log));
    if (!teachers.length)
      throw new ScheduleError(
        "No active instructor assignment found for this batch. Confirm teaching allocation before assigning duty.",
      );
    for (const teacher of teachers) {
      const commitments = log
        .filter(
          (e) =>
            e.kind === "duty" &&
            e.status === "Completed" &&
            e.date === date &&
            assigned(teacher, e.branch, e.batch, log),
        )
        .map((e) => e.value);
      const classes = teachingSessions(teacher, log, date, date).map(
        (e) => e.time,
      );
      if (commitments.length || classes.length)
        throw new ScheduleError(
          "Review same-day commitments for " +
            teacher.displayName +
            " · " +
            [...classes, ...commitments].join(", ") +
            ". Check times before assigning.",
        );
    }
    return true;
  }
  checkSlot(s, log, target, kind, date, value);
  return true;
}
export function submitWork(
  s: Session,
  input: Record<string, unknown>,
  files?: SubmissionFile[],
) {
  if (
    s.activeTerm.id === "setup" &&
    !(
      typeof input.kind === "string" &&
      rules[input.kind]?.domain === "administration"
    )
  )
    return;
  if (
    input.kind === "sandboxPayment" &&
    !files &&
    !input.id &&
    process.env.CAMPUS_XYZ_PASSWORDS === "true"
  ) {
    return commit(() => {
      if (
        s.role !== "student" ||
        !accountEnabled(s.userId) ||
        input.actor !== s.userId ||
        input.term !== s.activeTerm.id
      )
        return null;
      const log = readRegister(s.activeTerm.id);
      if (
        log.findLast(
          (e) => e.kind === "paymentPolicy" && e.status === "Completed",
        )?.value !== "Sandbox"
      )
        return null;
      if (periodLocked(log, businessTime().slice(0, 10)))
        throw new ScheduleError("The payment period is locked.");
      const account = studentRecords(s, log).ledgers.find(
        (l) => l.label === input.ledger,
      );
      if (
        !account ||
        account.Pending <= 0 ||
        account.Pending !== input.paise ||
        account.transactions.some((tx) => tx.status === "Pending")
      )
        throw new ScheduleError(
          "Your balance changed or a payment is pending. Refresh the ledger.",
        );
      const id = randomUUID(),
        reference = "SANDBOX-" + id.toUpperCase();
      const at = businessTime();
      const event = (action: string) => [
        { actor: s.userId, role: s.role, at, action, note: reference },
      ];
      const payment: Entry = {
        id,
        owner: s.userId,
        semester: s.semester,
        branch: s.branch,
        batch: account.label.split(" ")[0],
        term: s.activeTerm.id,
        date: at.slice(0, 10),
        value: String(account.Pending / 100),
        label: "Simulated online payment",
        kind: "payment",
        target: s.userId,
        fields: { reference, channel: "Online" },
        status: "Completed",
        history: event("Sandbox payment"),
      };
      return [
        payment,
        {
          ...payment,
          id: randomUUID(),
          kind: "reconcile",
          batch: id,
          value: reference,
          history: event("Sandbox confirmation"),
        },
        {
          ...payment,
          id: randomUUID(),
          kind: "receipt",
          batch: id,
          value: reference,
          fields: { receiptId: reference },
          history: event("Sandbox receipt"),
        },
      ];
    });
  }
  if (input.kind === "assignmentMarks" && !files) {
    const rows = input.rows;
    if (
      s.role !== "faculty" ||
      s.userId !== input.actor ||
      s.activeTerm.id !== input.term ||
      typeof input.assignment !== "string" ||
      !Array.isArray(rows) ||
      !rows.length ||
      rows.length > 200 ||
      new Set(rows.map((row) => row?.student)).size !== rows.length
    )
      return;
    let index = 0;
    return commit(() => {
      const row = rows[index++];
      if (
        typeof row?.student !== "string" ||
        !Number.isInteger(row.score) ||
        row.score < 0 ||
        !accountEnabled(s.userId)
      )
        return null;
      const log = readRegister(s.activeTerm.id);
      const key = row.student + "/" + input.assignment;
      const target = roster(s, log).targets.assignment?.find(
        (t) => t.id === key && t.owner === row.student,
      );
      if (
        !target ||
        row.score > assignmentMax(log, key) ||
        log.some((e) => e.kind === "assignmentGrade" && e.target === key)
      )
        return null;
      const submitted = log.findLast(
        (e) => e.kind === "submission" && e.target === key,
      );
      const value = String(row.score);
      if (submitted && ["Pending", "Completed"].includes(submitted.status)) {
        if (submitted.id !== row.submission) return null;
        return buildEntry(s, {
          actor: s.userId,
          term: s.activeTerm.id,
          id: submitted.id,
          revision: row.revision,
          action: "Grade submission",
          value,
        });
      }
      if (row.submission || row.revision !== 0) return null;
      return {
        ...target,
        id: randomUUID(),
        target: key,
        kind: "assignmentGrade",
        value,
        term: s.activeTerm.id,
        date: "",
        status: "Completed",
        history: [
          {
            actor: s.userId,
            role: s.role,
            at: businessTime(),
            action: "Offline assignment grade",
            note: value,
          },
        ],
      };
    }, rows.length);
  }
  if (files) {
    const submission =
      s.role === "student" &&
      input.kind === "submission" &&
      !input.batch &&
      files.length === 1;
    const materials = s.role === "faculty" && input.kind === "assignment";
    if ((!submission && !materials) || input.id || input.decisions) return;
  }
  if (input.decisions !== undefined) {
    const list = input.decisions;
    if (
      !Array.isArray(list) ||
      list.length < 2 ||
      list.length > 100 ||
      new Set(list.map((x) => x?.id)).size !== list.length ||
      typeof input.kind !== "string" ||
      !bulkKinds.includes(input.kind)
    )
      return;
    let index = 0;
    return commit(() => {
      const row = list[index++];
      if (!row || typeof row.id !== "string") return null;
      const item = readRegister(s.activeTerm.id).find((e) => e.id === row.id);
      if (
        !item ||
        item.kind !== input.kind ||
        typeof input.action !== "string" ||
        input.action !== next(s, item, readRegister(s.activeTerm.id))
      )
        return null;
      return buildEntry(s, {
        actor: input.actor,
        term: input.term,
        id: row.id,
        revision: row.revision,
        action: input.action,
        value: input.value,
      });
    }, list.length);
  }
  if (input.batch !== undefined) {
    const batch = input.batch;
    if (
      !Array.isArray(batch) ||
      !batch.length ||
      batch.length > 200 ||
      s.role !== "faculty" ||
      ![
        "attendance",
        "marks",
        "notice",
        "resource",
        "assignment",
        "progress",
      ].includes(String(input.kind)) ||
      new Set(batch.map((b) => b?.target)).size !== batch.length
    )
      return;
    let i = 0;
    return commit(
      () => {
        const row = batch[i++];
        const entry = buildEntry(s, {
          actor: input.actor,
          term: input.term,
          kind: input.kind,
          target: row?.target,
          date: input.date,
          value: row?.value,
          sessionSlot: input.sessionSlot,
          coverage: input.coverage,
          lesson: input.lesson,
          instructions: input.instructions,
          rubric: input.rubric,
          maxMarks: input.maxMarks,
        });
        if (!isDemo && entry?.kind === "assignment" && input.target === "all") {
          const log = readRegister(s.activeTerm.id);
          const roster = log.filter(
            (e) =>
              e.kind === "enrol" &&
              e.branch === entry.branch &&
              e.batch === entry.batch,
          );
          if (
            roster.length !== batch.length ||
            roster.some(
              (e) =>
                !batch.some(
                  (r) =>
                    r.target === e.owner + "/" + e.batch &&
                    r.value === row.value,
                ),
            )
          )
            return null;
          entry.fields = {
            ...entry.fields,
            wholeClass: "true",
            author: s.userId,
          };
        }
        return entry;
      },
      batch.length,
      files,
    );
  }
  // Office notices go to every student the author may address. Validate the
  // first copy fully, then reuse it for the rest of the same audience.
  if (
    !input.id &&
    !files &&
    input.target === "all" &&
    broadcastKinds.includes(String(input.kind))
  ) {
    return commit(() => {
      const log = readRegister(s.activeTerm.id);
      const list = choices(s, log, roster(s, log).targets).find(
        (f) => f.kind === input.kind,
      )?.list;
      if (!list?.length) return null;
      const first = buildEntry(s, { ...input, target: list[0].id });
      if (!first) return null;
      return list.map((t, i) =>
        i ? { ...first, ...t, id: randomUUID(), target: t.id } : first,
      );
    });
  }
  if (
    !isDemo &&
    !input.id &&
    !files &&
    (input.kind === "schedule" || input.kind === "timetable")
  ) {
    return commit(() => {
      const seed = buildEntry(s, input);
      if (!seed) return null;
      const log = readRegister(s.activeTerm.id);
      // A new sitting replaces the earlier one, so its invigilation ends too.
      const released = (rows: Entry[]) => {
        if (seed.kind !== "schedule") return rows;
        const replaced = new Set(
          log
            .filter(
              (e) =>
                e.kind === "schedule" &&
                e.status === "Completed" &&
                rows.some((r) => r.owner === e.owner && r.batch === e.batch),
            )
            .map((e) => e.id),
        );
        const duties = log.filter(
          (e) =>
            e.kind === "duty" &&
            e.status === "Completed" &&
            replaced.has(e.target),
        );
        for (const duty of duties) {
          duty.status = "Withdrawn";
          duty.history.push({
            ...seed.history[0],
            action: "Sitting rescheduled",
            note: seed.date + " · " + seed.value,
          });
        }
        return [...duties, ...rows];
      };
      const section = log.find(
        (e) =>
          e.kind === "enrol" &&
          e.owner === seed.owner &&
          e.batch === seed.batch,
      )?.fields?.section;
      if (!section) return released([seed]);
      const entries: Entry[] = [];
      for (const e of log.filter(
        (r) =>
          r.kind === "enrol" &&
          r.batch === seed.batch &&
          r.fields?.section === section,
      )) {
        const row =
          e.owner === seed.owner
            ? seed
            : buildEntry(s, { ...input, target: e.owner + "/" + e.batch });
        if (!row) return null;
        entries.push({ ...row, fields: { ...row.fields, section } });
      }
      return released(entries);
    });
  }
  return commit(
    () => {
      const item = buildEntry(s, input);
      if (!item || item.status !== "Completed") return item;
      if (!input.id && item.kind !== "enrolApplicant") return item;
      if (
        (item.kind.endsWith("Charge") ||
          [
            "enrolApplicant",
            "adjustmentRequest",
            "largeAdjustment",
            "concession",
            "refund",
          ].includes(item.kind)) &&
        periodLocked(
          readRegister(item.term),
          item.kind.endsWith("Charge") || item.kind === "enrolApplicant"
            ? item.fields!.day
            : businessTime().slice(0, 10),
        )
      )
        throw new ScheduleError("The posting period is locked.");
      if (item.kind === "extension") {
        const task = readRegister(item.term).find(
          (e) =>
            e.kind === "assignment" &&
            [e.owner, e.batch, e.value, e.date].join("/") === item.target,
        );
        const extended =
          task &&
          buildEntry(s, {
            ...input,
            id: task.id,
            revision: task.history.length,
            action: "Extend assignment",
            value: item.date,
          });
        if (!extended)
          throw new ScheduleError(
            "The deadline or submission changed. Review this request again.",
          );
        return [extended, item];
      }
      if (item.kind === "accommodation" && item.released) {
        const passes = readRegister(item.term).filter(
          (e) =>
            e.kind === "outpass" &&
            e.owner === item.owner &&
            !e.released &&
            ["Completed", "Pending"].includes(e.status),
        );
        for (const pass of passes) {
          pass.released = true;
          if (pass.status === "Pending") pass.status = "Withdrawn";
          pass.history.push({
            ...item.history.at(-1)!,
            action: "Closed at hostel checkout",
            note: "Residence ended",
          });
        }
        return [...passes, item];
      }
      if (item.kind.endsWith("Charge") || item.kind === "enrolApplicant") {
        const f = item.fields!;
        const student = directory(readRegister(item.term)).find(
          (p) => p.role === "student" && p.userId === f.student,
        );
        if (!student) throw new ScheduleError("Student account unavailable.");
        const category =
          item.kind === "enrolApplicant"
            ? "Academic"
            : item.kind === "hostelCharge"
              ? "Hostel"
              : item.kind === "transportCharge"
                ? "Transport"
                : "Library";
        const entry: Entry = {
          id: randomUUID(),
          kind: "charge",
          term: item.term,
          target: item.id,
          owner: student.userId,
          semester: persona(student, s.activeTerm).semester,
          branch: student.branch,
          batch: category,
          date: f.day,
          value: f.amount,
          fields: { reference: f.code ?? f.application },
          status: "Completed",
          label: category + " · " + (f.code ?? f.application),
          history: [
            {
              ...item.history.at(-1)!,
              action: "Post " + category + " assessment",
              note: f.code ?? f.application,
            },
          ],
        };
        return [entry, item];
      }
      if (
        item.kind === "refund" &&
        process.env.CAMPUS_XYZ_PASSWORDS === "true"
      ) {
        const log = readRegister(item.term);
        const student = directory(log).find(
          (a) => a.userId === item.owner && a.role === "student",
        );
        const f = item.fields;
        if (!student || !f?.amount || !f.payment)
          throw new ScheduleError(
            "A refund requires an amount and original payment.",
          );
        const ledger = studentRecords(
          persona(student, s.activeTerm),
          log,
        ).ledgers.find((l) => l.label === item.batch);
        const paid = ledger?.transactions.find(
          (t) => t.id === f.payment && t.status === "Settled",
        );
        const prior = log
          .filter(
            (e) =>
              e.kind === "refund" &&
              e.status === "Completed" &&
              e.fields?.payment === f.payment,
          )
          .reduce((n, e) => n + Number(e.fields!.amount), 0);
        if (
          !ledger ||
          !paid ||
          ledger.Excess < Number(f.amount) * 100 ||
          paid.amount < (prior + Number(f.amount)) * 100
        )
          throw new ScheduleError(
            "Refund exceeds the remaining payment or available credit.",
          );
        item.fields = { ...f, reserved: "true" };
        return item;
      }
      if (
        !["adjustmentRequest", "largeAdjustment", "concession"].includes(
          item.kind,
        ) ||
        process.env.CAMPUS_XYZ_PASSWORDS !== "true"
      )
        return item;
      const log = readRegister(item.term);
      const f = item.fields!;
      if (!f?.amount)
        throw new ScheduleError(
          "Return this request and ask for a structured amount.",
        );
      const category =
        item.kind === "concession" ? item.batch.split(" ")[0] : "Academic";
      const balance = officeLedger(log, category).balances.find(
        (b) => b.student === f.student,
      );
      const student = directory(log).find(
        (a) => a.userId === f.student && a.role === "student",
      );
      if (!balance || !student || !["Credit", "Debit"].includes(f.direction))
        throw new ScheduleError(
          "A valid account and ledger direction are required. Return this adjustment for correction.",
        );
      if (
        f.direction === "Credit" &&
        Number(f.amount) >
          balance.assessed -
            (item.kind === "concession" ? 0 : balance.paid) -
            balance.pending
      )
        throw new ScheduleError(
          "The credit exceeds the outstanding amount after pending payments.",
        );
      const change = item.history.at(-1)!;
      const posting: Entry = {
        id: randomUUID(),
        term: item.term,
        kind: "charge",
        batch: category,
        owner: f.student,
        branch: student.branch,
        semester: persona(student, s.activeTerm).semester,
        date: change.at.slice(0, 10),
        value: f.amount,
        target: item.id,
        label: "Adjustment " + f.code + " · " + f.direction,
        fields: { direction: f.direction, reference: f.code },
        status: "Completed",
        history: [{ ...change, action: "Post fee adjustment", note: f.code }],
      };
      return [posting, item];
    },
    1,
    files,
  );
}
function buildEntry(s: Session, input: Record<string, unknown>): Entry | null {
  if (
    !accountEnabled(s.userId) ||
    input.actor !== s.userId ||
    input.term !== s.activeTerm.id
  )
    return null;
  const log = readRegister(s.activeTerm.id);
  const change = {
    actor: s.userId,
    role: s.role,
    at: businessTime(),
  };
  if (
    !input.id &&
    typeof input.kind === "string" &&
    Object.hasOwn(catalog, input.kind)
  )
    return createRecord(s, input, log, change);
  const value = typeof input.value === "string" ? input.value.trim() : "";
  if (!value || value.length > 2000) return null;
  if (input.kind === "classChange" && !input.id)
    return changeClass(s, input, log, value, change);
  if (input.id) {
    const item = log.find((e) => e.id === input.id);
    if (!item || item.history.length !== input.revision) return null;
    if (input.action === "Accept offer" || input.action === "Decline offer") {
      if (
        item.kind !== "candidacy" ||
        item.status !== "Completed" ||
        !item.fields?.letter ||
        item.fields.response ||
        s.role !== "student" ||
        item.owner !== s.userId ||
        !canRead(s, item, log)
      )
        return null;
      item.fields.response =
        input.action === "Accept offer" ? "Accepted" : "Declined";
      item.history.push({ ...change, action: input.action, note: value });
      return item;
    }
    if (input.action === "Close record" || input.action === "Extend deadline") {
      if (
        !["drive", "project"].includes(item.kind) ||
        item.status !== "Completed" ||
        item.fields?.closed ||
        item.owner !== s.userId ||
        !access(s, catalog[item.kind].author, log) ||
        !canRead(s, item, log)
      )
        return null;
      if (input.action === "Close record") item.fields!.closed = change.at;
      else {
        const key = item.kind === "drive" ? "end" : "deadline";
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
          !Number.isFinite(Date.parse(value)) ||
          new Date(value).toISOString().slice(0, 10) !== value ||
          value < change.at.slice(0, 10) ||
          value <= (item.fields![key] ?? "")
        )
          throw new ScheduleError("Choose a later deadline.");
        item.fields![key] = value;
        if (key === "end") item.date = value;
        else item.due = value;
        item.value = catalog[item.kind].fields
          .filter(([k]) => item.fields![k])
          .map(([k, label]) => label + " · " + item.fields![k])
          .join("\n");
      }
      item.history.push({ ...change, action: input.action, note: value });
      return item;
    }
    if (input.action === "Extend assignment") {
      if (
        s.role !== "faculty" ||
        item.kind !== "assignment" ||
        !assigned(s, item.branch, item.batch, log) ||
        item.status !== "Completed" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        !Number.isFinite(Date.parse(value)) ||
        new Date(value).toISOString().slice(0, 10) !== value ||
        value <= (item.fields?.deadline ?? item.date).slice(0, 10) ||
        value < snapshot(s.activeTerm.id === "term-spring" ? 1 : 0) ||
        value > s.activeTerm.endsOn
      )
        return null;
      const key = [item.owner, item.batch, item.value, item.date].join("/");
      if (
        log.some(
          (e) =>
            e.target === key &&
            (e.kind === "assignmentGrade" ||
              (e.kind === "submission" &&
                ["Pending", "Completed"].includes(e.status))),
        )
      )
        return null;
      item.fields = { ...item.fields, deadline: value + "T23:59" };
      item.history.push({ ...change, action: input.action, note: value });
      return item;
    }
    if (input.action === "Reassign") {
      if (
        !next(s, item, log) ||
        !visible(s, item, log) ||
        typeof input.reviewer !== "string" ||
        !alternatives(s, item, log).includes(input.reviewer)
      )
        return null;
      item.assignedTo = input.reviewer;
      item.history.push({
        ...change,
        action: "Reassign",
        note: input.reviewer + " · " + value,
      });
      return item;
    }
    if (input.action === "Request changes" || input.action === "Resubmit") {
      const ask = input.action === "Request changes";
      if (item.status !== "Pending" || !visible(s, item, log)) return null;
      if (
        ask
          ? !next(s, item, log) || !mayComment(s, item, log)
          : !item.needsReply || item.history[0].actor !== s.userId
      )
        return null;
      item.needsReply = ask;
      item.history.push({ ...change, action: input.action, note: value });
      return item;
    }
    if (input.action === "Set deadline") {
      if (
        !next(s, item, log) ||
        !visible(s, item, log) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        !Number.isFinite(Date.parse(value)) ||
        new Date(value).toISOString().slice(0, 10) !== value ||
        value < change.at.slice(0, 10)
      )
        return null;
      item.due = value;
      item.history.push({ ...change, action: "Set deadline", note: value });
      return item;
    }
    if (
      input.action === "Comment" &&
      !item.needsReply &&
      mayComment(s, item, log)
    ) {
      item.history.push({ ...change, action: "Comment", note: value });
      return item;
    }
    const release = releaseAction(s, item, log);
    if (release && input.action === release) {
      item.released = true;
      item.history.push({ ...change, action: release, note: value });
      return item;
    }
    if (catalog[item.kind] && item.status !== "Pending") return null;
    if (
      input.action === "Withdraw" &&
      item.status === "Pending" &&
      s.role === "student" &&
      item.history[0].actor === s.userId &&
      visible(s, item, log)
    ) {
      item.status = "Withdrawn";
      item.history.push({ ...change, action: "Withdraw", note: value });
      return item;
    }
    const step = next(s, item, log);
    if (
      !step ||
      !visible(s, item, log) ||
      !(input.action === step || input.action === "Reject")
    )
      return null;
    const reject = input.action === "Reject";
    if (!reject) checkApproval(s, item, log, change);
    if (
      !reject &&
      step === "Record offer" &&
      process.env.CAMPUS_XYZ_PASSWORDS === "true"
    ) {
      if (
        typeof input.salary !== "string" ||
        !/^[1-9]\d{0,8}$/.test(input.salary) ||
        typeof input.letter !== "string" ||
        !input.letter.trim() ||
        input.letter.length > 250
      )
        throw new ScheduleError(
          "Provide annual pay in INR and an offer letter reference.",
        );
      item.fields = {
        ...item.fields,
        salary: input.salary,
        letter: input.letter.trim(),
      };
      item.value +=
        "\nAnnual pay · ₹" +
        input.salary +
        "\nOffer letter · " +
        input.letter.trim();
    }
    if (
      !reject &&
      step === "Grade submission" &&
      item.fields?.attachment === "missing" &&
      !item.fields.pdf
    ) {
      if (input.offlineReviewed !== true) return null;
      item.fields.offlineReviewedBy = s.userId;
    }
    if (
      !reject &&
      step === "Grade submission" &&
      (!/^\d+$/.test(value) || Number(value) > assignmentMax(log, item.target))
    )
      return null;
    if (
      !reject &&
      item.kind === "correction" &&
      step === "Authorize correction"
    ) {
      const a = directory(log).find(
        (x) => x.userId === item.owner && x.role === "student",
      );
      if (!a) return null;
      const c = studentRecords(persona(a, s.activeTerm)).courses.find(
        (x) => x.subjectBatchId === item.batch,
      );
      if (!c || !c.absentLecture) return null;
    }
    const feedback =
      !reject &&
      step === "Grade submission" &&
      typeof input.feedback === "string"
        ? input.feedback.trim()
        : "";
    if (feedback.length > 1500) return null;
    if (!reject && step === "Grade submission")
      item.fields = { ...item.fields, score: value };
    if (!reject && item.kind === "recoveryCover") {
      item.fields = {
        ...item.fields,
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      };
    }
    delete item.assignedTo;
    item.history.push({
      ...change,
      action: input.action,
      note: feedback
        ? value + " / " + assignmentMax(log, item.target) + " · " + feedback
        : value,
    });
    item.status = reject
      ? "Rejected"
      : stage(item) >= rules[item.kind].steps.length
        ? "Completed"
        : "Pending";
    return item;
  }
  if (input.kind === "noDues") {
    if (
      s.role !== "student" ||
      (isDemo && process.env.CAMPUS_XYZ_PASSWORDS !== "true") ||
      log.some(
        (e) =>
          e.kind === "noDues" &&
          e.owner === s.userId &&
          ["Completed", "Pending"].includes(e.status),
      )
    )
      return null;
    return {
      id: randomUUID(),
      kind: "noDues",
      target: s.userId,
      term: s.activeTerm.id,
      owner: s.userId,
      label: s.displayName + " · " + s.userId,
      branch: s.branch,
      semester: s.semester,
      batch: "",
      date: change.at.slice(0, 10),
      value,
      status: "Pending",
      history: [{ ...change, action: "Request no-dues clearance", note: "" }],
    };
  }
  const form = choices(s, log, roster(s, log).targets).find(
    (x) => x.kind === input.kind,
  );
  const target = form?.list.find((t) => t.id === input.target);
  if (!form || !target) return null;
  const r = rules[form.kind];
  if (
    !isDemo &&
    ["offer", "enrol", "schedule"].includes(form.kind) &&
    log.some(
      (e) =>
        e.owner === target.owner &&
        ["Pending", "Completed"].includes(e.status) &&
        (e.kind === "transcript" ||
          (form.kind === "schedule" &&
            e.kind === "examMark" &&
            e.batch === target.batch)),
    )
  )
    return null;
  if (form.kind === "eligibilityPolicy" && !/^(100|[1-9]?\d)$/.test(value))
    return null;
  if (form.kind === "attendanceReference" && !/^(100|[1-9]\d?)$/.test(value))
    return null;
  if (
    form.kind === "attendance" &&
    log.some(
      (e) =>
        e.kind === "correction" &&
        e.target === target.id &&
        e.date === input.date &&
        (!input.sessionSlot ||
          !e.fields?.sessionSlot ||
          input.sessionSlot === e.fields.sessionSlot) &&
        e.status !== "Rejected" &&
        e.status !== "Withdrawn",
    )
  )
    return null;
  if (
    (form.kind === "join" || form.kind === "register") &&
    log.some(
      (e) =>
        e.kind === form.kind &&
        e.owner === s.userId &&
        e.value === value &&
        e.status !== "Rejected" &&
        e.status !== "Withdrawn",
    )
  )
    return null;
  if (
    form.kind === "assignment" &&
    log.some(
      (e) =>
        e.kind === form.kind &&
        e.target === target.id &&
        e.value === value &&
        e.date === input.date,
    )
  )
    return null;
  if (
    (form.kind !== "offer" && form.options && !form.options.includes(value)) ||
    (r.score && !validScore(value, schemeOf(log).internal))
  )
    return null;

  if (
    form.kind === "submission" &&
    process.env.CAMPUS_XYZ_PASSWORDS === "true"
  ) {
    const task = log.find(
      (e) =>
        e.kind === "assignment" &&
        [e.owner, e.batch, e.value, e.date].join("/") === target.id,
    );
    if (
      !task ||
      (task.fields?.deadline ?? task.date).slice(0, 10) < snapshot(0)
    )
      throw new ScheduleError("This assignment has closed.");
  }
  if (form.kind === "leave") {
    const [category, period, ...reason] = value.split("\n");
    const [start, end] = period?.split(" – ") ?? [];
    if (
      !["Medical leave", "Special leave", "Institute activity"].includes(
        category,
      ) ||
      !reason.join("").trim() ||
      ![start, end].every(
        (d) =>
          d &&
          /^\d{4}-\d\d-\d\d$/.test(d) &&
          Number.isFinite(Date.parse(d)) &&
          new Date(d).toISOString().slice(0, 10) === d &&
          d >= s.activeTerm.startsOn &&
          d <= s.activeTerm.endsOn,
      ) ||
      end < start
    )
      return null;
  }
  if (form.kind === "document") {
    const [name, template, ...body] = value.split("\n");
    if (
      !docs.some((d) => d[0] === name && d[1].includes(template)) ||
      body.length < 2 ||
      !body.slice(1).join("").trim()
    )
      return null;
  }
  if (
    input.priority != null &&
    !["Low", "Normal", "High"].includes(String(input.priority))
  )
    return null;
  const date = r.dated && typeof input.date === "string" ? input.date : "";
  let period: string | undefined;
  if (r.dated) {
    if (
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      date < s.activeTerm.startsOn ||
      date > s.activeTerm.endsOn
    )
      return null;
    if (
      ["attendance", "correction"].includes(form.kind) &&
      date >
        (process.env.CAMPUS_XYZ_PASSWORDS === "true"
          ? snapshot(0)
          : change.at.slice(0, 10))
    )
      return null;
    if (form.kind === "extension") {
      const task = log.find(
        (e) =>
          e.kind === "assignment" &&
          [e.owner, e.batch, e.value, e.date].join("/") === target.id,
      );
      if (
        !task ||
        date <= (task.fields?.deadline ?? task.date).slice(0, 10) ||
        date < snapshot(0)
      )
        throw new ScheduleError("Choose a later deadline within this term.");
    }
    if (["attendance", "correction"].includes(form.kind)) {
      const enrollment = log.find(
        (e) =>
          e.kind === "enrol" &&
          e.owner === target.owner &&
          e.batch === target.batch,
      );
      if (!isDemo && form.kind === "correction") {
        const matches = target.absenceDates?.filter(
          (a) =>
            a.date === date &&
            (input.sessionSlot === undefined || a.slot === input.sessionSlot),
        );
        if (matches?.length !== 1) return null;
        period = matches[0].slot;
      }
      const changes = log.filter(
        (e) =>
          e.kind === "classChange" &&
          e.branch === target.branch &&
          e.batch === target.batch,
      );
      if (isDemo && enrollment && !changes.length && date !== enrollment.date)
        return null;
      if (
        input.sessionSlot !== undefined ||
        enrollment ||
        changes.some((e) => e.date === date)
      ) {
        const student = directory(log).find((a) => a.userId === target.owner);
        if (!student) return null;
        const sessions = sessionsOn(
          persona(student, s.activeTerm),
          log,
          date,
          target.batch,
        );
        if (form.kind === "attendance") {
          if (sessions.length > 1 && !input.sessionSlot)
            throw new ScheduleError(
              "Select the specific period on the attendance calendar.",
            );
          period =
            typeof input.sessionSlot === "string"
              ? input.sessionSlot
              : sessions.length === 1
                ? sessions[0].time + " · " + sessions[0].room
                : undefined;
        }
        if (
          !sessions.some(
            (e) =>
              input.sessionSlot === undefined ||
              input.sessionSlot === e.time + " · " + e.room,
          )
        ) {
          if (enrollment && !changes.some((e) => e.date === date)) return null;
          throw new ScheduleError(
            "This class is cancelled or has moved. Open the attendance calendar for its current date.",
          );
        }
      }
    }
    if (
      form.kind === "correction" &&
      log.some(
        (e) =>
          e.kind === "attendance" &&
          e.target === target.id &&
          e.date === date &&
          (!period ||
            !e.fields?.sessionSlot ||
            e.fields.sessionSlot === period) &&
          e.value === "Present",
      )
    )
      return null;
    if (
      r.single &&
      log.some(
        (e) =>
          e.kind === form.kind &&
          e.target === target.id &&
          (!period ||
            !e.fields?.sessionSlot ||
            e.fields.sessionSlot === period) &&
          e.date === date &&
          e.status !== "Rejected" &&
          e.status !== "Withdrawn",
      )
    )
      return null;
  }
  if (!isDemo && (form.kind === "schedule" || form.kind === "timetable")) {
    if (log.some((e) => e.kind === "holiday" && e.date === date))
      throw new ScheduleError("This is an academic holiday.");
    if (
      form.kind === "timetable" &&
      sessionsOn(
        persona(
          directory(log).find((a) => a.userId === target.owner)!,
          s.activeTerm,
        ),
        log,
        date,
        target.batch,
      ).length
    )
      throw new ScheduleError("This batch already has a class on that date.");
  }
  if (form.kind === "schedule" || form.kind === "timetable")
    checkSlot(s, log, target, form.kind, date, value);
  if (
    form.kind === "creditLimit" &&
    (!/^\d{1,5}(?:\.\d{1,2})?$/.test(value) || Number(value) <= 0)
  )
    return null;
  if (form.kind === "markScheme") {
    if (!parseScheme(value)) return null;
    if (
      log.some(
        (e) =>
          ["marks", "examMark"].includes(e.kind) &&
          !["Rejected", "Withdrawn"].includes(e.status),
      )
    )
      throw new ScheduleError(
        "Marks are already recorded this term. The mark scheme can no longer change.",
      );
  }
  let offer: Entry["offer"],
    batch = target.batch,
    sessionDate = date;
  if (form.kind === "offer") {
    const raw = input.offer as Entry["offer"];
    if (
      !raw ||
      typeof raw.name !== "string" ||
      !raw.name.trim() ||
      raw.name.length > 120 ||
      typeof raw.slot !== "string" ||
      typeof raw.batch !== "string" ||
      typeof raw.code !== "string" ||
      typeof raw.credits !== "string" ||
      !form.options?.includes(raw.instructor) ||
      ![raw.code, raw.batch].every((v) => /^[A-Z0-9-]{1,24}$/.test(v)) ||
      !/^\d{1,4}(?:\.\d{1,2})?$/.test(raw.credits) ||
      Number(raw.credits) <= 0
    )
      return null;
    const a = directory(log).find((a) => a.userId === target.owner);
    if (!a) return null;
    const data = studentRecords(persona(a, s.activeTerm));
    if (
      data.marksComplete ||
      data.result.released === "allowed" ||
      data.courses.some(
        (c) => c.subjectBatchId === raw.batch || c.subjectCode === raw.code,
      ) ||
      log.some(
        (e) =>
          e.kind === "offer" &&
          e.branch === s.branch &&
          (e.batch === raw.batch || e.offer?.code === raw.code),
      )
    )
      throw new ScheduleError(
        "Check that the code and batch are unused and the term has no published results.",
      );
    offer = {
      name: raw.name.trim(),
      code: raw.code,
      batch: raw.batch,
      instructor: raw.instructor,
      credits: raw.credits,
      slot: raw.slot,
    };
    if (
      process.env.CAMPUS_XYZ_PASSWORDS === "true" &&
      raw.seats !== undefined
    ) {
      if (
        !Number.isInteger(raw.seats) ||
        raw.seats < 1 ||
        raw.seats > 9999 ||
        typeof raw.registerBy !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(raw.registerBy) ||
        !Number.isFinite(Date.parse(raw.registerBy)) ||
        new Date(raw.registerBy).toISOString().slice(0, 10) !==
          raw.registerBy ||
        raw.registerBy < snapshot(0) ||
        raw.registerBy > date
      )
        throw new ScheduleError(
          "Enter a positive seat count and a registration deadline through the first class.",
        );
      if (
        raw.prerequisite !== undefined &&
        (typeof raw.prerequisite !== "string" ||
          !/^[A-Z0-9-]{1,24}$/.test(raw.prerequisite) ||
          raw.prerequisite === raw.code)
      )
        throw new ScheduleError("Choose a different prerequisite code.");
      Object.assign(offer, {
        seats: raw.seats,
        registerBy: raw.registerBy,
        prerequisite: raw.prerequisite,
      });
    }
    batch = offer.batch;
  }
  if (form.kind === "enrol") {
    const source = log.find(
      (e) =>
        e.kind === "offer" &&
        (e.owner === s.userId ||
          (e.offer?.seats &&
            e.branch === s.branch &&
            e.semester === s.semester)) &&
        e.id === target.id.split("/")[1],
    );
    if (!source?.offer || !accountEnabled(source.offer.instructor)) return null;
    sessionDate = source.date;
    offer = source.offer;
  }
  if (offer)
    checkSlot(
      s,
      log,
      { ...target, batch },
      "timetable",
      sessionDate,
      offer.slot,
      offer.instructor,
      undefined,
      offer.seats ? "elective-" + offer.batch : undefined,
    );
  let teachingDetails: Entry["fields"] = offer?.seats
    ? { section: "elective-" + offer.batch }
    : undefined;
  if (form.kind === "grievance") {
    const category = input.category ?? "Other";
    if (
      typeof category !== "string" ||
      ![
        "Safety",
        "Ragging",
        "Harassment",
        "Welfare",
        "Facilities",
        "Other",
      ].includes(category)
    )
      return null;
    teachingDetails = { category };
  }
  if (process.env.CAMPUS_XYZ_PASSWORDS === "true" && form.kind === "refund") {
    const ledger = studentRecords(s, log).ledgers.find(
      (l) => l.label === target.batch,
    );
    const tx = ledger?.transactions.find(
      (t) => t.id === input.payment && t.status === "Settled",
    );
    if (
      !ledger ||
      !tx ||
      typeof input.amount !== "string" ||
      !/^[1-9]\d{0,5}$/.test(input.amount) ||
      Number(input.amount) * 100 > Math.min(tx.amount, ledger.Excess)
    )
      throw new ScheduleError(
        "Choose a settled payment and enter a refund within your available credit.",
      );
    teachingDetails = {
      amount: input.amount,
      payment: tx.id,
      reference: tx.receiptId ?? tx.reference ?? tx.id,
    };
  }
  if (
    process.env.CAMPUS_XYZ_PASSWORDS === "true" &&
    form.kind === "concession"
  ) {
    if (
      typeof input.amount !== "string" ||
      !/^[1-9]\d{0,5}$/.test(input.amount)
    )
      throw new ScheduleError("Enter a concession amount in whole rupees.");
    teachingDetails = {
      student: s.userId,
      amount: input.amount,
      direction: "Credit",
      code: "CON-" + randomUUID(),
    };
  }
  if (form.kind === "progress") {
    const coverage = String(input.coverage ?? "");
    const lesson = String(input.lesson ?? "").trim();
    if ((coverage && !/^(100|[1-9]?\d)$/.test(coverage)) || lesson.length > 500)
      return null;
    teachingDetails = { coverage, lesson };
  }
  if (form.kind === "assignment") {
    if (
      process.env.CAMPUS_XYZ_PASSWORDS === "true" &&
      date < change.at.slice(0, 10)
    )
      throw new ScheduleError("The assignment deadline has passed.");
    const rubric = String(input.rubric ?? "").trim();
    const instructions = String(input.instructions ?? "").trim();
    if (instructions.length > 10000 || rubric.length > 1500) return null;
    const maxMarks = String(input.maxMarks ?? 100);
    if (!/^[1-9]\d*$/.test(maxMarks) || !Number.isSafeInteger(Number(maxMarks)))
      return null;
    teachingDetails = { instructions, rubric, maxMarks };
  }
  if (form.kind === "duty" && target.sitting) {
    const teacher = validateInvigilator(s, log, target, date, value);
    return {
      id: randomUUID(),
      kind: "duty",
      term: s.activeTerm.id,
      owner: teacher.userId,
      branch: target.branch,
      semester: target.semester,
      batch: target.batch,
      target: target.sitting,
      date,
      value: target.venue!,
      label: teacher.displayName + " · " + target.label,
      fields: { invigilator: teacher.userId, candidate: target.owner },
      status: "Completed",
      history: [{ ...change, action: r.title, note: target.label }],
    };
  }
  const global = r.domain === "administration";
  return {
    ...target,
    fields: period ? { sessionSlot: period } : teachingDetails,
    offer,
    batch,
    id: randomUUID(),
    target: target.id,
    kind: form.kind,
    priority:
      input.priority === "High" || input.priority === "Low"
        ? input.priority
        : "Normal",
    term: global ? "global" : s.activeTerm.id,
    date: sessionDate,
    value: teachingDetails?.payment
      ? "Refund ₹" +
        teachingDetails.amount +
        " · " +
        teachingDetails.reference +
        " · " +
        value
      : teachingDetails?.direction
        ? "Requested credit ₹" + teachingDetails.amount + " · " + value
        : value,
    status: r.steps.length ? "Pending" : "Completed",
    history: [{ ...change, action: r.title, note: "" }],
  };
}

function sessionsOn(
  student: Session,
  log: Entry[],
  date: string,
  batch: string,
) {
  const start = dayKey(date);
  return eventsBetween(
    academicEvents(studentRecords(student, log)),
    start,
    start + day,
  ).filter((e) => e.kind === "Classes" && e.course?.subjectBatchId === batch);
}

// Recheck the exact occurrence and conflicts inside the register transaction.
function changeClass(
  s: Session,
  input: Record<string, unknown>,
  log: Entry[],
  reason: string,
  change: Pick<Entry["history"][number], "actor" | "role" | "at">,
): Entry | null {
  const { course: batch, date, time, room, operation } = input;
  if (
    s.role !== "faculty" ||
    typeof batch !== "string" ||
    !assigned(s, s.branch, batch, log) ||
    typeof time !== "string" ||
    typeof room !== "string" ||
    !["cancel", "move"].includes(String(operation)) ||
    typeof operation !== "string"
  )
    return null;
  const valid = (d: unknown): d is string =>
    typeof d === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d &&
    d >= s.activeTerm.startsOn &&
    d <= s.activeTerm.endsOn;
  if (!valid(date) || reason.length > 500) return null;
  const moving = operation === "move";
  const nextDate = moving ? input.nextDate : "",
    slot = moving ? input.slot : "";
  if (
    typeof nextDate !== "string" ||
    typeof slot !== "string" ||
    (moving && !valid(nextDate))
  )
    throw new ScheduleError("Choose a date within the selected term.");
  const related = log.filter((e) => e.branch === s.branch && e.batch === batch);
  if (
    related.some(
      (e) =>
        ["attendance", "correction"].includes(e.kind) &&
        !["Withdrawn", "Rejected"].includes(e.status) &&
        (e.date === date || e.date === nextDate),
    )
  )
    throw new ScheduleError(
      "Attendance or a correction already exists for this course on one of these dates.",
    );
  if (moving && date === nextDate && slot === time + " · " + room)
    throw new ScheduleError("Change the date, time or room.");
  let title = "";
  for (const account of directory(log)) {
    if (account.role !== "student" || account.branch !== s.branch) continue;
    const student = persona(account, s.activeTerm);
    const event = sessionsOn(student, log, date, batch).find(
      (e) => e.time === time && e.room === room,
    );
    if (!event) continue;
    title = event.title;
    if (moving) {
      if (studentRecords(student, log).holidays.includes(nextDate))
        throw new ScheduleError("Choose a day outside the academic holidays.");
      checkSlot(
        s,
        log,
        { owner: student.userId, batch, branch: s.branch },
        "timetable",
        nextDate,
        slot,
        s.userId,
        { date, time },
      );
    }
  }
  if (!title)
    throw new ScheduleError(
      "This session has changed. Refresh the calendar and select a scheduled class.",
    );
  const action = moving ? "Rescheduled" : "Cancelled";
  const value =
    action +
    " · " +
    date +
    " · " +
    time +
    " · " +
    room +
    (moving ? " → " + nextDate + " · " + slot : "") +
    " · " +
    reason;
  return {
    id: randomUUID(),
    term: s.activeTerm.id,
    owner: s.userId,
    semester: s.semester,
    branch: s.branch,
    batch,
    target: [batch, date, time].join("/"),
    kind: "classChange",
    status: "Completed",
    label: title + " · " + batch,
    date,
    value,
    fields: { time, room, nextDate, slot },
    history: [{ ...change, action, note: value }],
  };
}
