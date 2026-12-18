import "server-only";
import { readRegister } from "./register";
import type { UserRole } from "@/types/roles";
import { isDemo } from "./mode";
function account(
  userId: string,
  role: UserRole,
  branch: string,
  semesters: [number, number],
  displayName: string,
  label: string,
  email = role + "@campus.example",
) {
  return {
    userId,
    role,
    branch,
    department: branch,
    semesters,
    displayName,
    label,
    email,
  };
}
export const accounts = isDemo
  ? [
      account(
        "22CS104",
        "student",
        "CSE",
        [7, 6],
        "Venkateshwarlu Subrahmanyam K.",
        "Student · 22CS104",
      ),
      account(
        "23EC207",
        "student",
        "ECE",
        [5, 4],
        "Anika R. Patel",
        "Student · 23EC207",
        "student2@campus.example",
      ),
      account(
        "faculty-demo",
        "faculty",
        "CSE",
        [7, 6],
        "Faculty member",
        "Faculty · CSE",
      ),
      account("hod-demo", "hod", "CSE", [7, 6], "Department head", "HOD · CSE"),
      account(
        "admin-demo",
        "system_admin",
        "Administration",
        [7, 6],
        "System Admin",
        "System Admin",
      ),
      account(
        "faculty-ece",
        "faculty",
        "ECE",
        [5, 4],
        "ECE faculty",
        "Faculty · ECE",
        "faculty-ece@campus.example",
      ),
      account(
        "hod-ece",
        "hod",
        "ECE",
        [5, 4],
        "ECE department head",
        "HOD · ECE",
        "hod-ece@campus.example",
      ),
    ]
  : [];
// Only staff profiles in this catalogue can be provisioned. Enrolments are separate.
export const profiles = accounts.filter(
  (a) => a.role !== "student" && a.role !== "system_admin",
);
export function profileName(a: (typeof profiles)[number]) {
  return a.role.replaceAll("_", " ") + " · " + a.branch;
}
export function directory(log?: ReturnType<typeof readRegister>) {
  const added = (log ?? readRegister("global")).flatMap((row) => {
    if (row.kind !== "provision" || row.term !== "global") return [];
    const template = profiles.find((a) => profileName(a) === row.value);
    if (!template) return [];
    const id = "staff-" + row.id.slice(0, 12);
    return [
      {
        ...template,
        userId: id,
        displayName: template.displayName + " · " + id,
        email: id + "@campus.example",
      },
    ];
  });
  return [...accounts, ...added];
}
