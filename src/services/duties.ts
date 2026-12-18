import { isDemo } from "./mode";
import "server-only";
import {
  catalog,
  offices,
  holdsOffice,
  type PilotDuty,
  type Office,
} from "./catalog";
import { profiles, profileName } from "./accounts";
import type { UserRole } from "@/types/roles";
import type { Entry } from "./register";
import type { Session } from "@/config/personas";

export type Domain =
  "academics" | "exams" | "finance" | "engagement" | "administration";
type Scope =
  | "course"
  | "student"
  | "assignment"
  | "ledger"
  | "transaction"
  | "receipt"
  | "offer"
  | "publishedTerm"
  | "eligible"
  | "examForm"
  | "installment"
  | "system"
  | "account"
  | "delegate";
type Authority = UserRole | Office | PilotDuty;
type Step = [Authority, string];
type Rule = {
  domain: Domain;
  title: string;
  creator: Authority;
  scope: Scope;
  field: string;
  steps: Step[];
  options?: string[];
  dated?: boolean;
  single?: boolean;
  score?: boolean;
  private?: boolean;
};
const student = "student",
  faculty = "faculty",
  hod = "hod",
  exam = "exam_controller",
  finance = "accounts_officer",
  admin = "system_admin";
function rule(
  domain: Domain,
  title: string,
  creator: UserRole,
  scope: Scope,
  field: string,
  steps: Step[] = [],
  extra: Partial<Rule> = {},
): Rule {
  return { domain, title, creator, scope, field, steps, ...extra };
}
export const duties: string[] = [...offices];
export const rules: Record<string, Rule> = {
  ...Object.fromEntries(
    Object.entries(catalog).map(([kind, d]) => [
      kind,
      {
        domain: "engagement",
        title: d.title,
        creator: d.author,
        scope: "student",
        field: "Details",
        steps: d.steps ?? [],
      } satisfies Rule,
    ]),
  ),
  charge: rule("finance", "Fee assessment", finance, "student", "Amount"),
  payment: rule("finance", "Record payment", finance, "student", "Amount"),
  examFee: rule("administration", "Examination fee", admin, "system", "Amount"),
  campusEvent: rule(
    "administration",
    "Calendar event",
    admin,
    "system",
    "Event",
  ),
  holiday: rule(
    "administration",
    "Academic holiday",
    admin,
    "system",
    "Holiday",
  ),
  classChange: rule(
    "academics",
    "Class schedule change",
    faculty,
    "course",
    "Reason",
  ),
  correction: rule(
    "academics",
    "Request attendance correction",
    student,
    "course",
    "Reason for changing an absence to present",
    [
      [faculty, "Verify absence"],
      [hod, "Authorize correction"],
    ],
    { dated: true, single: true },
  ),
  attendance: rule(
    "academics",
    "Mark attendance",
    faculty,
    "course",
    "Attendance",
    [],
    {
      options: ["Present", "Absent", "Late", "On duty", "Medical leave"],
      dated: true,
      single: true,
    },
  ),
  assignment: rule(
    "academics",
    "Create assignment",
    faculty,
    "course",
    "Assignment title",
    [],
    { dated: true },
  ),
  assignmentGrade: rule(
    "academics",
    "Offline assignment grade",
    faculty,
    "assignment",
    "Marks",
  ),
  extension: rule(
    "academics",
    "Request assignment extension",
    student,
    "assignment",
    "Reason for extension",
    [[faculty, "Approve extension"]],
    { dated: true },
  ),
  submission: rule(
    "academics",
    "Submit assignment",
    student,
    "assignment",
    "Submission",
    [[faculty, "Grade submission"]],
    { single: true },
  ),
  resource: rule(
    "academics",
    "Publish course material",
    faculty,
    "course",
    "Study material or resource URL",
  ),
  progress: rule(
    "academics",
    "Update syllabus progress",
    faculty,
    "course",
    "Completed topics",
  ),
  creditLimit: rule(
    "academics",
    "Set term credit limit",
    admin,
    "system",
    "Maximum total credits per student this term",
  ),
  offer: rule(
    "academics",
    "Offer an elective",
    hod,
    "student",
    "Prerequisite and academic clearance evidence",
    [],
    { dated: true, private: true },
  ),
  enrol: rule(
    "academics",
    "Confirm elective registration",
    student,
    "offer",
    "Declaration",
    [],
    { single: true, options: ["I confirm this elective and scheduled class"] },
  ),
  elective: rule(
    "academics",
    "Apply for elective",
    student,
    "student",
    "Requested elective",
    [[hod, "Approve selection"]],
  ),
  timetable: rule(
    "academics",
    "Schedule additional class",
    hod,
    "course",
    "Time and room",
    [],
    { dated: true },
  ),
  allocation: rule(
    "academics",
    "Assign instructor",
    hod,
    "course",
    "Faculty account",
    [],
    { private: true },
  ),
  examMark: rule(
    "exams",
    "Examination marks",
    faculty,
    "course",
    "Examination score",
    [
      [hod, "Verify marks"],
      [exam, "Approve marks"],
      [
        process.env.CAMPUS_XYZ_PASSWORDS === "true" ? "registrar" : exam,
        "Publish marks",
      ],
    ],
    { single: true },
  ),
  marks: rule(
    "exams",
    "Submit internal marks",
    faculty,
    "course",
    "Internal mark",
    [
      [hod, "Verify marks"],
      [exam, "Approve marks"],
      [
        process.env.CAMPUS_XYZ_PASSWORDS === "true" ? "registrar" : exam,
        "Publish marks",
      ],
    ],
    { single: true, score: true },
  ),
  schedule: rule(
    "exams",
    "Publish exam schedule",
    exam,
    "course",
    "Time and venue",
    [],
    { dated: true },
  ),
  duty: rule(
    "exams",
    "Assign invigilation",
    exam,
    "course",
    "Duty time and venue for assigned instructor",
    [],
    { dated: true, private: true },
  ),
  transcript: rule(
    "exams",
    "Request term grade sheet",
    student,
    "publishedTerm",
    "Reason for request",
    [[exam, "Release term grade sheet"]],
    { single: true },
  ),
  ticket: rule(
    "exams",
    "Release regular hall ticket",
    exam,
    "eligible",
    "Verification reference",
    [],
    { single: true, private: true },
  ),
  eligibilityPolicy: rule(
    "exams",
    "Set regular exam attendance minimum",
    admin,
    "system",
    "Minimum percentage per registered subject (0–100, 0 disables the minimum)",
  ),
  registration: rule(
    "exams",
    "Submit exam registration",
    student,
    "examForm",
    "Declaration",
    [[exam, "Approve registration"]],
    { single: true, options: ["I confirm my selected track and subjects"] },
  ),
  revaluation: rule(
    "exams",
    "Request revaluation",
    student,
    "course",
    "Paper and reason",
    [[exam, "Process revaluation"]],
  ),
  supplementary: rule(
    "exams",
    "Request supplementary exam",
    student,
    "course",
    "Paper and reason",
    [[exam, "Process registration"]],
  ),
  clearance: rule(
    "finance",
    "Record exam fee clearance",
    finance,
    "student",
    "Exam clearance",
    [],
    { options: ["Pending", "Verified"] },
  ),
  noDues: rule(
    "finance",
    "Request no-dues clearance",
    student,
    "student",
    "Purpose",
    [
      ["hostel_warden", "Clear hostel"],
      ["librarian", "Clear library"],
      ["inventory_officer", "Clear stores"],
      // Live institutions have no finance head office; Accounts certifies.
      [
        process.env.CAMPUS_XYZ_PASSWORDS === "true" ? "finance_head" : finance,
        "Certify no dues",
      ],
    ],
    { single: true },
  ),
  scholarship: rule(
    "finance",
    "Apply for scholarship",
    student,
    "student",
    "Scholarship and eligibility",
    [
      [hod, "Recommend"],
      [finance, "Approve scholarship"],
    ],
  ),
  refund: rule(
    "finance",
    "Request refund",
    student,
    "ledger",
    "Payment reference and reason",
    [[finance, "Authorize refund"]],
  ),
  concession: rule(
    "finance",
    "Request concession",
    student,
    "ledger",
    "Reason",
    [[finance, "Approve concession"]],
  ),
  reconcile: rule(
    "finance",
    "Reconcile pending payment",
    finance,
    "transaction",
    "Settlement evidence reference",
    [],
    { single: true, private: true },
  ),
  receipt: rule(
    "finance",
    "Issue payment receipt",
    finance,
    "receipt",
    "Verification reference",
    [],
    { single: true, private: true },
  ),
  deadline: rule(
    "finance",
    "Set payment deadline",
    finance,
    "installment",
    "Reason for change",
    [],
    { dated: true },
  ),
  notice: rule(
    "engagement",
    "Publish course notice",
    faculty,
    "course",
    "Announcement",
  ),
  announcement: rule(
    "engagement",
    "Send individual student notice",
    hod,
    "student",
    "Announcement",
  ),
  examNotice: rule(
    "engagement",
    "Publish exam notice",
    exam,
    "student",
    "Announcement",
  ),
  feeNotice: rule(
    "finance",
    "Publish fee notice",
    finance,
    "student",
    "Announcement",
  ),
  mentoring: rule(
    "engagement",
    "Send mentoring feedback",
    faculty,
    "course",
    "Feedback",
  ),
  event: rule(
    "engagement",
    "Propose department event",
    faculty,
    "course",
    "Event and location",
    [[hod, "Approve event"]],
    { dated: true },
  ),
  join: rule(
    "engagement",
    "Join a club",
    student,
    "student",
    "Club",
    [["campus_admin", "Confirm membership"]],
    { options: ["Robotics club", "Literary society"] },
  ),
  register: rule(
    "engagement",
    "Register for event",
    student,
    "student",
    "Event",
    [["campus_admin", "Confirm registration"]],
    { options: ["Campus research day", "Design workshop"] },
  ),
  placement: rule(
    "engagement",
    "Apply for placement or internship",
    student,
    "student",
    "Opening",
    [["placement_admin", "Review application"]],
    { options: ["Campus placement drive", "Research internship"] },
  ),
  grievance: rule(
    "engagement",
    "Submit campus grievance",
    student,
    "student",
    "Issue",
    [
      ["support_admin", "Record investigation"],
      ["support_admin", "Resolve"],
    ],
  ),
  service: rule(
    "engagement",
    "Request campus service",
    student,
    "student",
    "Service and request",
    [["campus_admin", "Process request"]],
  ),
  leave: rule(
    "engagement",
    "Leave application",
    student,
    "student",
    "Leave details",
    [[hod, "Approve leave"]],
  ),
  document: rule(
    "engagement",
    "Office document",
    student,
    "student",
    "Document details",
    [["registrar", "Sanction request"]],
  ),
  Attendance: rule(
    "engagement",
    "Attendance grievance",
    student,
    "student",
    "Issue",
    [[hod, "Resolve"]],
  ),
  Examination: rule(
    "engagement",
    "Examination grievance",
    student,
    "student",
    "Issue",
    [[exam, "Resolve"]],
  ),
  Finance: rule(
    "engagement",
    "Financial grievance",
    student,
    "student",
    "Issue",
    [[finance, "Resolve"]],
  ),
  Leave: rule("engagement", "Leave grievance", student, "student", "Issue", [
    [hod, "Resolve"],
  ]),
  provision: rule(
    "administration",
    "Create staff account",
    admin,
    "system",
    "Role and department",
    [],
    { options: profiles.map(profileName) },
  ),
  account: rule(
    "administration",
    "Manage account access",
    admin,
    "account",
    "Access",
    [],
    { options: ["Enabled", "Disabled"] },
  ),
  delegation: rule(
    "administration",
    "Delegate responsibilities",
    admin,
    "delegate",
    "Assignment",
    [],
    { options: ["Assigned", "Revoked"] },
  ),
  attendanceReference: rule(
    "academics",
    "Set attendance planning reference",
    admin,
    "system",
    "Planning percentage for this term (1–100)",
  ),
  academicPolicy: rule(
    "academics",
    "Configure academic policy",
    admin,
    "system",
    "Department, programme or semester policy",
  ),
  markScheme: rule(
    "exams",
    "Set mark scheme",
    admin,
    "system",
    "Internal maximum / end-term maximum (for example 20/60)",
  ),
  examPolicy: rule(
    "exams",
    "Configure exam settings",
    admin,
    "system",
    "Examination policy",
  ),
  paymentPolicy: rule(
    "finance",
    "Configure payment settings",
    admin,
    "system",
    "Gateway mode",
    [],
    { options: ["Disabled", "Sandbox"] },
  ),
  campusPolicy: rule(
    "engagement",
    "Configure campus services",
    admin,
    "system",
    "Service policy",
  ),
  settings: rule(
    "administration",
    "Publish institutional announcement",
    admin,
    "system",
    "Institutional announcement",
  ),
};
export function assigned(
  s: Session,
  branch: string,
  batch: string,
  log: Entry[],
) {
  if (s.role !== "faculty" || !batch) return false;
  if (
    s.branch !== branch &&
    !(
      s.branch === "SOE" &&
      log.some(
        (e) =>
          e.kind === "enrol" &&
          e.status === "Completed" &&
          e.branch === branch &&
          e.batch === batch &&
          e.fields?.shared === "yes" &&
          e.offer?.instructor === s.userId,
      )
    )
  )
    return false;
  const allocation = log.findLast(
    (x) => x.kind === "allocation" && x.branch === branch && x.batch === batch,
  );
  if (allocation) return allocation.value === s.userId;
  const enrolled = log.find(
    (e) => e.kind === "enrol" && e.branch === branch && e.batch === batch,
  );
  if (enrolled) return enrolled.offer?.instructor === s.userId;
  if (!isDemo) return false;
  // Initial demo teaching loads. Explicit allocations above take priority.
  if (s.userId === "hod-demo") return ["B401", "L403", "L302"].includes(batch);
  if (s.userId === "hod-ece") return ["E302", "E201"].includes(batch);
  if (s.userId === "faculty-ece")
    return ["E301", "E302", "EB303", "E201", "E202"].includes(batch);
  return (
    s.userId === "faculty-demo" &&
    ["L401", "L402", "L404", "L301", "L303"].includes(batch)
  );
}
export function responsible(
  s: Session,
  row: Entry,
  who: Authority,
  log: Entry[],
) {
  if (s.role === "office")
    return (
      holdsOffice(s, who) ||
      (who === "accounts_officer" && s.branch === "finance_head")
    );
  if (who === "faculty") return assigned(s, row.branch, row.batch, log);
  if (who === "hod") return s.role === "hod" && s.branch === row.branch;
  if (duties.includes(who))
    return (
      s.branch === row.branch &&
      log.findLast(
        (x) =>
          x.kind === "delegation" && x.owner === s.userId && x.batch === who,
      )?.value === "Assigned"
    );
  return s.role === who;
}
