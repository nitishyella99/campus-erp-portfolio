import type { StudentScope, WorkflowRecord } from "./workflow";
export type RequestCategory = "bonafide" | "leave" | "grievance";
export type CampusRequest = WorkflowRecord<
  StudentScope & {
    category: RequestCategory;
    subject: string;
    dueAt: string | null;
  },
  "draft" | "submitted" | "in_review" | "approved" | "rejected"
>;
export interface Notice {
  id: string;
  termId: string;
  title: string;
  publishedAt: string;
}
export interface SlaPolicy {
  category: RequestCategory;
  responseHours: number;
  warningHours: number;
}
