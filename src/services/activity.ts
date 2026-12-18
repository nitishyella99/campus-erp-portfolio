import { isGrievance } from "./workflow-time";
import "server-only";
import { directory } from "./accounts";
import { rules } from "./duties";
import { catalog } from "./catalog";
import { db, readRegister } from "./register";
import type { Session } from "./session.service";

export type Activity = {
  actor: string;
  at: string;
  area: string;
  action: string;
  detail: string;
};
export function systemActivity(s: Session) {
  if (s.role !== "system_admin") throw Error("Administrator required");
  const log = readRegister(s.activeTerm.id);
  const people = new Map(directory(log).map((p) => [p.userId, p.displayName]));
  const sql = db();
  if (
    !s.demo &&
    process.env.CAMPUS_XYZ_PASSWORDS === "true" &&
    sql.prepare("SELECT 1 FROM sqlite_master WHERE name='xyz_profile'").get()
  ) {
    for (const p of sql
      .prepare("SELECT profile,external_id FROM xyz_profile")
      .all()) {
      const name = people.get(String(p.profile));
      if (name) people.set(String(p.external_id), name);
    }
  }
  const login = new Map<string, string>();
  if (!s.demo && process.env.CAMPUS_XYZ_PASSWORDS === "true")
    for (const r of sql.prepare("SELECT login,profile FROM xyz_login").all())
      login.set(String(r.profile), String(r.login));
  function person(id: string) {
    const name = people.get(id);
    return name ? name + " · " + (login.get(id) ?? id) : id;
  }
  const events: Activity[] = [];
  const add = (
    actor: string,
    at: string,
    area: string,
    action: string,
    detail: string,
  ) => {
    events.push({
      actor: person(actor),
      at: new Date(at.includes("T") ? at : at.replace(" ", "T") + "Z")
        .toISOString()
        .slice(0, 19),
      area,
      action,
      detail,
    });
  };
  for (const e of log) {
    if (isGrievance(e.kind)) continue;
    const notice = [
      "notice",
      "announcement",
      "examNotice",
      "feeNotice",
      "settings",
      "bulletin",
      "campusNotice",
    ].includes(e.kind);
    const policy = [
      "attendanceReference",
      "creditLimit",
      "eligibilityPolicy",
      "paymentPolicy",
      "examFee",
    ].includes(e.kind);
    for (const h of e.history) {
      const marks =
        ["examMark", "marks", "assignmentGrade"].includes(e.kind) ||
        h.action === "Grade submission";
      const area = marks
        ? "Marks"
        : notice
          ? "Notices"
          : (catalog[e.kind]?.area ??
            rules[e.kind]?.domain ??
            "Administration");
      const detail = notice
        ? [
            e.batch || e.branch,
            e.fields?.name ??
              (e.kind === "announcement"
                ? person(e.owner)
                : e.value.slice(0, 120)),
          ].join(" · ")
        : policy
          ? e.value
          : [people.get(e.owner) ?? e.branch, e.batch, e.date]
              .filter(Boolean)
              .join(" · ");
      add(
        h.actor,
        h.at,
        area,
        h.action,
        detail || rules[e.kind]?.title || e.kind,
      );
    }
  }
  for (const r of sql
    .prepare("SELECT teacher,saved,exam,student,revision FROM exam_marks")
    .all())
    add(
      String(r.teacher),
      String(r.saved),
      "Marks",
      Number(r.revision) === 1 ? "Uploaded exam marks" : "Updated exam marks",
      [r.exam, person(String(r.student))].join(" · "),
    );
  if (!s.demo) {
    for (const r of sql
      .prepare("SELECT actor,subject,action,at FROM identity_history")
      .all())
      add(
        String(r.actor),
        String(r.at),
        "Accounts",
        String(r.action),
        person(String(r.subject)),
      );
    for (const r of sql
      .prepare("SELECT actor,action,details,stamp FROM structure_audit")
      .all()) {
      const fields = JSON.parse(String(r.details));
      const detail = [
        "name",
        "code",
        "branch",
        "batch",
        "date",
        "amount",
        "start",
        "end",
      ]
        .map((k) => fields[k])
        .filter(Boolean)
        .join(" · ");
      add(
        String(r.actor),
        String(r.stamp),
        "Institution",
        String(r.action),
        detail,
      );
    }
  }
  return events.reverse().sort((a, b) => b.at.localeCompare(a.at));
}
