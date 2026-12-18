import type {
  CampusRequest,
  RequestCategory,
  SlaPolicy,
} from "@/types/engagement";
import type { TransitionAction } from "@/types/workflow";
// Synthetic elapsed-hour policies. No business calendar is assumed.
export const policies: Record<RequestCategory, SlaPolicy> = {
  bonafide: { category: "bonafide", responseHours: 48, warningHours: 8 },
  leave: { category: "leave", responseHours: 24, warningHours: 4 },
  grievance: { category: "grievance", responseHours: 72, warningHours: 12 },
};
export function slaState(request: CampusRequest, now: Date) {
  if (request.state === "approved" || request.state === "rejected")
    return "closed";
  if (!request.data.dueAt) return "inactive";
  const hours = (Date.parse(request.data.dueAt) - now.getTime()) / 3600000;
  return hours <= 0
    ? "overdue"
    : hours <= policies[request.data.category].warningHours
      ? "warning"
      : "active";
}
const reviewers: Record<RequestCategory, TransitionAction["roles"]> = {
  bonafide: [],
  leave: ["faculty", "hod"],
  grievance: ["hod", "exam_controller", "accounts_officer"],
};
export function engagementFlow(
  category: RequestCategory,
): TransitionAction<CampusRequest["state"]>[] {
  const roles = reviewers[category];
  return [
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
      id: "review",
      from: ["submitted"],
      to: "in_review",
      roles,
      confirm: true,
      reasonRequired: false,
      stepUpAuth: false,
    },
    {
      id: "approve",
      from: ["in_review"],
      to: "approved",
      roles,
      confirm: true,
      reasonRequired: false,
      stepUpAuth: false,
    },
    {
      id: "reject",
      from: ["submitted", "in_review"],
      to: "rejected",
      roles,
      confirm: true,
      reasonRequired: true,
      stepUpAuth: false,
    },
  ];
}
