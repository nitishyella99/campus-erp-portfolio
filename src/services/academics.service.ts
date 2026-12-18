import type {
  AttendanceMark,
  AttendanceSession,
  AttendanceState,
  CondonationRequest,
  CourseOffering,
} from "@/types/academics";
import type { Actor } from "@/types/roles";
import type { TransitionInput } from "@/types/workflow";
import {

  attendanceLocked,
  condonationBlockers,
  condonationFlow,
} from "@/config/workflows/academics.flow";
import type { FinanceService } from "./finance.service";
import { transition } from "./blocker.service";
export class AcademicsService {
  private attendance: AttendanceState;
  private request: CondonationRequest;
  private session: AttendanceSession;
  constructor(
    readonly finance: FinanceService,
    percent = 74.6,
  ) {
    this.attendance = {
      ...finance.scope,
      offeringId: "offering-demo",
      percent,
      examOverride: false,
    };
    this.session = {
      id: "session-demo",
      offeringId: this.attendance.offeringId,
      endsAt: "2026-10-01T10:00:00Z",
      locked: false,
      marks: {},
    };
    this.request = {
      id: "condonation-demo",
      state: "draft",
      data: {
        ...finance.scope,
        offeringId: this.attendance.offeringId,
        percent,
      },
      blockers: condonationBlockers(),
      audit: [],
    };
  }
  async getCourses(): Promise<CourseOffering[]> {
    return [
      {
        id: this.attendance.offeringId,
        termId: this.attendance.termId,
        title: "Example course",
        code: "DEMO101",
        credits: 3,
        facultyId: "faculty-demo",
      },
    ];
  }
  async getAttendance(): Promise<AttendanceState> {
    return { ...this.attendance };
  }
  async getSession(): Promise<AttendanceSession> {
    return structuredClone(this.session);
  }
  async markAttendance(mark: AttendanceMark, actor: Actor, now = new Date()) {
    if (actor.role !== "faculty") throw Error("Role denied");
    if (attendanceLocked(this.session, now)) throw Error("ATTENDANCE_LOCKED");
    // The reported percentage remains independent of one unfinalized session.
    this.session.marks[this.attendance.studentId] = mark;
    return this.getSession();
  }
  async getCondonation(): Promise<CondonationRequest> {
    return structuredClone(this.request);
  }
  async dispatchCondonation(input: TransitionInput, now = new Date()) {
    const next = transition(this.request, condonationFlow, input, now);
    this.request = next;
    return this.getCondonation();
  }
}
