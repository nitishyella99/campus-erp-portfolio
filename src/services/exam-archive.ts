import { businessTime } from "./workflow-time";
import "server-only";
import { isDemo } from "./mode";
import { academicTerms, type Session } from "@/config/personas";
import { directory } from "./accounts";
import { assigned } from "./duties";
import { randomUUID } from "node:crypto";
import {
  accountEnabled,
  commit,
  readRegister,
  saveExamMarks,
  type Entry,
} from "./register";
import { persona } from "./session.service";
import { studentRecords } from "./student-records";

// Synthetic topics for the demo papers. Keep paper content out of student data.
const topics: Record<string, string[]> = {
  L401: [
    "Lamport clocks",
    "leader election",
    "replica consistency",
    "distributed transactions",
  ],
  L402: [
    "linear regression",
    "cross-validation",
    "decision trees",
    "model regularization",
  ],
  B401: [
    "message passing",
    "clock synchronization",
    "log replication",
    "failover testing",
  ],
  L403: [
    "access control",
    "digital signatures",
    "data integrity",
    "key management",
  ],
  L404: ["virtual machines", "object storage", "load balancing", "autoscaling"],
  L407: [
    "digital inclusion",
    "data privacy",
    "algorithmic fairness",
    "sustainable computing",
  ],
  L301: [
    "process scheduling",
    "deadlock prevention",
    "page replacement",
    "file allocation",
  ],
  L302: [
    "packet switching",
    "error correction",
    "routing",
    "congestion control",
  ],
  L303: [
    "tokenization",
    "recursive descent parsing",
    "type checking",
    "code optimization",
  ],
  E301: ["sampling", "quantization", "phase modulation", "channel coding"],
  E302: [
    "interrupts",
    "hardware timers",
    "serial communication",
    "real-time scheduling",
  ],
  EB303: [
    "diode rectification",
    "transistor biasing",
    "amplifier gain",
    "active filtering",
  ],
  E201: ["signal decomposition", "convolution", "Fourier analysis", "sampling"],
  E202: ["nodal analysis", "mesh analysis", "network equivalence", "resonance"],
};
function paper(batch: string, course: string, component: number) {
  const [a, b, c, d] = topics[batch] ?? [course, course, course, course];
  return [
    [
      `Explain the principles of ${a} with a worked example.`,
      `Illustrate ${b} with a labelled diagram. State two assumptions.`,
    ],
    [
      `Describe a practical application of ${c}. Show each step.`,
      `Explain how to evaluate ${d}. Identify two limitations.`,
    ],
    [a, b, c, d].map(
      (topic) =>
        `Explain ${topic} and solve a worked example. Discuss a limitation of your approach.`,
    ),
  ][component];
}
type Sitting = ReturnType<typeof studentRecords>["conducted"][number];
export type Exam = Omit<Sitting, "score" | "revision" | "locked"> & {
  branch: string;
  term: string;
  questions: string[];
  roster: {
    student: string;
    name: string;
    score: number | null;
    revision: number;
    locked: boolean;
  }[];
};

export function examArchive(session: Session) {
  if (session.role !== "faculty") return [];
  const exams = new Map<string, Exam>();
  for (const term of session.terms ?? academicTerms) {
    if (term.startsOn > session.activeTerm.endsOn) continue;
    if (!isDemo && term.id !== session.activeTerm.id) continue;
    const log = readRegister(term.id);
    for (const account of directory(log)) {
      if (account.role !== "student") continue;
      const { branch, userId, displayName } = account;
      for (const { score, revision, locked, ...sitting } of studentRecords(
        persona(account, term),
        log,
      ).conducted) {
        if (!isDemo && !assigned(session, branch, sitting.batch, log)) continue;
        const exam: Exam = exams.get(sitting.id) ?? {
          ...sitting,
          branch,
          term: term.name,
          roster: [],
          questions: isDemo
            ? paper(sitting.batch, sitting.name, sitting.component)
            : [],
        };
        if (assigned(session, branch, sitting.batch, log))
          exam.roster.push({
            student: userId,
            name: displayName,
            score,
            revision,
            locked:
              locked ||
              (!isDemo &&
                log.some(
                  (e) =>
                    e.kind === "examMark" &&
                    e.owner === userId &&
                    e.fields?.exam === sitting.id &&
                    e.status === "Pending",
                )),
          });
        exams.set(exam.id, exam);
      }
    }
  }
  return [...exams.values()].sort((a, b) => b.date.localeCompare(a.date));
}

type Sheet = {
  exam: string;
  rows: { student: string; score: number; revision: number }[];
};
export function publishExam(session: Session, input: Sheet) {
  if (
    session.role !== "faculty" ||
    !Array.isArray(input?.rows) ||
    !input.rows.length
  )
    return false;
  function validate() {
    if (!accountEnabled(session.userId)) return null;
    const exam = examArchive(session).find((e) => e.id === input.exam);
    if (!exam || input.rows.length > exam.roster.length) return null;
    const seen = new Set<string>();
    for (const row of input.rows) {
      const person = exam.roster.find((r) => r.student === row?.student);
      if (
        !person ||
        person.locked ||
        person.revision !== row.revision ||
        seen.has(row.student) ||
        !Number.isInteger(row.score) ||
        row.score < 0 ||
        row.score > exam.max
      )
        return null;
      seen.add(row.student);
    }
    return exam;
  }
  if (isDemo)
    return saveExamMarks(session.userId, () => (validate() ? input : null));

  // Re-check the entire roster within the register's write transaction. Each
  // student gets one reviewable mark. Only the final approval releases it.
  let entries: Entry[] | undefined;
  let index = 0;
  return !!commit(() => {
    if (!entries) {
      const exam = validate();
      if (!exam) return null;
      const people = directory();
      entries = [];
      for (const row of input.rows) {
        const profile = people.find(
          (a) => a.role === "student" && a.userId === row.student,
        );
        if (!profile) return null;
        const student = persona(profile, session.activeTerm);
        entries.push({
          id: randomUUID(),
          term: session.activeTerm.id,
          branch: student.branch,
          semester: student.semester,
          owner: student.userId,
          batch: exam.batch,
          kind: "examMark",
          target: [student.userId, exam.batch].join("/"),
          label: [
            student.displayName,
            student.userId,
            exam.name,
            exam.batch,
          ].join(" · "),
          date: exam.date,
          value: String(row.score),
          fields: { exam: exam.id, maxMarks: String(exam.max) },
          status: "Pending",
          history: [
            {
              actor: session.userId,
              role: session.role,
              at: businessTime(),
              action: "Submit end-term marks",
              note: row.score + " / " + exam.max,
            },
          ],
        });
      }
    }
    return entries[index++];
  }, input.rows.length);
}
