import type { StudentScope, WorkflowRecord } from "./workflow";
export interface ExamCycle {
  id: string;
  termId: string;
  name: string;
  registrationOpen: boolean;
}
export type AttemptType = "regular" | "backlog" | "makeup" | "photocopy" | "revaluation";
export interface ExamSubject {
  offeringId: string;
  attempt: AttemptType;
  sourceTermId: string;
}
export type ExamRegistration = WorkflowRecord<
  StudentScope & { cycleId: string; subjects: ExamSubject[] },
  "draft" | "submitted" | "approved" | "rejected"
>;
export type MarkSheetRow = WorkflowRecord<
  StudentScope & {
    cycleId: string;
    offeringId: string;
    score: number | null;
    maximum: number;
  },
  "draft" | "entered" | "reviewed" | "frozen"
>;
export interface ResultSummary extends StudentScope {
  cycleId: string;
  published: boolean;
  credits: number;
  gradePointAverage: number | null;
}
