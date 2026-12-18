import type { AttendanceSession, CondonationRequest } from "@/types/academics";
import type { Blocker, TransitionAction } from "@/types/workflow";
export function attendanceLocked(
  session: AttendanceSession,
  now: Date,
  lockHours?: number,
) {
  return (
    session.locked ||
    (lockHours !== undefined &&
      !(now.getTime() < Date.parse(session.endsAt) + lockHours * 3600000))
  );
}
export function condonationBlockers(enabled = false): Blocker[] {
  return enabled
    ? []
    : [
        {
          code: "POLICY_UNKNOWN",
          message:
            "Condonation applications are unavailable until eligibility rules are confirmed.",
        },
      ];
}
export const condonationFlow: readonly TransitionAction<
  CondonationRequest["state"]
>[] = [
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
    id: "approve",
    from: ["submitted"],
    to: "approved",
    roles: ["hod"],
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
];
