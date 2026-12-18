import { permission, type Route } from "./navigation";
import "server-only";
import { assigned } from "@/services/duties";
import { readRegister } from "@/services/register";
import type { Session } from "./personas";
import type { Issue } from "./issues";
import { routeTitles } from "./navigation";
import type { UserRole } from "@/types/roles";
import type { Priority } from "@/lib/workflow";
export type Item = {
  userId: string;
  branch: string;
  semester: number;
  termId: string;
  status: "Pending" | "Backlog";
  priority: Priority;
  date: string;
  role: Exclude<UserRole, "student">;
  route: Route;
  id: string;
  title: string;
  detail: string;
};
const items: Item[] = [
  {
    role: "faculty",
    userId: "faculty-demo",
    branch: "CSE",
    semester: 7,
    termId: "term-demo",
    route: "/academics/attendance",
    status: "Pending",
    priority: "High",
    date: "7 Dec",
    id: "AT-12",
    title: "Review unentered attendance",
    detail:
      "Distributed Systems · L401. Check two unentered sessions against the teaching register.",
  },
  {
    role: "faculty",
    userId: "faculty-demo",
    branch: "CSE",
    semester: 7,
    termId: "term-demo",
    route: "/exams/marks",
    status: "Pending",
    priority: "Normal",
    date: "5 Dec",
    id: "MK-23",
    title: "Check component marks",
    detail:
      "Machine Learning · L402. Review the mid-term component before departmental review.",
  },
  {
    role: "hod",
    userId: "hod-demo",
    branch: "CSE",
    semester: 7,
    termId: "term-demo",
    route: "/engagement",
    status: "Pending",
    priority: "High",
    date: "6 Dec",
    id: "LV-14",
    title: "Review institute activity leave",
    detail:
      "CSE · Review the activity dates and supporting evidence. Attendance is tracked separately.",
  },
  {
    role: "hod",
    userId: "hod-demo",
    branch: "CSE",
    semester: 7,
    termId: "term-demo",
    route: "/academics",
    status: "Pending",
    priority: "Normal",
    date: "4 Dec",
    id: "AC-32",
    title: "Review laboratory allocations",
    detail: "CSE · Check separate lecture and lab assignments for CS401.",
  },
  {
    role: "system_admin",
    userId: "admin-demo",
    branch: "Administration",
    semester: 7,
    termId: "term-demo",
    route: "/settings",
    status: "Pending",
    priority: "High",
    date: "7 Dec",
    id: "AD-27",
    title: "Review access settings",
    detail: "Check the department assignment for a new faculty demo account.",
  },
  {
    role: "system_admin",
    userId: "admin-demo",
    branch: "Administration",
    semester: 7,
    termId: "term-demo",
    route: "/engagement",
    status: "Pending",
    priority: "Normal",
    date: "5 Dec",
    id: "AD-35",
    title: "Review support routing",
    detail: "Check category assignments for the campus support desk.",
  },
  {
    role: "faculty",
    userId: "faculty-demo",
    branch: "CSE",
    semester: 7,
    termId: "term-demo",
    route: "/academics",
    id: "AC-11",
    title: "Check lab batch assignments",
    detail: "Review the CS401 lab roster separately from the lecture roster.",
    status: "Backlog",
    priority: "Low",
    date: "2 Dec",
  },
  {
    role: "hod",
    userId: "hod-demo",
    branch: "CSE",
    semester: 7,
    termId: "term-demo",
    route: "/engagement",
    id: "LV-09",
    title: "Review activity calendar",
    detail:
      "Check the department activity dates against the teaching calendar.",
    status: "Backlog",
    priority: "Low",
    date: "1 Dec",
  },
  {
    role: "system_admin",
    userId: "admin-demo",
    branch: "Administration",
    semester: 7,
    termId: "term-demo",
    route: "/settings",
    id: "AD-21",
    title: "Review department labels",
    detail: "Check display labels against the department directory.",
    status: "Backlog",
    priority: "Low",
    date: "2 Dec",
  },
];
function pendingFor(session: Session, route: Route = "/") {
  return items.filter(
    (item) =>
      item.role === session.role &&
      item.userId === session.userId &&
      item.branch === session.branch &&
      item.semester === session.semester &&
      item.termId === session.activeTerm.id &&
      permission(session.role, item.route).allowed &&
      (route === "/" ||
        route === item.route ||
        item.route.startsWith(route + "/")),
  );
}
export function issuesFor(session: Session, route: Route) {
  const me = session.displayName,
    rows: Issue[] = [];
  if (!session.demo || session.activeTerm.id !== "term-demo") return rows;
  const log = readRegister(session.activeTerm.id);
  for (const item of pendingFor(session, route)) {
    if (
      session.role === "faculty" &&
      !assigned(
        session,
        session.branch,
        item.id === "MK-23" ? "L402" : "L401",
        log,
      )
    )
      continue;
    if (
      item.id === "FN-17" &&
      log.some((e) => e.kind === "reconcile" && e.batch === "tuition-dec")
    )
      continue;
    if (
      item.id === "MK-23" &&
      log.some(
        (e) =>
          e.kind === "marks" && e.batch === "L402" && e.status !== "Rejected",
      )
    )
      continue;
    rows.push({
      ...item,
      status:
        item.status === "Backlog"
          ? "Backlog"
          : item.priority === "High"
            ? "In Progress"
            : "Todo",
      priority: item.priority === "Normal" ? "Medium" : item.priority,
      team: "academic",
      assignee: me,
      project: routeTitles[item.route],
      cycle: 12,
      estimate: 2,
      labels: ["Needs Review"],
      inbox: true,
    });
  }
  return rows;
}
