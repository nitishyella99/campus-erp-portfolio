import type {
  ExamCycle,
  ExamRegistration,
  ExamSubject,
  MarkSheetRow,
  ResultSummary,
} from "@/types/exams";
import type { TransitionInput } from "@/types/workflow";
import {
  markBlockers,
  marksFlow,
  registrationBlockers,
  registrationFlow,
} from "@/config/workflows/exams.flow";
import type { AcademicsService } from "./academics.service";
import { evaluateHolds, transition } from "./blocker.service";

export class ExamsService {
  private registration: ExamRegistration;
  private row: MarkSheetRow;
  constructor(private readonly academics: AcademicsService) {
    const base = { ...academics.finance.scope, cycleId: "cycle-demo" };
    this.registration = {
      id: "registration-demo",
      state: "draft",
      data: {
        ...base,
        subjects: [
          {
            offeringId: "offering-demo",
            sourceTermId: base.termId,
            attempt: "regular",
          },
        ],
      },
      blockers: [],
      audit: [],
    };
    this.row = {
      id: "marks-demo",
      state: "draft",
      data: { ...base, offeringId: "offering-demo", score: null, maximum: 100 },
      blockers: [],
      audit: [],
    };
  }
  async getCycle(): Promise<ExamCycle> {
    return {
      id: this.row.data.cycleId,
      termId: this.row.data.termId,
      name: "Demo examinations",
      registrationOpen: true,
    };
  }
  async getRegistration(
    subjects: ExamSubject[] = this.registration.data.subjects,
  ): Promise<ExamRegistration> {
    const [fees, attendance] = await Promise.all([
      this.academics.finance.getClearance(),
      this.academics.getAttendance(),
    ]);
    const holds = evaluateHolds(fees, attendance);
    return structuredClone({
      ...this.registration,
      data: { ...this.registration.data, subjects },
      blockers: registrationBlockers(subjects, holds),
    });
  }
  async dispatchRegistration(
    input: TransitionInput,
    subjects?: ExamSubject[],
    now = new Date(),
  ) {
    if (subjects && input.action !== "submit")
      throw Error("Subject choices are locked");
    const previous = this.registration;
    const record = await this.getRegistration(subjects);
    if (previous !== this.registration) throw Error("Registration changed");
    this.registration = transition(record, registrationFlow, input, now);
    return structuredClone(this.registration);
  }
  async getMarks(): Promise<MarkSheetRow> {
    return structuredClone(this.row);
  }
  async dispatchMarks(
    input: TransitionInput,
    score?: number,
    now = new Date(),
  ) {
    if (score !== undefined && input.action !== "enter")
      throw Error("Use mark entry to change the score");
    const data = { ...this.row.data, score: score ?? this.row.data.score };
    this.row = transition(
      { ...this.row, data, blockers: markBlockers(data.score, data.maximum) },
      marksFlow,
      input,
      now,
    );
    return this.getMarks();
  }
  async getResults(): Promise<ResultSummary> {
    return {
      ...this.academics.finance.scope,
      cycleId: this.row.data.cycleId,
      published: false,
      credits: 0,
      gradePointAverage: null,
    };
  }
}
