import type { StudentScope, WorkflowRecord } from "./workflow";
// All INR amounts are whole paise, including adjustments.
export interface FeeHead {
  id: string;
  kind: "tuition" | "exam" | "backlog" | "condonation";
  amountPaise: number;
  currency: "INR";
}
export type LedgerEntry = WorkflowRecord<
  StudentScope & {
    head: FeeHead;
    installment: number;
    dueOn: string;
    paidPaise: number;
    waivedPaise: number;
  },
  "due" | "partial" | "settled"
>;
export interface ClearanceStatus extends StudentScope { examClearance?:"blocked"|"allowed"|"unknown";
  balancePaise: number;
  cleared: boolean;
}
export type WaiverRequest = WorkflowRecord<
  StudentScope & { entryId: string; amountPaise: number },
  "draft" | "submitted" | "recommended" | "approved" | "rejected"
>;
