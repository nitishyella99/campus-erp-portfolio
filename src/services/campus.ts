import { schemeOf } from "@/lib/mark-scheme";
import "server-only";
import { choicesByField } from "./office-workflows";

import { scaleBands } from "./grade-record";
import { officeLedger } from "./office-ledger";
import {
  academicEvents,
  day,
  eventsBetween,
  minutes,
  weekStart,
} from "@/student/calendar";
import { dayKey, snapshot } from "@/student/data";
import { randomUUID } from "node:crypto";
import { catalog, holdsOffice, type Access, type Field } from "./catalog";
import { directory } from "./accounts";
import type { Session } from "@/config/personas";
import {
  db,
  persistent,
  stage,
  accountEnabled,
  type Entry,
  type Change,
} from "./register";
import { assigned } from "./duties";
import { studentRecords } from "./student-records";
import { persona, teachingSession } from "./session.service";
import { ScheduleError, checkSlot } from "./schedule";

export function access(s: Session, who: Access, log: Entry[]) {
  if (s.role === "office") return holdsOffice(s, who);
  if (
    who === "exam_controller" ||
    who === "hod" ||
    who === "faculty" ||
    who === "student"
  )
    return who === s.role;
  return (
    (s.role === "hod" || s.role === "faculty") &&
    log.findLast(
      (e) =>
        e.kind === "delegation" &&
        e.owner === s.userId &&
        e.branch === s.branch &&
        e.batch === who,
    )?.value === "Assigned"
  );
}
function availableInTerm(s: Session, e: Entry) {
  return (
    e.term === s.activeTerm.id ||
    (process.env.CAMPUS_XYZ_PASSWORDS === "true" && persistent.includes(e.kind))
  );
}
function inScope(s: Session, e: Entry) {
  return (
    (e.kind === "mentorMeeting" &&
      s.role === "faculty" &&
      s.branch === "SOE") ||
    (e.kind === "evidenceRequest" && e.fields?.faculty === s.userId) ||
    s.branch === e.branch ||
    s.role === "office" ||
    (e.branch === "HYD" &&
      [
        "room",
        "bus",
        "copy",
        "facility",
        "drive",
        "campusNotice",
        "hostelNotice",
        "messMenu",
        "routeNotice",
        "resourceLink",
        "scholarshipScheme",
        "feeReminder",
        "interview",
        "leaveBalance",
      ].includes(e.kind))
  );
}
export function canRead(s: Session, e: Entry, log: Entry[]) {
  const d = catalog[e.kind];
  if (!d || !inScope(s, e) || !availableInTerm(s, e)) return false;
  if (
    ["hostelNotice", "resourceLink"].includes(e.kind) &&
    s.role !== "office" &&
    e.fields!.end < snapshot(0)
  )
    return false;
  if (e.kind === "routeNotice" && ["student", "faculty"].includes(s.role))
    return active(log, s.role === "student" ? "pass" : "staffPass").some(
      (r) => r.owner === s.userId && r.target === e.target,
    );
  if (e.kind === "mentorMeeting" && s.role === "faculty")
    return assigned(s, e.branch, e.batch, log);
  if (e.kind === "leaveBalance" && s.role === "faculty")
    return e.fields?.faculty === s.userId;
  if (["feeReminder", "interview"].includes(e.kind) && s.role === "student")
    return e.fields?.student === s.userId;
  if (e.kind === "attendanceFollowUp" && s.role === "faculty")
    return e.fields?.faculty === s.userId;
  if (e.kind === "evidenceRequest" && e.fields?.faculty === s.userId)
    return true;
  if (e.kind === "campusNotice" && d.audience?.some((a) => access(s, a, log)))
    return (
      e.status === "Completed" &&
      String(e.fields?.end) >= snapshot(0) &&
      (!e.fields?.publishOn || e.fields.publishOn <= snapshot(0)) &&
      (!e.fields?.audience ||
        e.fields.audience === "All" ||
        e.fields.audience === s.role)
    );
  if (d.audience?.some((a) => access(s, a, log))) return true;
  if (d.author === "student" || d.author === "faculty") {
    if (e.owner === s.userId && s.role === d.author) return true;
  } else if (access(s, d.author, log)) return true;
  return !!d.steps?.some(([role], i) => i <= stage(e) && access(s, role, log));
}
function invalid(message: string): never {
  throw new ScheduleError(message);
}
function active(log: Entry[], kind: string) {
  const entries = log.filter(
    (e) => e.kind === kind && e.status === "Completed",
  );
  return kind === "accommodation"
    ? [...new Map(entries.map((e) => [e.owner, e])).values()].filter(
        (e) => !e.released,
      )
    : entries.filter((e) => !e.released);
}
const usages: Record<string, string> = {
  room: "accommodation",
  bus: "pass",
  copy: "loan",
  asset: "checkout",
};
function availability(e: Entry, log: Entry[]) {
  const kind = usages[e.kind];
  if (!kind) return;
  const count = [
    ...active(log, kind),
    ...(kind === "pass" ? active(log, "staffPass") : []),
  ].filter((x) => x.target === e.id).length;
  return Number(e.fields?.capacity ?? 1) - count;
}
function validTarget(s: Session, kind: string, e: Entry, log: Entry[]) {
  if (
    kind === "mealChoice" &&
    e.kind === "messMenu" &&
    (e.fields!.day < snapshot(0) ||
      log.some(
        (x) =>
          x.kind === kind &&
          x.owner === s.userId &&
          x.target === e.id &&
          ["Pending", "Completed"].includes(x.status),
      ))
  )
    return false;
  if (
    ["vendorReview", "scholarshipPayment"].includes(kind) &&
    log.some(
      (x) =>
        x.kind === kind &&
        x.target === e.id &&
        ["Pending", "Completed"].includes(x.status),
    )
  )
    return false;
  if (kind === "interview")
    return (
      e.kind === "candidacy" &&
      e.status === "Pending" &&
      stage(e) === 1 &&
      canRead(s, e, log)
    );
  if (
    kind === "scholarshipApplication" &&
    e.kind === "scholarshipScheme" &&
    (e.fields!.deadline < snapshot(0) ||
      log.some(
        (a) =>
          a.kind === kind &&
          a.owner === s.userId &&
          a.target === e.id &&
          ["Pending", "Completed"].includes(a.status),
      ))
  )
    return false;
  if (
    e.kind === "asset" &&
    ["writeOff", "checkout"].includes(kind) &&
    log.some(
      (a) =>
        a.kind === "writeOff" &&
        a.target === e.id &&
        ["Pending", "Completed"].includes(a.status),
    )
  )
    return false;
  if (
    !availableInTerm(s, e) ||
    !inScope(s, e) ||
    e.status !== "Completed" ||
    catalog[kind].source !== e.kind
  )
    return false;
  if (
    kind.endsWith("Charge") &&
    log.some(
      (x) =>
        x.kind === kind &&
        x.target === e.id &&
        ["Pending", "Completed"].includes(x.status),
    )
  )
    return false;
  if (
    kind === "candidacy" &&
    (e.fields!.closed || e.fields!.end < hostelDate(s))
  )
    return false;
  if (kind === "certificate")
    return (
      e.value.split("\n")[0] === "Bonafide Certificate" &&
      !log.some(
        (x) => x.kind === kind && x.target === e.id && x.status !== "Rejected",
      )
    );
  if (
    kind === "hostelFeeCheck" &&
    (!active(log, "accommodation").some((x) => x.id === e.id) ||
      log.some(
        (x) =>
          x.kind === kind &&
          x.target === e.id &&
          ["Pending", "Completed"].includes(x.status),
      ))
  )
    return false;
  if (
    kind === "attendanceContact" &&
    log.some((x) => x.kind === kind && x.target === e.id)
  )
    return false;
  if (kind === "matriculation" || kind === "enrolApplicant")
    return !log.some(
      (x) =>
        ["matriculation", "enrolApplicant"].includes(x.kind) &&
        x.target === e.id,
    );
  return canRead(s, e, log);
}
function checkResource(s: Session, e: Entry, log: Entry[], today: string) {
  if (
    e.kind === "outpass" &&
    process.env.CAMPUS_XYZ_PASSWORDS === "true" &&
    !active(log, "accommodation").some((x) => x.owner === e.owner)
  )
    invalid("An active hostel room is required for an outpass.");
  const source = log.find((x) => x.id === e.target);
  if (!source) return;
  if (e.kind === "booking") {
    const { from, to, day } = e.fields!;
    checkSlot(
      s,
      log,
      e,
      "booking",
      day,
      from + " – " + to + " · " + source.fields!.code,
    );
  }
  if (process.env.CAMPUS_XYZ_PASSWORDS === "true") {
    const other =
      e.kind === "accommodation"
        ? "pass"
        : e.kind === "pass"
          ? "accommodation"
          : "";
    if (
      other &&
      (log.some(
        (x) =>
          x.kind === other && x.owner === e.owner && x.status === "Pending",
      ) ||
        active(log, other).some((x) => x.owner === e.owner))
    )
      invalid("Choose either hostel or transport.");
    if (
      e.kind === "loan" &&
      (active(log, "loan").filter((x) => x.owner === e.owner).length >= 3 ||
        dayKey(e.fields!.end) > dayKey(snapshot(0)) + 14 * 86400000 ||
        e.fields!.end < snapshot(0))
    )
      invalid("Students may borrow up to three books for 14 days.");
  }
  if (
    e.kind === "writeOff" &&
    active(log, "checkout").some((x) => x.target === source.id)
  )
    invalid("Return the asset before requesting disposal.");
  if (
    e.kind === "checkout" &&
    log.some(
      (x) =>
        x.kind === "writeOff" &&
        x.target === source.id &&
        ["Pending", "Completed"].includes(x.status),
    )
  )
    invalid("This asset is pending disposal or written off.");
  if (
    ![
      "accommodation",
      "pass",
      "staffPass",
      "checkout",
      "loan",
      "booking",
    ].includes(e.kind)
  )
    return;
  const vacancies = availability(source, log);
  if (
    e.kind === "accommodation" &&
    e.fields?.waitlist === "Yes" &&
    vacancies !== undefined &&
    vacancies <= 0 &&
    !log.some((x) => x.id === e.id)
  )
    return;
  if (
    e.kind === "staffPass" &&
    active(log, e.kind).some((x) => x.owner === e.owner)
  )
    invalid("Cancel the existing staff pass first.");
  if (vacancies !== undefined && vacancies <= 0)
    invalid(
      "No remaining capacity. Refresh the directory and select another option.",
    );
  if (
    e.kind === "accommodation" &&
    active(log, e.kind).some(
      (x) => x.owner === e.owner && x.target === e.target,
    )
  )
    invalid("This room is already assigned to you.");
  if (e.kind === "pass" && active(log, e.kind).some((x) => x.owner === e.owner))
    invalid("An existing pass must be cancelled first.");
  if (e.kind === "loan" && e.fields!.end < today)
    invalid("Select a return date that has not passed.");
  if (
    e.kind === "booking" &&
    active(log, e.kind).some(
      (x) =>
        x.target === e.target &&
        x.fields!.day === e.fields!.day &&
        x.fields!.from < e.fields!.to &&
        e.fields!.from < x.fields!.to,
    )
  )
    invalid("This facility is already booked at that time.");
}
export function releaseAction(s: Session, e: Entry, log: Entry[]) {
  const d = catalog[e.kind];
  if (
    d?.release &&
    (e.kind !== "accommodation" ||
      active(log, e.kind).some((x) => x.id === e.id)) &&
    (e.kind !== "outpass" || e.fields!.start <= hostelDate(s)) &&
    e.status === "Completed" &&
    !e.released &&
    canRead(s, e, log) &&
    access(s, d.steps!.at(-1)![0], log)
  )
    return d.release;
}
function reconcileReport(f: Record<string, string>, log: Entry[]) {
  const [from, to, extra] = f.name.split(" to ");
  if (
    extra !== undefined ||
    ![from, to].every(
      (d) =>
        /^\d{4}-\d{2}-\d{2}$/.test(d) &&
        Number.isFinite(Date.parse(d)) &&
        new Date(d).toISOString().slice(0, 10) === d,
    ) ||
    from > to
  )
    invalid("Enter a statement period as YYYY-MM-DD to YYYY-MM-DD.");
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(f.statement))
    invalid("Enter the bank statement total.");
  const matched = officeLedger(log)
    .payments.filter(
      (p) =>
        ["Receipted", "Matched"].includes(p.status) &&
        p.date >= from &&
        p.date <= to,
    )
    .reduce((n, p) => n + Math.round(Number(p.amount) * 100), 0);
  const variance = Math.round(Number(f.statement) * 100) - matched;
  if (variance && !f.exception?.trim())
    invalid(
      "Explain the variance of ₹" + variance / 100 + " before submitting.",
    );
  return { matched: String(matched / 100), variance: String(variance / 100) };
}

export function checkApproval(
  s: Session,
  e: Entry,
  log: Entry[],
  change: Omit<Change, "action" | "note">,
) {
  if (e.kind === "campusNotice" && e.fields!.end < snapshot(0))
    invalid("This notice has expired.");
  if (
    e.kind === "examPeriod" &&
    (e.fields!.start <= snapshot(0) ||
      log.some(
        (x) =>
          x.kind === "schedule" &&
          x.status === "Completed" &&
          (x.date < e.fields!.start || x.date > e.fields!.end),
      ))
  )
    invalid("The period must be in the future and cover all scheduled exams.");
  if (
    e.kind === "periodLock" &&
    log.some(
      (x) =>
        x.kind === "payment" &&
        x.date >= e.fields!.start &&
        x.date <= e.fields!.end &&
        x.fields?.attemptStatus !== "failed" &&
        !log.some((r) => r.kind === "receipt" && r.batch === x.id),
    )
  )
    invalid("Match and receipt all payments in the period first.");
  if (e.kind === "noDues") {
    const index = stage(e);
    for (const [n, kind] of ["accommodation", "loan", "checkout"].entries()) {
      if (
        (index === n || index === 3) &&
        active(log, kind).some((x) => x.owner === e.owner)
      )
        invalid(
          "Resolve the active " + kind + " before clearing this student.",
        );
    }
    if (index === 3) {
      const person = directory(log).find(
        (p) => p.userId === e.owner && p.role === "student",
      );
      if (
        log.some(
          (x) =>
            x.kind.endsWith("Charge") &&
            x.fields?.student === e.owner &&
            x.status === "Pending",
        )
      )
        invalid("Review pending service charges first.");
      if (
        !person ||
        studentRecords(persona(person, s.activeTerm), log).ledgers.some(
          (l) => l.Pending > 0,
        )
      )
        invalid("Settle outstanding charges before certifying no dues.");
    }
  }
  if (
    e.kind === "ledgerClose" &&
    reconcileReport(e.fields!, log).matched !== e.fields!.matched
  )
    invalid("Settlements have changed. Request a new report.");
  if (e.kind.endsWith("Purchase") && stage(e) === 1) {
    const committed = log
      .filter(
        (x) =>
          x.kind.endsWith("Purchase") &&
          x.branch === e.branch &&
          stage(x) >= 2 &&
          ["Completed", "Pending"].includes(x.status),
      )
      .reduce((n, x) => n + Number(x.fields?.amount), 0);
    if (committed + Number(e.fields?.amount) > 100000)
      invalid("This order exceeds the remaining department budget.");
  }
  if (catalog[e.kind]) checkResource(s, e, log, change.at.slice(0, 10));
}
function validate(s: Session, fields: Field[], data: unknown, log: Entry[]) {
  if (!data || typeof data !== "object" || Array.isArray(data))
    invalid("Complete all required fields.");
  const values: Record<string, string> = {};
  for (const [key, label, type, optional] of fields) {
    const raw = (data as Record<string, unknown>)[key];
    if (optional && (raw == null || raw === "")) continue;
    if (
      typeof raw !== "string" ||
      !raw.trim() ||
      raw.length > 500 ||
      /[\r\n]/.test(raw)
    )
      invalid(
        "Check " + label + ". Use a single line of up to 500 characters.",
      );
    const v = raw.trim();
    if (Object.hasOwn(choicesByField, key) && !choicesByField[key].includes(v))
      invalid("Select a valid " + label + ".");
    if (
      type === "date" &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(v) ||
        !Number.isFinite(Date.parse(v)) ||
        new Date(v).toISOString().slice(0, 10) !== v ||
        v < s.activeTerm.startsOn ||
        v > s.activeTerm.endsOn)
    )
      invalid(label + " must be a valid date in this term.");
    if (type === "time" && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v))
      invalid("Use a valid time.");
    if (type === "number" && !/^[1-9]\d{0,5}$/.test(v))
      invalid(label + " must be a positive whole number of up to six digits.");
    if (
      type === "url" &&
      (!URL.canParse(v) || new URL(v).protocol !== "https:")
    )
      invalid("Use an HTTPS URL.");
    if (type === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))
      invalid("Enter a contact email.");
    if (type === "student" || type === "faculty") {
      if (
        !directory(log).some(
          (a) =>
            (s.role === "office" ||
              (s.role === "exam_controller" && type === "student") ||
              a.branch === s.branch) &&
            (a.role === type ||
              (type === "faculty" &&
                (a.role === "hod" ||
                  (label === "Employee" &&
                    holdsOffice(s, "hr_officer") &&
                    a.role !== "student")))) &&
            a.userId === v &&
            accountEnabled(v),
        )
      )
        invalid("Select an enabled department account.");
    }
    values[key] = v;
  }
  if (values.start && values.end && values.end < values.start)
    invalid("End date must follow the start date.");
  if (values.from && values.to <= values.from)
    invalid("End time must follow start time.");
  if (values.year && !/^\d{4}$/.test(values.year))
    invalid("Enter a four digit year.");
  return values;
}
function routeStops(name: string) {
  return name
    .split(/\s*(?:→|->|,)\s*/)
    .map((stop) => stop.trim())
    .filter(Boolean);
}
export function createRecord(
  s: Session,
  input: Record<string, unknown>,
  log: Entry[],
  change: Omit<Change, "action" | "note">,
): Entry | null {
  const kind = String(input.kind);
  const d = catalog[kind];
  if (
    !access(s, d.author, log) ||
    (process.env.CAMPUS_XYZ_PASSWORDS === "true" && kind === "procurement")
  )
    return null;
  const source = d.source
    ? log.find((e) => e.id === input.target && validTarget(s, kind, e, log))
    : undefined;
  if (d.source && !source) return null;
  const f = validate(s, d.fields, input.fields, log);
  if (["mentorMeeting", "courseFeedback"].includes(kind)) {
    if (
      !log.some(
        (e) =>
          e.kind === "enrol" &&
          e.owner === s.userId &&
          e.batch === f.batch &&
          e.status === "Completed",
      )
    )
      invalid("Choose an enrolled batch.");
    if (
      kind === "courseFeedback" &&
      log.some(
        (e) =>
          e.kind === kind &&
          e.owner === s.userId &&
          e.batch === f.batch &&
          ["Pending", "Completed"].includes(e.status),
      )
    )
      invalid("Feedback is already recorded for this batch.");
  }
  if (
    ["mentorMeeting", "counselling", "messMenu"].includes(kind) &&
    f.day < snapshot(0)
  )
    invalid("Choose today or a future date.");
  if (
    kind === "scholarshipPayment" &&
    Number(f.amount) >
      Number(log.find((e) => e.id === source?.target)?.fields?.amount ?? 0)
  )
    invalid("Disbursement exceeds the approved scheme amount.");
  if (kind === "hostelNotice" && f.end < snapshot(0))
    invalid("Choose an expiry on or after today.");
  if (kind === "interview") f.student = source!.owner;
  if (
    kind === "seatingPlan" &&
    (Number(f.seats) > Number(source!.fields!.capacity) ||
      !log.some(
        (x) =>
          x.kind === "schedule" &&
          x.date === f.day &&
          x.batch === f.name &&
          x.value.endsWith(" · " + source!.fields!.code),
      ))
  )
    invalid(
      "Select the scheduled hall, course batch and date within capacity.",
    );
  if (
    kind === "periodLock" &&
    (f.end > snapshot(0) ||
      log.some(
        (x) =>
          x.kind === kind &&
          ["Pending", "Completed"].includes(x.status) &&
          x.fields!.start <= f.end &&
          x.fields!.end >= f.start,
      ))
  )
    invalid(
      "Choose a past or current period that has not been submitted or locked.",
    );
  if (
    kind === "staffRoll" &&
    (f.day > snapshot(0) ||
      log.some(
        (x) =>
          x.kind === kind &&
          x.fields?.faculty === f.faculty &&
          x.date === f.day,
      ))
  )
    invalid(
      "Choose today or an earlier day without an attendance entry for this employee.",
    );
  if (
    kind === "payrollRun" &&
    log.some(
      (x) =>
        x.kind === kind &&
        x.date.slice(0, 7) === f.day.slice(0, 7) &&
        ["Pending", "Completed"].includes(x.status),
    )
  )
    invalid("A payroll run already exists for this month.");
  if (kind === "leaveBalance" && !/^\d{1,3}(\.5)?$/.test(f.balance))
    invalid("Enter days remaining as a whole or half day.");
  if (kind === "drillRunbook") {
    if (!/^\d+$/.test(f.loss)) invalid("Enter data loss in minutes.");
    const mins = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3));
    f.elapsed = String(mins(f.to) - mins(f.from));
  }
  if (kind === "quoteRequest" && f.quoteA === f.quoteB)
    invalid("Provide two different quotations.");
  if (kind === "bus" && !routeStops(f.name).length)
    invalid("Enter at least one route stop.");
  if (
    ["staffPass", "pass"].includes(kind) &&
    !routeStops(source?.fields?.name ?? "").includes(f.stop)
  )
    invalid("Choose a boarding stop on this route.");
  if (kind === "admission" && process.env.CAMPUS_XYZ_PASSWORDS === "true") {
    if (
      f.enquiry &&
      (!log.some(
        (e) =>
          e.kind === "admissionEnquiry" &&
          e.fields?.code === f.enquiry &&
          e.fields.email.toLowerCase() === f.email.toLowerCase() &&
          e.fields.programme === f.programme,
      ) ||
        log.some(
          (e) =>
            e.kind === "admission" &&
            e.fields?.enquiry === f.enquiry &&
            ["Pending", "Completed"].includes(e.status),
        ))
    )
      invalid(
        "Choose an unused enquiry matching the applicant email and programme.",
      );
    if (!admissionSections(s).some((x) => x.programme === f.programme))
      invalid("Choose a programme with an active section.");
    if (f.verified !== "Verified")
      invalid(
        "Verify supporting documents before submitting an application for offer.",
      );
  }
  if (kind === "enrolApplicant") invalid("Enrolment is unavailable in the demo.");
  if (
    kind === "examPeriod" &&
    (f.start <= snapshot(0) ||
      log.some(
        (e) => e.kind === kind && ["Pending", "Completed"].includes(e.status),
      ))
  )
    invalid(
      "Choose a future period. Only one end-term exam period is allowed per term.",
    );
  if (kind === "gradingScale") {
    const final = schemeOf(log).final;
    if (
      !scaleBands(f.bands) ||
      !/^\d{1,3}$/.test(f.minimumFinal) ||
      Number(f.minimumFinal) > final
    )
      invalid(
        "Enter descending percentage/grade/points bands and a final threshold from 0 to " +
          final +
          ". Below the lowest band is F.",
      );
    if (
      log.some(
        (e) => e.kind === kind && ["Pending", "Completed"].includes(e.status),
      )
    )
      invalid("This term already has a pending or approved scale.");
  }
  if (kind === "drive") {
    if (
      f.minimumCgpa &&
      !/^(10(\.0{1,2})?|[0-9](\.\d{1,2})?)$/.test(f.minimumCgpa)
    )
      invalid("Enter a CGPA between 0 and 10.");
    if (f.maxBacklogs && !/^\d{1,3}$/.test(f.maxBacklogs))
      invalid("Enter a whole backlog limit.");
    if (/cgpa/i.test(f.eligibility) && !f.minimumCgpa)
      invalid("Enter a structured minimum CGPA.");
    if (/backlog/i.test(f.eligibility) && !f.maxBacklogs)
      invalid("Enter a structured backlog limit.");
    if (
      f.branches &&
      !f.branches
        .split(",")
        .every((b) =>
          directory(log).some(
            (a) => a.role === "student" && a.branch === b.trim(),
          ),
        )
    )
      invalid("Enter registered department codes.");
  }
  if (kind === "candidacy" && source) {
    const policy = source.fields!;
    if (
      policy.branches &&
      !policy.branches
        .split(",")
        .map((b) => b.trim())
        .includes(s.branch)
    )
      invalid("This drive is closed to your branch.");
    if (policy.minimumCgpa || policy.maxBacklogs) {
      const history = studentRecords(s, log).academicHistory;
      if (!history?.cgpa)
        invalid("Verified grades are required for this drive.");
      if (
        Number(history.cgpa) < Number(policy.minimumCgpa ?? 0) ||
        history.backlogs > Number(policy.maxBacklogs ?? Infinity)
      )
        invalid("Your verified grades do not meet the drive criteria.");
    }
  }
  if (kind === "launchDecision") {
    if (!["Go", "No-Go"].includes(f.decision))
      invalid("Choose a launch decision.");
    const requirements = log.filter(
      (e) => e.kind === "launchCheck" && canRead(s, e, log),
    );
    if (
      f.decision === "Go" &&
      (!requirements.length ||
        requirements.some(
          (plan) => !planProgress(plan, log, hostelDate(s))?.complete,
        ))
    )
      invalid(
        "Every launch requirement needs approved evidence before a Go decision.",
      );
    f.requirements = requirements.map((e) => e.id).join(",");
  }
  if (kind === "ledgerClose") Object.assign(f, reconcileReport(f, log));
  if (
    ["adjustmentRequest", "largeAdjustment"].includes(kind) &&
    !["Debit", "Credit"].includes(f.direction)
  )
    invalid("Choose debit or credit.");
  if (kind === "purchaseOrder") {
    if (!f.purchase) invalid("Select an approved purchase request.");
    if (f.vendor !== "V001") invalid("Select the approved pilot vendor V001.");
    const approval = log.find(
      (e) =>
        e.id === f.purchase &&
        e.kind.endsWith("Purchase") &&
        e.status === "Completed" &&
        canRead(s, e, log),
    );
    if (
      !approval ||
      approval.fields?.code !== f.approval ||
      approval.fields?.name !== f.name ||
      Number(approval.fields?.amount) < Number(f.amount)
    )
      invalid("Select a completed approval covering the order amount.");
    if (
      log.some(
        (e) =>
          e.kind === "purchaseOrder" &&
          e.fields?.purchase === f.purchase &&
          ["Completed", "Pending"].includes(e.status),
      )
    )
      invalid("This approval already has an order.");
  }
  if (kind === "drive" && f.end < hostelDate(s))
    invalid("The application deadline has passed.");
  if (kind === "drillPlan" && f.deadline < hostelDate(s))
    invalid("Choose today or a future drill date.");
  if (kind === "marksDeadline") {
    if (
      !log.some(
        (e) =>
          e.kind === "enrol" &&
          e.status === "Completed" &&
          e.term === s.activeTerm.id &&
          e.batch === f.name,
      )
    )
      invalid("Select an enrolled course batch.");
    if (f.deadline < hostelDate(s))
      invalid("Choose today or a later submission date.");
    const latest = log.findLast(
      (e) => e.kind === kind && e.fields?.name === f.name,
    );
    if ((input.previous ?? "") !== (latest?.id ?? ""))
      invalid("The deadline changed. Refresh the dashboard first.");
  }
  if (kind === "clearanceFollowUp") {
    if (
      log.findLast((e) => e.kind === "clearance" && e.owner === f.student)
        ?.value === "Verified"
    )
      invalid("This student is already verified.");
    if (
      log.some(
        (e) =>
          e.kind === kind &&
          e.fields?.student === f.student &&
          e.status === "Pending",
      )
    )
      invalid("A request is already pending for this student.");
  }
  if (kind === "attendanceContact" && f.day > hostelDate(s))
    invalid("Choose a contact date no later than today.");
  if (
    (kind === "evidenceRequest" || kind === "attendanceFollowUp") &&
    !directory(log).some((a) => a.userId === f.faculty && a.role === "faculty")
  )
    invalid("Select a teaching account to submit evidence.");
  if (
    kind === "evidence" &&
    f.requestCode &&
    !log.some(
      (e) =>
        e.kind === "evidenceRequest" &&
        e.fields?.code === f.requestCode &&
        e.fields?.faculty === s.userId,
    )
  )
    invalid("Select an evidence request assigned to you.");
  if (
    kind === "asset" &&
    f.order &&
    !log.some(
      (e) =>
        e.kind === "purchaseOrder" &&
        e.fields?.code === f.order &&
        e.status === "Completed" &&
        canRead(s, e, log),
    )
  )
    invalid("Select a confirmed delivery.");
  if (
    kind === "readiness" &&
    !log.some(
      (e) =>
        e.kind === "launchCheck" &&
        e.fields?.code === f.requirement &&
        canRead(s, e, log),
    )
  )
    invalid("Select an existing launch requirement.");
  if (
    kind === "recoveryTest" &&
    !log.some(
      (e) =>
        e.kind === "drillPlan" &&
        e.fields?.code === f.plan &&
        canRead(s, e, log),
    )
  )
    invalid("Select a scheduled drill.");
  if (kind.endsWith("Purchase")) {
    const amount = Number(f.amount);
    if (
      kind !==
      (amount <= 10000
        ? "smallPurchase"
        : amount <= 50000
          ? "mediumPurchase"
          : "largePurchase")
    )
      invalid("Select the correct purchase amount range.");
    if (amount > 10000 && f.quote1 === f.quote2)
      invalid("Supply two different quotes.");
    if (!["CSE", "ECE"].includes(s.branch))
      invalid("Submit through a department.");
  }
  if (
    (kind === "adjustmentRequest" && Number(f.amount) > 10000) ||
    (kind === "largeAdjustment" && Number(f.amount) <= 10000)
  )
    invalid("Choose the approval route for this amount.");
  if (
    kind === "campusNotice" &&
    ((f.audience &&
      !["All", "student", "faculty", "hod"].includes(f.audience)) ||
      (f.publishOn && (f.publishOn > f.end || f.publishOn < snapshot(0))))
  )
    invalid("Choose a valid audience and a publication date through expiry.");
  if (kind === "campusNotice" && f.end < snapshot(0))
    invalid("Choose a future expiry.");
  if (kind === "facility" && f.code.length > 100)
    invalid("Use a facility code up to 100 characters.");
  const same = log.filter(
    (x) =>
      inScope(s, x) &&
      x.kind === kind &&
      x.status !== "Withdrawn" &&
      x.status !== "Rejected",
  );
  if (
    f.code &&
    same.some((x) => x.fields?.code.toLowerCase() === f.code.toLowerCase())
  )
    invalid("This reference already exists for this term and department.");
  if (
    kind === "matriculation" &&
    same.some((x) => x.fields?.student === f.student)
  )
    invalid("This student already has a linked admission.");
  if (
    kind === "staffProfile" &&
    same.some((x) => x.fields?.faculty === f.faculty)
  )
    invalid("An appointment already exists for this employee this term.");
  if (
    kind === "staffLeave" &&
    same.some(
      (x) =>
        x.owner === s.userId &&
        x.fields!.start <= f.end &&
        f.start <= x.fields!.end,
    )
  )
    invalid("These dates overlap an existing staff leave request.");
  if (kind === "candidacy" && source!.fields!.end < change.at.slice(0, 10))
    invalid("The application deadline has passed.");
  if (
    d.steps &&
    source &&
    same.some(
      (x) =>
        x.owner === s.userId &&
        ((x.status === "Pending" &&
          (kind === "accommodation" ||
            kind === "pass" ||
            x.target === source.id)) ||
          (kind === "candidacy" && x.target === source.id)),
    )
  )
    invalid("An application already exists. Check your inbox.");
  const id = randomUUID();
  const label =
    [
      kind === "hostelFeeCheck" || kind.endsWith("Charge")
        ? source?.owner
        : undefined,
      source?.label,
      f.code,
      f.name,
      f.faculty,
      f.student,
      f.location,
      f.stop,
      f.start,
      f.day,
    ]
      .filter(Boolean)
      .join(" · ") || s.userId;
  const entry: Entry = {
    id,
    term: s.activeTerm.id,
    branch:
      s.role === "office"
        ? kind === "purchaseOrder"
          ? log.find((e) => e.id === f.purchase)!.branch
          : kind === "certificate"
            ? source!.branch
            : "HYD"
        : s.branch,
    owner: s.userId,
    semester: s.semester,
    batch: f.batch ?? "",
    kind,
    target:
      source?.id ?? (kind === "purchaseOrder" ? f.purchase : undefined) ?? id,
    fields: f,
    label,
    date: f.day ?? f.start ?? f.end ?? "",
    due: f.deadline,
    value:
      d.fields
        .filter(([key]) => f[key])
        .map(([key, label]) => label + " · " + f[key])
        .join("\n") +
      (kind === "ledgerClose"
        ? "\nMatched ₹" + f.matched + " · Variance ₹" + f.variance
        : ""),
    status: d.steps ? "Pending" : "Completed",
    history: [{ ...change, action: d.title, note: "" }],
  };
  if (kind.endsWith("Charge") && source) {
    entry.fields!.student = source.owner;
    entry.value = "Student · " + source.owner + "\n" + entry.value;
  }
  if (kind === "assignRoom") {
    const student = directory(log).find(
      (a) =>
        a.role === "student" &&
        a.userId === f.student &&
        (s.role === "office" || a.branch === s.branch),
    )!;
    const current = active(log, "accommodation").find(
      (x) => x.owner === student.userId,
    );
    if ((input.previous ?? "") !== (current?.id ?? ""))
      invalid(
        "The student's allocation changed. Refresh and review the current room.",
      );
    if (
      log.some(
        (x) =>
          x.kind === "accommodation" &&
          x.owner === student.userId &&
          x.status === "Pending",
      )
    )
      invalid("Review the pending room request in your inbox first.");
    // Keep one allocation history for student requests and warden assignments.
    entry.kind = "accommodation";
    entry.owner = student.userId;
    entry.branch = student.branch;
    entry.semester = persona(student, s.activeTerm).semester;
    entry.label = source!.label;
  }
  checkResource(s, entry, log, change.at.slice(0, 10));
  return entry;
}
export function areasFor(s: Session, log: Entry[]) {
  return [
    ...new Set(
      Object.values(catalog)
        .filter(
          (d) =>
            access(s, d.author, log) ||
            d.audience?.some((a) => access(s, a, log)) ||
            d.steps?.some(([a]) => access(s, a, log)),
        )
        .map((d) => d.area),
    ),
  ];
}
export function teachingSessions(
  instructor: Session,
  log: Entry[],
  start: string,
  end: string,
) {
  const sessions = new Map<
    string,
    { date: string; time: string; course: string }
  >();
  for (const a of directory(log)) {
    if (
      a.role !== "student" ||
      (a.branch !== instructor.branch && instructor.branch !== "SOE") ||
      !accountEnabled(a.userId)
    )
      continue;
    const source = academicEvents(
      studentRecords(persona(a, instructor.activeTerm), log),
    );
    for (const e of eventsBetween(source, dayKey(start), dayKey(end) + day)) {
      const batch = e.course?.subjectBatchId;
      if (
        e.kind !== "Classes" ||
        !batch ||
        !e.time ||
        !assigned(instructor, a.branch, batch, log)
      )
        continue;
      const date = new Date(e.date).toISOString().slice(0, 10);
      sessions.set([date, e.time, batch].join("/"), {
        date,
        time: e.time,
        course: e.title + " · " + batch,
      });
    }
  }
  return [...sessions.values()].sort((a, b) =>
    (a.date + a.time).localeCompare(b.date + b.time),
  );
}
function hostelDate(s: Session) {
  return snapshot(s.activeTerm.id === "term-spring" ? 1 : 0);
}

export function hostelRoster(s: Session, log: Entry[]) {
  if (!access(s, "hostel_warden", log)) return;
  const today = hostelDate(s);
  const rows = log.filter(
    (e) => catalog[e.kind]?.area === "Hostel" && canRead(s, e, log),
  );
  const rooms = new Map(
    rows.filter((e) => e.kind === "room").map((e) => [e.id, e.fields!.code]),
  );
  const names = new Map(
    directory(log)
      .filter(
        (a) =>
          a.role === "student" &&
          (s.role === "office" || a.branch === s.branch),
      )
      .map((a) => [a.userId, a.displayName]),
  );
  const passes = active(rows, "outpass")
    .filter((e) => e.fields!.start <= today)
    .sort((a, b) => a.fields!.end.localeCompare(b.fields!.end));
  const residents = active(rows, "accommodation")
    .map((e) => {
      const away = passes
        .filter((p) => p.owner === e.owner)
        .map((p) => ({ id: p.id, end: p.fields!.end }));
      return {
        id: e.owner,
        name: names.get(e.owner) ?? e.owner,
        room: rooms.get(e.target) ?? e.label,
        allocation: e.id,
        roomId: e.target,
        away,
      };
    })
    .sort(
      (a, b) =>
        a.room.localeCompare(b.room, undefined, { numeric: true }) ||
        a.name.localeCompare(b.name),
    );
  return {
    today,
    residents,
    reviewFees: !!catalog.hostelFeeCheck && access(s, "hostel_warden", log),
    names: Object.fromEntries(names),
  };
}

// Creating a plan completes the registration step only. Project progress
// from the responses visible to the current user, without changing the audit log.
function planProgress(plan: Entry, visible: Entry[], today: string) {
  const code = plan.fields?.code;
  let waiting: string;
  let fulfilled: string;
  let response: Entry | undefined;
  const activeResponse = (r: Entry) =>
    r.status === "Completed" || r.status === "Pending";
  switch (plan.kind) {
    case "attendanceFollowUp":
      waiting = "Awaiting contact";
      fulfilled = "Contact recorded";
      response = visible.findLast(
        (r) =>
          r.kind === "attendanceContact" &&
          r.target === plan.id &&
          activeResponse(r),
      );
      break;
    case "evidenceRequest":
      waiting = "Awaiting submission";
      fulfilled = "Evidence accepted";
      response = visible.findLast(
        (r) =>
          r.kind === "evidence" &&
          r.fields?.requestCode === code &&
          r.owner === plan.fields?.faculty &&
          activeResponse(r),
      );
      break;
    case "drillPlan":
      waiting = "Exercise due";
      fulfilled = "Recovery verified";
      response = visible.findLast(
        (r) =>
          r.kind === "recoveryTest" &&
          r.fields?.plan === code &&
          activeResponse(r),
      );
      break;
    case "launchCheck":
      waiting = "Evidence required";
      fulfilled = "Launch approved";
      response = visible.findLast(
        (r) =>
          r.kind === "readiness" &&
          r.fields?.requirement === code &&
          activeResponse(r),
      );
      break;
    default:
      return;
  }
  const complete = response?.status === "Completed";
  const overdue =
    !complete && !!plan.fields?.deadline && plan.fields.deadline < today;
  const label = complete
    ? fulfilled
    : response?.needsReply
      ? "Changes requested"
      : response
        ? "Awaiting review"
        : waiting;
  return {
    complete,
    overdue,
    response: response?.id,
    updated: response?.history.at(-1)?.at.slice(0, 10),
    label: overdue ? "Overdue · " + label : label,
  };
}
function admissionSections(s: Session) {
  if (
    process.env.CAMPUS_XYZ_PASSWORDS !== "true" ||
    !["admissions", "registrar"].includes(s.branch) ||
    s.role !== "office"
  )
    return [];
  return db()
    .prepare(
      "SELECT s.id,s.name,p.name AS programme,p.branch,s.semester FROM sections s JOIN programs p ON p.id=s.program WHERE s.term=?",
    )
    .all(s.activeTerm.id)
    .map((x) => ({
      id: String(x.id),
      name: String(x.name),
      programme: String(x.programme),
      branch: String(x.branch),
      semester: Number(x.semester),
    }));
}
export function campusData(s: Session, log: Entry[]) {
  const branch = log.filter(
    (e) =>
      (inScope(s, e) ||
        [
          "accommodation",
          "pass",
          "staffPass",
          "writeOff",
          "loan",
          "booking",
          "candidacy",
        ].includes(e.kind)) &&
      availableInTerm(s, e),
  );
  const people = directory(log).filter(
    (a) =>
      (s.role === "office" ||
        a.branch === s.branch ||
        (s.role === "exam_controller" && a.role === "student") ||
        (s.role === "hod" &&
          a.role === "faculty" &&
          a.branch === "SOE" &&
          log.some(
            (e) =>
              e.kind === "enrol" &&
              e.branch === s.branch &&
              assigned(persona(a, s.activeTerm), s.branch, e.batch, log),
          ))) &&
      accountEnabled(a.userId),
  );
  const forms = Object.entries(catalog).flatMap(([kind, d]) => {
    if (
      (process.env.CAMPUS_XYZ_PASSWORDS === "true" && kind === "procurement") ||
      s.activeTerm.id === "setup" ||
      !access(s, d.author, log)
    )
      return [];
    const targets = d.source
      ? branch
          .filter((x) => validTarget(s, kind, x, log))
          .map((x) => ({
            id: x.id,
            available: [
              "accommodation",
              "loan",
              "pass",
              "staffPass",
              "checkout",
            ].includes(kind)
              ? availability(x, branch)
              : undefined,
            stops: ["staffPass", "pass"].includes(kind)
              ? routeStops(x.fields!.name)
              : undefined,
            label:
              kind === "hostelFeeCheck" || kind.endsWith("Charge")
                ? x.owner + " · " + x.label
                : x.kind === "document"
                  ? x.owner +
                    " · " +
                    x.value.split("\n")[0] +
                    " · " +
                    x.id.slice(0, 8)
                  : x.label,
          }))
      : [];
    return [
      {
        kind,
        title: d.title,
        area: d.area,
        fields: d.fields.filter(
          ([key]) =>
            !["requestCode", "order"].includes(key) ||
            !!catalog.evidenceRequest,
        ),
        source: d.source,
        targets,
      },
    ];
  });
  const areas = areasFor(s, log);
  const subjects = (role: "faculty" | "student") =>
    forms.some((f) => f.fields.some((x) => x[2] === role))
      ? people
          .filter(
            (a) => a.role === role || (role === "faculty" && a.role === "hod"),
          )
          .map((a) => a.userId)
      : [];
  const faculty =
    s.role === "hod" || s.role === "faculty" || holdsOffice(s, "hr_officer")
      ? people
          .filter(
            (a) =>
              ((holdsOffice(s, "hr_officer") &&
                a.role !== "student" &&
                a.role !== "hod") ||
                a.role === "faculty" ||
                (a.role === "hod" &&
                  !(
                    (holdsOffice(s, "hr_officer") || s.role === "hod") &&
                    a.email &&
                    people.some(
                      (p) => p.email === a.email && p.role === "faculty",
                    )
                  ))) &&
              (s.role === "hod" ||
                a.userId === s.userId ||
                access(s, "hr_officer", log)),
          )
          .map((a) => {
            if (a.role !== "faculty" && a.role !== "hod")
              return {
                id: a.userId,
                name: a.displayName,
                workload: "—",
                observedOn: hostelDate(s),
                sessions: [],
                courses: [],
                designation:
                  branch.find(
                    (e) =>
                      e.kind === "staffProfile" &&
                      e.fields?.faculty === a.userId,
                  )?.fields?.designation ?? a.branch.replaceAll("_", " "),
              };
            const instructor = teachingSession(persona(a, s.activeTerm));
            const courses = people
              .filter((p) => p.role === "student")
              .flatMap((p) =>
                studentRecords(persona(p, s.activeTerm), log)
                  .courses.filter((c) =>
                    assigned(instructor, p.branch, c.subjectBatchId, log),
                  )
                  .map((c) => c.subjectName + " · " + c.subjectBatchId),
              );
            const sessions = teachingSessions(
              instructor,
              log,
              s.activeTerm.startsOn,
              s.activeTerm.endsOn,
            );
            const monday = weekStart(
              dayKey(snapshot(s.activeTerm.id === "term-spring" ? 1 : 0)),
            );
            const total = sessions
              .filter((t) => weekStart(dayKey(t.date)) === monday)
              .reduce((sum, t) => {
                const [start, end] = t.time.split(" – ");
                return sum + (end ? minutes(end) - minutes(start) : 0);
              }, 0);
            const appointment = branch.find(
              (e) =>
                e.kind === "staffProfile" && e.fields?.faculty === a.userId,
            );
            return {
              id: a.userId,
              name: a.displayName,
              workload: Math.floor(total / 60) + "h " + (total % 60) + "m",
              observedOn: snapshot(s.activeTerm.id === "term-spring" ? 1 : 0),
              sessions: a.userId === s.userId ? sessions : [],
              designation: appointment?.fields?.designation ?? "Faculty",
              courses: [...new Set(courses)],
            };
          })
      : [];
  const today =
    process.env.CAMPUS_XYZ_PASSWORDS === "true"
      ? snapshot(0)
      : new Date().toISOString().slice(0, 10);
  const visible = branch.filter((e) => canRead(s, e, log));
  const records = visible.map((e) => {
    const progress = planProgress(e, visible, today);
    const free = availability(e, branch);
    const state =
      e.kind === "loan" && e.status === "Completed" && !e.released
        ? (e.date < today ? "Overdue · " : "Due · ") + e.date
        : free !== undefined
          ? free + " available"
          : e.released
            ? e.kind === "accommodation"
              ? "Vacated"
              : e.kind === "outpass"
                ? "Returned"
                : "Returned / cancelled"
            : e.kind === "accommodation" &&
                e.status === "Completed" &&
                !active(branch, e.kind).some((x) => x.id === e.id)
              ? "Previous allocation"
              : e.status === "Pending"
                ? e.needsReply
                  ? "Changes requested"
                  : (catalog[e.kind].steps?.[stage(e)]?.[1] ?? e.status)
                : e.status !== "Completed"
                  ? e.status
                  : e.kind === "admissionEnquiry"
                    ? visible.some(
                        (a) =>
                          a.kind === "admission" &&
                          a.fields?.enquiry === e.fields?.code &&
                          ["Pending", "Completed"].includes(a.status),
                      )
                      ? "Application recorded"
                      : e.fields!.deadline < today
                        ? "Follow-up overdue"
                        : "Awaiting application"
                    : e.kind === "contact"
                      ? e.fields!.day > today
                        ? "Planned"
                        : "Held"
                      : e.kind === "launchDecision"
                        ? e.fields!.decision
                        : e.fields?.closed
                          ? "Closed"
                          : e.kind === "drive"
                            ? e.fields!.end < today
                              ? "Closed"
                              : "Open"
                            : e.kind === "project"
                              ? e.fields?.deadline && e.fields.deadline < today
                                ? "Milestone overdue"
                                : "Active"
                              : e.kind === "candidacy"
                                ? e.fields?.response || "Offer recorded"
                                : e.kind === "campusNotice"
                                  ? e.fields!.end < today
                                    ? "Expired"
                                    : e.fields!.publishOn > today
                                      ? "Scheduled"
                                      : "Published"
                                  : e.kind === "facility"
                                    ? "Registered"
                                    : !catalog[e.kind].steps
                                      ? "Recorded"
                                      : e.status;
    return {
      id: e.id,
      kind: e.kind,
      request: !!catalog[e.kind].steps,
      target: e.target,
      available: free,
      branch: e.branch,
      updated: e.history.at(-1)?.at.slice(0, 10),
      created: e.history[0].at.slice(0, 10),
      step: stage(e),
      title: catalog[e.kind].title,
      columns: catalog[e.kind].fields,
      stage: e.status,
      area: catalog[e.kind].area,
      label:
        e.kind === "counselling" ? "Appointment " + e.id.slice(0, 8) : e.label,
      manage:
        ["drive", "project"].includes(e.kind) &&
        e.status === "Completed" &&
        !e.fields?.closed &&
        e.owner === s.userId &&
        access(s, catalog[e.kind].author, log),
      respond:
        e.kind === "candidacy" &&
        e.status === "Completed" &&
        !!e.fields?.letter &&
        !e.fields.response &&
        e.owner === s.userId &&
        s.role === "student",
      printable: e.kind === "certificate" && holdsOffice(s, "registrar"),
      reads:
        e.kind === "campusNotice" &&
        e.status === "Completed" &&
        s.role === "office"
          ? Number(
              db()
                .prepare(
                  "SELECT COUNT(DISTINCT actor) AS n FROM notification_reads WHERE term=? AND item=? AND actor<>?",
                )
                .get(e.term, e.id + "/" + e.history.length, e.owner)?.n,
            )
          : undefined,
      values: e.fields!,
      progress,
      status:
        e.kind === "accommodation" &&
        e.status === "Pending" &&
        e.fields?.waitlist === "Yes" &&
        availability(branch.find((x) => x.id === e.target) ?? e, branch) === 0
          ? "Waitlisted"
          : e.kind === "asset" &&
              active(branch, "writeOff").some((x) => x.target === e.id)
            ? "Written off"
            : e.kind === "drillRunbook" && e.status === "Completed"
              ? e.fields!.elapsed +
                " min · " +
                (Number(e.fields!.elapsed) <= Number(e.fields!.target)
                  ? "Within target"
                  : "Over target")
              : (progress?.label ?? state),
      owner:
        catalog[e.kind].steps && e.kind !== "counselling" ? e.owner : undefined,
      release: releaseAction(s, e, log),
      revision: e.history.length,
    };
  });
  const students = subjects("student"),
    instructors = subjects("faculty"),
    selectable = new Set([
      ...students,
      ...instructors,
      ...faculty.map((a) => a.id),
    ]);
  return {
    batches:
      s.role === "student"
        ? log
            .filter(
              (e) =>
                e.kind === "enrol" &&
                e.owner === s.userId &&
                e.status === "Completed",
            )
            .map((e) => ({ id: e.batch, name: e.offer?.name }))
        : [],
    sections: admissionSections(s),
    budgets:
      holdsOffice(s, "purchasing") || holdsOffice(s, "finance_head")
        ? ["CSE", "ECE"].map((department) => ({
            department,
            remaining:
              100000 -
              log
                .filter(
                  (e) =>
                    e.term === s.activeTerm.id &&
                    e.branch === department &&
                    e.kind.endsWith("Purchase") &&
                    stage(e) >= 2 &&
                    ["Completed", "Pending"].includes(e.status),
                )
                .reduce((n, e) => n + Number(e.fields?.amount), 0),
          }))
        : [],
    today,
    accountLabels: Object.fromEntries(
      people
        .filter((a) => selectable.has(a.userId))
        .map((a) => [
          a.userId,
          a.displayName + " · " + a.branch + " · " + a.role.toUpperCase(),
        ]),
    ),
    hostel: hostelRoster(s, log),
    forms,
    areas,
    faculty,
    records,
    student: students,
    instructors,
  };
}
export type CampusData = ReturnType<typeof campusData>;

export function serviceReport(s: Session, log: Entry[]) {
  const rows = log.filter((e) => canRead(s, e, log));
  const metrics: { area: string; measure: string; total: number }[] = [];
  function add(area: string, measure: string, total: number) {
    metrics.push({ area, measure, total });
  }
  function count(kind: string, status?: Entry["status"]) {
    return rows.filter(
      (r) => r.kind === kind && (!status || r.status === status),
    ).length;
  }
  if (access(s, "registrar", log) || access(s, "admissions_officer", log)) {
    add("Admissions", "Applications", count("admission"));
    add(
      "Admissions",
      "Offers awaiting acceptance",
      rows.filter(
        (r) =>
          r.kind === "admission" && r.status === "Pending" && stage(r) === 1,
      ).length,
    );
    add("Admissions", "Accepted", count("admission", "Completed"));
    add("Admissions", "Rejected", count("admission", "Rejected"));
  }
  if (access(s, "registrar", log)) {
    add(
      "Admissions",
      "Linked student records",
      count("matriculation") + count("enrolApplicant"),
    );
    add(
      "Registrar",
      "Bonafide certificates issued",
      count("certificate", "Completed"),
    );
  }
  if (access(s, "hostel_warden", log)) {
    add(
      "Hostel",
      "Beds",
      rows
        .filter((r) => r.kind === "room")
        .reduce((n, e) => n + Number(e.fields!.capacity), 0),
    );
    add("Hostel", "Occupied beds", active(rows, "accommodation").length);
    add("Hostel", "Open complaints", count("hostelComplaint", "Pending"));
  }
  if (access(s, "librarian", log)) {
    const loans = active(rows, "loan");
    add("Library", "Copies", count("copy"));
    add("Library", "Outstanding loans", loans.length);
    const today =
      process.env.CAMPUS_XYZ_PASSWORDS === "true"
        ? snapshot(0)
        : new Date().toISOString().slice(0, 10);
    add("Library", "Overdue loans", loans.filter((r) => r.date < today).length);
  }
  if (access(s, "transport_officer", log))
    add("Transport", "Active passes", active(rows, "pass").length);
  if (access(s, "facilities_manager", log)) {
    add("Facilities", "Confirmed bookings", count("booking", "Completed"));
    add("Facilities", "Open maintenance requests", count("repair", "Pending"));
  }
  if (access(s, "inventory_officer", log)) {
    add("Inventory", "Assets", count("asset"));
    add("Inventory", "Checked out", active(rows, "checkout").length);
  }
  if (access(s, "placement_admin", log)) {
    add("Placements", "Drive applications", count("candidacy"));
    add("Placements", "Offers recorded", count("candidacy", "Completed"));
  }
  if (access(s, "accreditation_officer", log))
    add("Accreditation", "Accepted evidence", count("evidence", "Completed"));
  if (access(s, "research_officer", log)) {
    add("Research", "Projects", count("project"));
    add("Research", "Publications", count("publication"));
  }
  if (access(s, "alumni_officer", log))
    add("Alumni", "Graduate records", count("graduate"));
  if (s.role === "hod" || s.role === "faculty") {
    const staff = campusData(s, log).faculty;
    for (const p of staff)
      add("Faculty & HR", p.id + " · Assigned batches", p.courses.length);
  }
  return metrics;
}
