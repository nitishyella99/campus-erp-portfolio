import type { StudentScope, WorkflowRecord } from "./workflow";
export interface Term {
  id: string;
  name: string;
  startsOn: string;
  endsOn: string;
}
export interface CourseOffering {
  id: string;
  termId: string;
  code: string;
  title: string;
  credits: number;
  facultyId: string;
}
export type AttendanceMark = "P" | "A" | "L";
export interface AttendanceSession {
  id: string;
  offeringId: string;
  endsAt: string;
  locked: boolean;
  marks: Record<string, AttendanceMark>;
}
export interface AttendanceState extends StudentScope { examClearance?:"blocked"|"allowed"|"unknown";
  offeringId: string;
  percent: number;
  examOverride: boolean;
}
export type CondonationRequest = WorkflowRecord<
  StudentScope & { offeringId: string; percent: number },
  "draft" | "submitted" | "approved" | "rejected"
>;
