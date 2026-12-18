import { snapshot } from "@/student/data";
import { policies } from "@/config/workflows/engagement.flow";
import type { Entry } from "./register";

// Keep authentication/session expiry on wall time. Only business events use the pilot date.
export function businessTime() {
  const now = new Date().toISOString();
  return process.env.CAMPUS_XYZ_PASSWORDS === "true"
    ? snapshot(0) + now.slice(10)
    : now;
}

export function isGrievance(kind: string) {
  return [
    "counselling",
    "grievance",
    "Attendance",
    "Finance",
    "Examination",
    "Leave",
  ].includes(kind);
}
export function reviewDeadline(e: Entry) {
  if (e.due || e.status !== "Pending") return e.due;
  const hours = isGrievance(e.kind)
    ? policies.grievance.responseHours
    : ["leave", "staffLeave"].includes(e.kind)
      ? policies.leave.responseHours
      : policies.bonafide.responseHours;
  return new Date(Date.parse(e.history[0].at) + hours * 3600000).toISOString();
}

export function overdue(e: Entry, now: string) {
  const due = reviewDeadline(e);
  return (
    e.status === "Pending" &&
    !!due &&
    (due.length === 10 ? due < now.slice(0, 10) : due <= now)
  );
}
