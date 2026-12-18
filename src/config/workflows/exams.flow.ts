import type {
  ExamRegistration,
  MarkSheetRow,
  ExamSubject,
} from "@/types/exams";
import type { Blocker, TransitionAction } from "@/types/workflow";
export const requiredClearance = {
  regular: ["FEE_HOLD", "ATTENDANCE_HOLD"],
makeup:[],photocopy:[],revaluation:[],
backlog: ["FEE_HOLD", "ATTENDANCE_HOLD"],
} satisfies Record<ExamSubject["attempt"], Blocker["code"][]>;
export function registrationBlockers(
  subjects: ExamSubject[],
  holds: readonly Blocker[],
): Blocker[] {
  if (!subjects.length)
    return [{ code: "EMPTY_SELECTION", message: "Select a subject." }];
  const required = new Set<Blocker["code"]>(
    subjects.flatMap((s) => requiredClearance[s.attempt]),
  );
  return holds.filter(
    (h) => h.code === "SCOPE_MISMATCH" || h.code==="POLICY_UNKNOWN" || required.has(h.code),
  );
}
export function markBlockers(score: number | null, maximum: number): Blocker[] {
  return score !== null &&
    Number.isFinite(score) &&
    Number.isFinite(maximum) &&
    maximum > 0 &&
    score >= 0 &&
    score <= maximum
    ? []
    : [
        {
          code: "INVALID_MARKS",
          message: "Enter a score within the assessment bounds.",
        },
      ];
}
export const registrationFlow: readonly TransitionAction<
  ExamRegistration["state"]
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
    roles: ["exam_controller"],
    confirm: true,
    reasonRequired: false,
    stepUpAuth: false,
  },
  {
    id: "reject",
    from: ["submitted"],
    to: "rejected",
    roles: ["exam_controller"],
    confirm: true,
    reasonRequired: true,
    stepUpAuth: false,
  },
];

export const marksFlow: readonly TransitionAction<MarkSheetRow["state"]>[] = [
  {
    id: "enter",
    from: ["draft", "entered"],
    to: "entered",
    roles: ["faculty"],
    confirm: false,
    reasonRequired: false,
    stepUpAuth: false,
  },
  {
    id: "review",
    from: ["entered"],
    to: "reviewed",
    roles: ["hod"],
    confirm: true,
    reasonRequired: false,
    stepUpAuth: false,
  },
  {
    id: "freeze",
    from: ["reviewed"],
    to: "frozen",
    roles: ["exam_controller"],
    confirm: true,
    reasonRequired: false,
    stepUpAuth: true,
  },
];
