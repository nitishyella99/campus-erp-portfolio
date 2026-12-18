import type { AttendanceState } from "@/types/academics";
import type { ClearanceStatus } from "@/types/finance";
import type {
  Blocker,
  TransitionAction,
  TransitionInput,
  WorkflowRecord,
} from "@/types/workflow";
export function evaluateHolds(
  finance: ClearanceStatus,
  academic: AttendanceState,
): Blocker[] {
  if (
    finance.studentId !== academic.studentId ||
    finance.termId !== academic.termId
  )
    return [
      {
        code: "SCOPE_MISMATCH",
        message: "Clearance records belong to different students or terms.",
      },
    ];
  const holds: Blocker[] = [];
  if(finance.examClearance==="blocked")holds.push({code:"FEE_HOLD",message:"Fee clearance is blocked."})
if(academic.examClearance==="blocked")holds.push({code:"ATTENDANCE_HOLD",message:"Attendance clearance is blocked."})
if([finance,academic].some(x=>!x.examClearance || x.examClearance==="unknown"))holds.push({code:"POLICY_UNKNOWN",message:"Exam clearance is unconfirmed."})
return holds;
}
// Accept synthetic evidence only inside the demo. Production actors and challenges must be verified server-side.
export function transition<T, S extends string>(
  record: WorkflowRecord<T, S>,
  actions: readonly TransitionAction<S>[],
  input: TransitionInput,
  now: Date,
): WorkflowRecord<T, S> {
  const action = actions.find(
    (a) => a.id === input.action && a.from.includes(record.state),
  );
  if (!action) throw Error("Invalid transition");
  if (!action.roles.includes(input.actor.role)) throw Error("Role denied");
  if (record.blockers.length)
    throw Error(record.blockers.map((b) => b.code).join(", "));
  if (action.confirm && input.confirmed !== true)
    throw Error("Confirmation required");
  if (action.stepUpAuth && input.stepUpVerified !== true)
    throw Error("Step-up authentication required");
  const reason = input.reason?.trim();
  if (action.reasonRequired && !reason) throw Error("Remarks required");
  return {
    ...record,
    state: action.to,
    audit: [
      ...record.audit,
      {
        actor: { ...input.actor },
        action: action.id,
        at: now.toISOString(),
        from: record.state,
        to: action.to,
        reason,
      },
    ],
  };
}
