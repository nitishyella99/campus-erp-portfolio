import type { Actor, UserRole } from "./roles";
export type ViewPattern =
  "queue" | "matrix" | "ledger" | "pipeline" | "record" | "wizard";
export type SemanticTone =
  "neutral" | "info" | "positive" | "warning" | "danger";
export interface Blocker {
  code:
    | "FEE_HOLD"
    | "ATTENDANCE_HOLD"
    | "ATTENDANCE_LOCKED"
    | "POLICY_UNKNOWN"
    | "NOT_REQUIRED"
    | "INVALID_MARKS"
    | "EMPTY_SELECTION"
    | "SCOPE_MISMATCH"
    | "ACCESS_RESTRICTED";
  message: string;
}
export interface TransitionAction<S extends string = string> {
  id: string;
  from: readonly S[];
  to: S;
  roles: readonly UserRole[];
  confirm: boolean;
  reasonRequired: boolean;
  stepUpAuth: boolean;
}
export interface TransitionInput {
  action: string;
  actor: Actor;
  confirmed?: boolean;
  reason?: string;
  stepUpVerified?: boolean;
}
export interface AuditEntry {
  actor: Actor;
  at: string;
  action: string;
  from: string;
  to: string;
  reason?: string;
}
export interface WorkflowRecord<T, S extends string = string> {
  id: string;
  state: S;
  data: T;
  blockers: readonly Blocker[];
  audit: readonly AuditEntry[];
}
export interface StudentScope {
  studentId: string;
  termId: string;
}
