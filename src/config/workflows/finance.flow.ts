import type {
  LedgerEntry,
  WaiverRequest,
  ClearanceStatus,
} from "@/types/finance";
import type { StudentScope, TransitionAction } from "@/types/workflow";
export function balance(entry: LedgerEntry) {
  return (
    entry.data.head.amountPaise - entry.data.paidPaise - entry.data.waivedPaise
  );
}
export function clearance(
  scope: StudentScope,
  entries: LedgerEntry[],
): ClearanceStatus {
  const balancePaise = entries
    .filter(
      (e) =>
        e.data.termId === scope.termId && e.data.studentId === scope.studentId,
    )
    .reduce((sum, e) => sum + balance(e), 0);
  return { ...scope, balancePaise, cleared: balancePaise === 0 };
}
export function installmentState(entry: LedgerEntry): LedgerEntry["state"] {
  const remaining = balance(entry);
  if (!Number.isSafeInteger(remaining) || remaining < 0)
    throw Error("Invalid installment balance");
  return remaining === 0
    ? "settled"
    : remaining === entry.data.head.amountPaise
      ? "due"
      : "partial";
}
export function settlementAction(
  state: LedgerEntry["state"],
  waiver: boolean,
): TransitionAction<LedgerEntry["state"]> {
  return {
    id: waiver ? "applyWaiver" : "pay",
    from: ["due", "partial"],
    to: state,
    roles: ["accounts_officer"],
    confirm: true,
    reasonRequired: false,
    stepUpAuth: false,
  };
}
export const waiverFlow: readonly TransitionAction<WaiverRequest["state"]>[] = [
  {
    id: "submit",
    from: ["draft"],
    to: "submitted",
    roles: ["student"],
    confirm: true,
    reasonRequired: false,
    stepUpAuth: false,
  },
  {
    id: "recommend",
    from: ["submitted"],
    to: "recommended",
    roles: ["hod"],
    confirm: true,
    reasonRequired: false,
    stepUpAuth: false,
  },
  {
    id: "approve",
    from: ["recommended"],
    to: "approved",
    roles: ["accounts_officer"],
    confirm: true,
    reasonRequired: false,
    stepUpAuth: false,
  },
  {
    id: "reject",
    from: ["submitted"],
    to: "rejected",
    roles: ["hod"],
    confirm: true,
    reasonRequired: true,
    stepUpAuth: false,
  },
  {
    id: "reject",
    from: ["recommended"],
    to: "rejected",
    roles: ["accounts_officer"],
    confirm: true,
    reasonRequired: true,
    stepUpAuth: false,
  },
];
