import type { ViewPattern } from "./workflow";
export const roles = [
  "office",
  "student",
  "faculty",
  "hod",
  "exam_controller",
  "accounts_officer",
  "system_admin",
] as const;
export type UserRole = (typeof roles)[number];
export type FieldAccess = "hidden" | "read" | "write" | "masked";
export interface RolePermission {
  role: UserRole;
  allowed: boolean;
  views: readonly ViewPattern[];
  fields: Readonly<Record<string, FieldAccess>>;
}
export interface Actor {
  id: string;
  role: UserRole;
}
