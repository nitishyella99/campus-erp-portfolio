import type { UserRole } from "@/types/roles";
import { tabs } from "@/student/data";
import type { Route } from "./navigation";
export type Item = {
  href: string;
  label: string;
  icon?: string;
  children?: string[][];
  workspace?: boolean;
};
export type Section = {
  title: string;
  source: Route;
  kinds: string[];
  lines: string[];
};
const section = (
  title: string,
  source: Route,
  kinds: string,
  lines = "",
): Section => ({
  title,
  source,
  kinds: kinds.split(" ").filter(Boolean),
  lines: lines.split(" ").filter(Boolean),
});
export const sections = {
  courses: section(
    "My Courses",
    "/academics",
    "resource progress",
    "Course Weekly",
  ),
  attendance: section(
    "Attendance",
    "/academics/attendance",
    "attendance correction",
    "Attendance",
  ),
  assignments: section(
    "Assignments & Assessments",
    "/academics",
    "assignment submission",
    "Assignment",
  ),
  duties: section("Examinations", "/exams", "duty", "Exam"),
  advising: section(
    "Academic advising",
    "/engagement",
    "mentoring notice",
    "Attendance",
  ),
  support: section(
    "Requests & Support",
    "/engagement",
    "event service grievance leave Attendance Leave staffSupport",
  ),
  curriculum: section(
    "Academics & Curriculum",
    "/academics",
    "allocation offer elective enrol progress resource assignment submission",
    "Course",
  ),
  timetable: section(
    "Timetable & Resources",
    "/academics",
    "timetable",
    "Weekly Class",
  ),
  assessments: section(
    "Assessments & Results",
    "/exams",
    "marks examMark",
    "Progress Exam",
  ),
  activity: section("System Activity", "/reports", ""),
  setup: section("Institution Setup", "/settings", "settings"),
  users: section(
    "Users & Permissions",
    "/administration",
    "account provision delegation",
  ),
  academic: section(
    "Academic Configuration",
    "/academics",
    "academicPolicy attendanceReference creditLimit",
  ),
  exams: section(
    "Exam Configuration",
    "/exams",
    "examPolicy eligibilityPolicy markScheme",
  ),
  finance: section("Finance Configuration", "/finance", "paymentPolicy"),
  campus: section("Campus Configuration", "/engagement", "campusPolicy"),
  workflows: section(
    "Workflows & Integrations",
    "/administration",
    "delegation",
  ),
  health: section("Audit Logs & System Health", "/reports", ""),
};
type Key = keyof typeof sections;
const link = (
  label: string,
  href: string,
  children: string[][] = [],
  icon?: string,
): Item => ({ label, href, children, icon });
const op = (key: Key, children: string[][] = []): Item =>
  link(sections[key].title, "/operations/" + key, children, key);
const campus = (name: string) => "/campus?area=" + encodeURIComponent(name);
const area = (name: string) => [name, campus(name)];
const reports = link("Reports & Analytics", "/reports");
const requests = ["My requests", "/inbox"];
const support = ["Support", "/engagement?tab=support"];
const activities = ["Events & clubs", "/engagement"];
const layout: Record<UserRole, Item[]> = {
  office: [],
  student: [
    link("Academics", "/academics", tabs.academics),
    link("Exams & Results", "/exams", tabs.exams),
    link("Finance & Fees", "/finance", [
      ["Ledger", "/finance"],
      tabs.finance[3],
    ]),
    link(
      "Campus Services",
      "/campus",
      ["Hostel", "Library", "Transport", "Facilities"]
        .map(area)
        .concat([activities, area("Communication")]),
      "campus",
    ),
    link(
      "Career & Placements",
      campus("Placements"),
      [
        ["Recruitment drives", campus("Placements")],
        ["Internships", "/engagement?tab=work&action=placement"],
      ],
      "career",
    ),
    link(
      "Documents",
      "/documents",
      [
        ["Office requests", "/engagement?tab=documents"],
        ["Payment receipts", "/documents?type=receipts"],
        ["Hall ticket", "/documents?type=ticket"],
        ["Grade sheets", "/documents?type=grades"],
      ],
      "documents",
    ),
    link(
      "Requests & Support",
      "/inbox",
      [
        requests,
        ["Leave applications", "/engagement?tab=leave"],
        support,
        ["Service requests", "/engagement?tab=work"],
      ],
      "support",
    ),
  ],
  faculty: [
    op("courses"),
    op("attendance"),
    op("assignments", [["Internal marks", "/exams/marks"]]),
    op("duties", [
      ["Exam timetable", "/exams"],
      ["Exam duties", "/operations/duties?register=1"],
    ]),
    link("Students & Advising", "/students", [
      ["Exam rankings", "/operations/advising"],
      ["Advising records", "/operations/advising?register=1"],
    ]),
    link("Leave & Workload", campus("Faculty & HR"), [], "workload"),
    link(
      "Communication",
      campus("Communication"),
      [["Post course notice", "/operations/courses?tab=Notices&action=notice"]],
      "/engagement",
    ),
    reports,
    op("support"),
  ],
  hod: [
    link("Students", "/students"),
    link("Faculty & Workload", campus("Faculty & HR"), [
      ["Leave requests", "/inbox?kind=staffLeave"],
    ]),
    op("curriculum", [
      ["Academic records", "/academics"],
      ["Department requests", "/engagement"],
      area("Communication"),
    ]),
    op("attendance", [["Attendance register", "/academics/attendance"]]),
    op("timetable", [area("Facilities"), area("Inventory")]),
    op("assessments", [
      ["Marks verification", "/exams/marks"],
      ["Published results", "/exams/results"],
    ]),
    link("Department Reports", "/reports"),
  ],
  exam_controller: [],
  accounts_officer: [],
  system_admin: [
    op("setup", [
      ["Academic structure", "/administration#structure"],
      ["Announcements", "/settings"],
    ]),
    op("users", [["Account directory", "/administration"]]),
    op("academic"),
    op("exams"),
    op("finance"),
    op("campus"),
    op("workflows"),
    op("health", [["Audit reports", "/reports"]]),
  ],
};
const names: Record<UserRole, string> = {
  office: "Office overview",
  student: "Overview / Today",
  faculty: "Overview / Today",
  hod: "Department Overview",
  exam_controller: "Examination Overview",
  accounts_officer: "Finance Overview",
  system_admin: "System Overview",
};
export function permittedSection(role: UserRole, key: string) {
  const href = "/operations/" + key;
  if (
    !Object.hasOwn(sections, key) ||
    (!layout[role].some(
      (l) => l.href === href || l.children?.some(([, path]) => path === href),
    ) &&
      !(key === "activity" && role === "system_admin"))
  )
    return;
  return sections[key as Key];
}
export function moduleLinks(role: UserRole, areas: string[]): Item[] {
  if (!layout[role].length) return [];
  const workspace = [
    link(names[role], "/"),
    role === "student"
      ? link("Notifications", "/notifications")
      : link("Inbox & Approvals", "/inbox"),
    role === "system_admin" ? op("activity") : link("Calendar", "/calendar"),
  ];
  const items = layout[role].map((l) => ({
    ...l,
    children: l.children?.filter(
      ([, url]) =>
        !url.startsWith("/campus?") || areas.some((a) => campus(a) === url),
    ),
  }));
  const extra = areas.filter(
    (a) =>
      !items.some(
        (l) =>
          l.href === campus(a) ||
          l.children?.some(([, url]) => url === campus(a)),
      ),
  );
  return [
    ...workspace.map((l) => ({ ...l, workspace: true })),
    ...items,
    ...(extra.length
      ? [link("Delegated services", campus(extra[0]), extra.map(area))]
      : []),
    link("My Profile", "/account"),
    ...(role === "faculty"
      ? [
          link(
            "Settings",
            "/account?section=preferences",
            [["Account & security", "/account?section=security"]],
            "preferences",
          ),
        ]
      : [
          link(
            "Preferences",
            "/account?section=preferences",
            [],
            "preferences",
          ),
          link(
            "Account & security",
            "/account?section=security",
            [],
            "security",
          ),
        ]),
    link("Help & support", "/account?section=help", [], "help"),
  ];
}
export function activeLink(
  links: readonly Item[],
  path: string,
  params: Pick<URLSearchParams, "get">,
) {
  const matches = (href: string) => {
    const [base, query] = href.split("?");
    if (base !== path) return -1;
    const pairs = Array.from(new URLSearchParams(query));
    return pairs.every(([k, v]) => params.get(k) === v) ? pairs.length : -1;
  };
  let parent: Item | undefined,
    child: string[] | undefined,
    best = -1;
  for (const item of links) {
    const score = matches(item.href);
    if (score > best) {
      parent = item;
      child = undefined;
      best = score;
    }
    for (const entry of item.children ?? []) {
      const match = matches(entry[1]);
      if (
        match > best ||
        (match >= 0 && entry[1] === item.href && parent === item)
      ) {
        best = match;
        parent = item;
        child = entry;
      }
    }
  }
  return { parent, child };
}
