import type { UserRole, RolePermission } from "@/types/roles";
import type { ViewPattern } from "@/types/workflow";
export const routeTitles = {
  "/documents": "Documents",
  "/print/transcript/[id]": "Term grade sheet",
  "/inbox": "Inbox & Approvals",
  "/notifications": "Notifications",
  "/calendar": "Calendar",
  "/students": "Student records",
  "/account": "My profile",
  "/campus": "University services",
  "/print/certificate/[id]": "Bonafide certificate",
  "/": "Overview / Today",
  "/engagement/notices": "Notices",
  "/academics": "Academics",
  "/academics/attendance": "Attendance",
  "/exams": "Exams & Results",
  "/exams/marks": "Mark sheets",
  "/exams/results": "Results",
  "/finance": "Finance & Fees",
  "/engagement": "Engagement & Campus",
  "/administration": "Administration",
  "/settings": "Settings",
  "/reports": "Reports & Analytics",
  "/print/hall-ticket/[id]": "Hall ticket",
  "/print/receipt/[id]": "Receipt",
} as const;
export type Route = keyof typeof routeTitles;
const shared = {
  "/inbox": "queue",
  "/notifications": "record",
  "/account": "record",
} as const;
const calendar = { "/calendar": "record" } as const;
const overview = {
  ...shared,
  "/": "queue",
  "/reports": "record",
  "/engagement": "queue",
} as const;
const teaching = {
  ...overview,
  ...calendar,
  "/campus": "record",
  "/students": "record",
  "/academics": "queue",
  "/academics/attendance": "matrix",
  "/exams": "record",
  "/exams/marks": "matrix",
} as const;
export const navigation: Record<
  UserRole,
  Partial<Record<Route, ViewPattern>>
> = {
  office: {},
  student: {
    ...shared,
    "/campus": "record",
    "/print/certificate/[id]": "record",
    "/documents": "record",
    "/print/transcript/[id]": "record",
    ...calendar,
    "/": "record",
    "/academics": "queue",
    "/academics/attendance": "matrix",
    "/exams": "wizard",
    "/exams/results": "record",
    "/finance": "ledger",
    "/engagement": "wizard",
    "/engagement/notices": "queue",
    "/print/hall-ticket/[id]": "record",
    "/print/receipt/[id]": "record",
  },
  faculty: teaching,
  hod: { ...teaching, "/exams/results": "record" },
  exam_controller: {},
  accounts_officer: {},
  system_admin: {
    ...overview,
    "/academics": "record",
    "/exams": "record",
    "/finance": "record",
    "/administration": "record",
    "/settings": "record",
  },
};
export function permission(role: UserRole, route: Route): RolePermission {
  const view = Object.hasOwn(navigation[role], route)
    ? navigation[role][route]
    : undefined;
  return {
    role,
    allowed: !!view,
    views: view ? [view] : [],
    fields: { reference: view ? "read" : "hidden" },
  };
}
