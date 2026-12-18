import "server-only";
import { academicHistory } from "./grade-record";
import { netCharges } from "./office-ledger";
import { createHash } from "node:crypto";
import { docs } from "@/student/documents";
import { schemeOf } from "@/lib/mark-scheme";
import { isDemo } from "./mode";
import { directory } from "./accounts";
import {
  db,
  assignmentBrief,
  assignmentMax,
  examMarks,
  readRegister,
  type Entry,
} from "./register";
import { dayKey, snapshot } from "@/student/data";

import type { Session } from "@/config/personas";
import type { RequestRow } from "@/student/ui";
import type { Ledger } from "@/student/ledger";
import type { Ticket } from "@/student/examData";
function course(
  subjectCode: string,
  subjectName: string,
  facultyName: string,
  credits: string,
  subjectBatchId: string,
  counts: [number, number, number, number, number, number, number, boolean],
) {
  const [
    attendedLecture,
    absentLecture,
    percentageOfLec,
    medicalLeave,
    specialLeave,
    instituteLevelLeave,
    notEntered,
    locked,
  ] = counts;
  return {
    subjectCode,
    subjectName,
    facultyName,
    credits,
    subjectBatchId,
    attendedLecture,
    absentLecture,
    percentageOfLec,
    medicalLeave,
    specialLeave,
    instituteLevelLeave,
    notEntered,
    locked,
  };
}
const offerings = [
  [
    course("CS401", "Distributed Systems", "Dr. Mira Rao", "3.00", "L401", [
      28,
      9,
      75.7,
      1,
      0,
      0,
      2,
      true,
    ]),
    course("CS402", "Machine Learning", "Dr. Dev Sen", "3.50", "L402", [
      31,
      8,
      79.5,
      0,
      1,
      0,
      0,
      true,
    ]),
    course(
      "CS401",
      "Distributed Systems Lab",
      "Department head (CSE)",
      "1.00",
      "B401",
      [12, 4, 75, 0, 0, 1, 1, false],
    ),
    course(
      "CS403",
      "Information Security",
      "Department head (CSE)",
      "3.00",
      "L403",
      [23, 10, 69.7, 2, 0, 0, 0, true],
    ),
    course("CS404", "Cloud Computing", "Dr. Priya Roy", "3.00", "L404", [
      24,
      8,
      75,
      0,
      0,
      0,
      1,
      false,
    ]),
    course("HS407", "Technology & Society", "J. Gupta", "2.00", "L407", [
      20,
      8,
      71.4,
      0,
      0,
      0,
      0,
      true,
    ]),
  ],
  [
    course("CS301", "Operating Systems", "Dr. Mira Rao", "4.00", "L301", [
      34,
      6,
      85,
      0,
      1,
      0,
      0,
      true,
    ]),
    course(
      "CS302",
      "Computer Networks",
      "Department head (CSE)",
      "3.00",
      "L302",
      [28, 7, 80, 1, 0, 0, 0, true],
    ),
    course("CS303", "Compiler Design", "Dr. Dev Sen", "3.50", "L303", [
      27,
      9,
      75,
      0,
      0,
      0,
      0,
      true,
    ]),
  ],
];

const ledgers: Ledger[] = [
  {
    label: "Academic tuition",
    clearance: "Pending",
    StudentPayable: 12500000,
    StudentPaid: 7500000,
    Pending: 5000000,
    Excess: 0,
    concessionAmount: 500000,
    installments: {
      installmentAmt1: 5000000,
      installmentAmt2: 2500000,
      installmentAmt3: 5000000,
    },
    dates: ["1 Jul", "1 Sep", "15 Dec"],
    transactions: [
      {
        id: "tuition-dec",
        channel: "Online",
        date: "6 Dec",
        amount: 5000000,
        status: "Pending",
        invoice: "Unknown",
        receipt: false,
      },
      {
        id: "tuition-sep",
        channel: "Offline",
        date: "1 Sep",
        amount: 2500000,
        status: "Settled",
        invoice: "Unavailable",
        receipt: false,
      },
      {
        id: "tuition-jul",
        channel: "Online",
        date: "1 Jul",
        amount: 5000000,
        status: "Settled",
        invoice: "Generated",
        receipt: true,
      },
    ],
  },
  {
    label: "Hostel accommodation",
    clearance: "Clear",
    StudentPayable: 6000000,
    StudentPaid: 6200000,
    Pending: 0,
    Excess: 200000,
    concessionAmount: null,
    installments: { installmentAmt1: 3000000, installmentAmt2: 3000000 },
    dates: ["1 Jul", "1 Oct"],
    transactions: [
      {
        id: "hostel-oct",
        channel: "Online",
        date: "1 Oct",
        amount: 3200000,
        status: "Settled",
        invoice: "Generated",
        receipt: true,
      },
      {
        id: "hostel-jul",
        channel: "Offline",
        date: "1 Jul",
        amount: 3000000,
        status: "Settled",
        invoice: "Unknown",
        receipt: false,
      },
    ],
  },
];

const initial: RequestRow[] = [
  {
    kind: "document",
    name: "Bonafide Certificate",
    date: "5 Dec",
    status: "Pending",
    amount: 5000,
    checks: ["Approved", "Pending", "Pending", "Unavailable"],
  },
  {
    kind: "leave",
    name: "Medical leave",
    date: "2 Dec",
    period: "3 – 4 Dec 2026",
    status: "Approved",
    audit: [
      "2 Dec · Application submitted",
      "3 Dec · Approved by leave office",
    ],
  },
  {
    kind: "document",
    name: "Migration Certificate",
    date: "24 Nov",
    amount: null,
    status: "Submitted",
    checks: ["Pending", "Unknown", "Unknown", "Unknown"],
  },
];

type Publication =
  | {
      released: "allowed";
      sgpa: string;
      cgpa: string;
      grades: string[];
      creditsEarned: string;
      marks: number[][];
    }
  | { released: "not_published" | "unknown" };
const records: Publication[] = [
  { released: "not_published" },
  {
    released: "allowed",
    sgpa: "8.40",
    cgpa: "8.23",
    grades: ["A", "A", "A+"],
    creditsEarned: "10.50",
    marks: [
      [16, 17, 49],
      [15, 16, 51],
      [19, 17, 50],
    ],
  },
];

type Track = "Regular" | "Backlog" | "Makeup" | "Photocopy" | "Revaluation";
type ExamRecord = {
  subjects: Partial<Record<Track, number[]>>;
  regularAmount: number | null;
  backlogAmount: number | null;
  practicalFee: number | null;
  lateFee: number | null;
  makeupFees: number | null;
  photocopyFee: number | null;
  revaluationFee: number | null;
  declaration: string;
  payment: string;
  approval: string;
};
const base: ExamRecord = {
  subjects: {},
  regularAmount: null,
  backlogAmount: null,
  practicalFee: null,
  lateFee: null,
  makeupFees: null,
  photocopyFee: null,
  revaluationFee: null,
  declaration: "Unknown",
  payment: "Unknown",
  approval: "Unknown",
};
const forms: Record<string, ExamRecord> = {
  "0-0": {
    ...base,
    subjects: { Regular: [0, 1, 2, 3, 4, 5] },
    regularAmount: 150000,
    practicalFee: 30000,
    lateFee: 0,
    declaration: "Pending",
  },
  "0-1": {
    ...base,
    subjects: { Backlog: [1], Makeup: [2] },
    backlogAmount: 50000,
    makeupFees: 35000,
  },
  "1-1": {
    ...base,
    subjects: { Photocopy: [0, 1], Revaluation: [2] },
    photocopyFee: 10000,
    revaluationFee: 60000,
  },
};

const ece = [
  [
    course("EC301", "Digital Communications", "M. Roy", "3.00", "E301", [
      30,
      3,
      90.9,
      0,
      1,
      0,
      0,
      true,
    ]),
    course(
      "EC302",
      "Embedded Systems",
      "S. Devi & ECE department head",
      "3.50",
      "E302",
      [26, 4, 86.7, 1, 0, 0, 1, false],
    ),
    course("EC303", "Analog Circuits Lab", "P. Das", "1.50", "EB303", [
      15,
      2,
      88.2,
      0,
      0,
      0,
      0,
      true,
    ]),
  ],
  [
    course(
      "EC201",
      "Signals and Systems",
      "M. Roy & ECE department head",
      "4.00",
      "E201",
      [25, 5, 83.3, 0, 0, 0, 0, true],
    ),
    course("EC202", "Network Theory", "P. Das", "3.00", "E202", [
      32,
      3,
      91.4,
      0,
      0,
      0,
      0,
      true,
    ]),
  ],
];
type Notice = [
  string,
  "Academics" | "Examinations" | "Finance",
  string,
  string,
];
type Enrollment = {
  userId: string;
  branch: string;
  semester: number;
  termId: string;
  courses: (typeof offerings)[number];
  attendance: string;
  tasks: string[][];
  notices: Notice[];
  requests: RequestRow[];
  ledgers: Ledger[];
  result: Publication;
  ticketId: string;
  hold: boolean;
  dues: "not_initiated" | "pending" | "unknown";
  examForms: ExamRecord[];
};
function paid(label: string, amount: number, id: string, date: string): Ledger {
  return {
    label,
    StudentPayable: amount,
    StudentPaid: amount,
    Pending: 0,
    Excess: 0,
    concessionAmount: null,
    clearance: "Clear",
    installments: { installmentAmt1: amount },
    dates: [date],
    transactions: [
      {
        id,
        amount,
        date,
        channel: "Online",
        status: "Settled",
        invoice: "Generated",
        receipt: true,
      },
    ],
  };
}
const enrollments: Enrollment[] = [
  {
    userId: "22CS104",
    branch: "CSE",
    semester: 7,
    termId: "term-demo",
    courses: offerings[0],
    attendance: "74.6%",
    tasks: [
      ["Consensus protocol analysis", "0", "8 Dec", "Pending", "23:59"],
      ["Classification report", "1", "10 Dec", "Pending", "17:00"],
      ["Cloud architecture proposal", "4", "12 Dec", "Pending", "23:59"],
    ],
    notices: [
      [
        "End-term examination timetable",
        "Examinations",
        "7 Dec",
        "Check Exams for the CSE timetable. Hall ticket release is shown separately.",
      ],
      [
        "Project review schedule",
        "Academics",
        "4 Dec",
        "Semester 7 project reviews begin on 10 December in the computing block.",
      ],
      [
        "End of teaching period",
        "Academics",
        "2 Dec",
        "Classes for semester 7 end on 11 December.",
      ],
    ],
    requests: initial,
    ledgers,
    result: records[0],
    ticketId: "dec-2026",
    hold: true,
    dues: "not_initiated",
    examForms: [forms["0-0"]],
  },
  {
    userId: "22CS104",
    branch: "CSE",
    semester: 6,
    termId: "term-spring",
    courses: offerings[1],
    attendance: "80.3%",
    tasks: [],
    notices: [
      [
        "Semester 6 results available",
        "Examinations",
        "9 Jun",
        "Open Autonomous Results to see your released marks.",
      ],
    ],
    requests: [],
    ledgers: [
      paid("Academic tuition", 11500000, "cs6-tuition", "5 Jan"),
      paid("Hostel accommodation", 5500000, "cs6-hostel", "5 Jan"),
    ],
    result: records[1],
    ticketId: "cs6-may",
    hold: false,
    dues: "unknown",
    examForms: [forms["0-1"], forms["1-1"]],
  },
  {
    userId: "23EC207",
    branch: "ECE",
    semester: 5,
    termId: "term-demo",
    courses: ece[0],
    attendance: "88.9%",
    tasks: [
      ["Microcontroller lab journal", "1", "9 Dec", "Pending", "17:00"],
      ["Modulation worksheet", "0", "11 Dec", "Pending", "23:59"],
    ],
    notices: [
      [
        "ECE practical exam rooms",
        "Examinations",
        "6 Dec",
        "Semester 5 practicals will take place in Electronics Lab 2.",
      ],
      [
        "Circuit design review",
        "Academics",
        "3 Dec",
        "Bring your circuit diagrams to the 9 December lab.",
      ],
    ],
    requests: [
      {
        name: "Special leave",
        kind: "leave",
        date: "1 Dec",
        period: "5 Dec 2026",
        status: "Pending",
        audit: ["1 Dec · Application received"],
      },
      {
        name: "Transfer Certificate",
        kind: "document",
        date: "21 Nov",
        status: "Pending",
        checks: ["Pending", "Unknown", "Unknown", "Unavailable"],
      },
    ],
    ledgers: [
      paid("Academic tuition", 9850000, "ec5-tuition", "10 Jul"),
      paid("Hostel accommodation", 4800000, "ec5-hostel", "11 Jul"),
    ],
    result: { released: "not_published" },
    ticketId: "ec5-dec",
    hold: false,
    dues: "pending",
    examForms: [
      {
        ...base,
        subjects: { Regular: [0, 1, 2] },
        regularAmount: 120000,
        practicalFee: 20000,
      },
    ],
  },
  {
    userId: "23EC207",
    branch: "ECE",
    semester: 4,
    termId: "term-spring",
    courses: ece[1],
    attendance: "87.7%",
    tasks: [],
    notices: [
      [
        "Signals and Systems results",
        "Examinations",
        "12 Jun",
        "Semester 4 component marks have been released.",
      ],
    ],
    requests: [],
    ledgers: [
      paid("Academic tuition", 9500000, "ec4-tuition", "9 Jan"),
      paid("Hostel accommodation", 4500000, "ec4-hostel", "9 Jan"),
    ],
    result: {
      released: "allowed",
      sgpa: "8.71",
      cgpa: "8.55",
      grades: ["A+", "A"],
      creditsEarned: "7.00",
      marks: [
        [18, 17, 50],
        [17, 19, 52],
      ],
    },
    ticketId: "ec4-may",
    hold: false,
    dues: "unknown",
    examForms: [
      { ...base, subjects: { Regular: [0, 1] }, regularAmount: 110000 },
    ],
  },
];
// Derive every live balance from committed, student-scoped register entries.
// An unassessed category has no ledger, not an implied clearance.
function feeLedgers(log: Entry[]) {
  const result: Ledger[] = [];
  for (const category of ["Academic", "Hostel", "Transport", "Library"]) {
    const rows = log.filter(
      (e) =>
        e.status === "Completed" &&
        e.batch === category &&
        (e.kind === "charge" || e.kind === "payment"),
    );
    if (!rows.length) continue;
    const ledger: Ledger = {
      label:
        category === "Academic"
          ? "Academic tuition"
          : category === "Hostel"
            ? "Hostel accommodation"
            : category + " fees",
      clearance: "Unknown",
      StudentPayable: 0,
      StudentPaid: 0,
      Pending: 0,
      Excess: 0,
      concessionAmount: null,
      installments: {},
      dates: [],
      transactions: [],
    };
    for (const row of rows) {
      const amount = Math.round(Number(row.value) * 100);
      if (
        !Number.isSafeInteger(amount) ||
        amount < 0 ||
        (amount === 0 && row.kind !== "charge")
      )
        throw Error("Invalid ledger amount");
      if (row.kind === "charge") {
        if (row.fields?.award !== undefined) {
          const award = Math.round(Number(row.fields.award) * 100);
          if (!Number.isSafeInteger(award) || award < 0)
            throw Error("Invalid tuition award");
          ledger.concessionAmount = (ledger.concessionAmount ?? 0) + award;
        }
        ledger.StudentPayable += amount;
        ledger.dates.push(row.date);
        ledger.installments[`installmentAmt${ledger.dates.length}`] = amount;
      } else {
        ledger.transactions.unshift({
          id: row.id,
          reference: row.fields?.reference,
          invoiceId: row.fields?.invoiceId,
          channel: row.fields?.channel === "Online" ? "Online" : "Offline",
          amount,
          date: row.date || row.history[0].at.slice(0, 10),
          status:
            row.fields?.cancelled === "true"
              ? "Reversed"
              : row.fields?.attemptStatus === "failed"
                ? "Failed"
                : "Pending",
          invoice: row.fields?.invoiceId ? "Generated" : "Unknown",
          receipt: false,
        });
      }
    }
    ledger.Pending = ledger.StudentPayable;
    ledger.clearance = ledger.Pending ? "Pending" : "Clear";
    result.push(ledger);
  }
  return result;
}

export function studentRecords(
  s: Session,
  register = readRegister(s.activeTerm.id),
) {
  if (s.role !== "student") throw Error("Student account required");
  const enrollment: Enrollment | undefined = !isDemo
    ? {
        userId: s.userId,
        branch: s.branch,
        semester: s.semester,
        termId: s.activeTerm.id,
        courses: [],
        attendance: "No sessions",
        tasks: [],
        notices: [],
        requests: [],
        ledgers: [],
        result: { released: "not_published" },
        ticketId: s.activeTerm.id,
        hold: false,
        dues: "not_initiated",
        examForms: [],
      }
    : enrollments.find(
        (e) =>
          s.role === "student" &&
          e.userId === s.userId &&
          e.branch === s.branch &&
          e.semester === s.semester &&
          e.termId === s.activeTerm.id,
      );
  if (!enrollment) throw Error("Student enrollment unavailable");
  const { courses, examForms, ...rest } = structuredClone(enrollment);
  const published: { batch: string; name: string; score: string }[] = [];

  const announcement = register.findLast((e) => e.kind === "settings")?.value;
  const log = register.filter(
    (e) =>
      e.owner === s.userId &&
      e.semester === s.semester &&
      e.branch === s.branch,
  );
  if (!isDemo) rest.ledgers = feeLedgers(netCharges(log));
  const baseCount = courses.length;
  const limit = register.findLast((e) => e.kind === "creditLimit")?.value;

  for (const e of log)
    if (
      e.kind === "enrol" &&
      e.status === "Completed" &&
      e.offer &&
      !courses.some((c) => c.subjectBatchId === e.batch)
    ) {
      const o = e.offer;
      courses.push(
        course(o.code, o.name, o.instructor, o.credits, o.batch, [
          0,
          0,
          0,
          0,
          0,
          0,
          1,
          false,
        ]),
      );
    }
  if (!isDemo && courses.length) {
    const people = directory(register);
    for (const c of courses) {
      const instructor =
        register.findLast(
          (e) =>
            e.kind === "allocation" &&
            e.status === "Completed" &&
            e.branch === s.branch &&
            e.batch === c.subjectBatchId,
        )?.value ?? c.facultyName;
      c.facultyName =
        people.find((a) => a.userId === instructor)?.displayName ?? instructor;
    }
    const fee = register.findLast(
      (e) => e.kind === "examFee" && e.status === "Completed",
    );
    examForms.push({
      ...base,
      subjects: { Regular: courses.map((_, i) => i) },
      regularAmount: fee ? Math.round(Number(fee.value) * 100) : null,
    });
  }
  const recurring = log.filter(
    (e) =>
      e.kind === "enrol" && e.status === "Completed" && e.fields?.allocation,
  );
  const precision = recurring.length ? 2 : 1;
  if (recurring.length) rest.attendance = "N/A";
  const sessionTimes = new Map<string, string>();
  if (
    process.env.CAMPUS_XYZ_PASSWORDS === "true" &&
    !isDemo &&
    db().prepare("SELECT 1 FROM sqlite_master WHERE name='xyz_source'").get()
  ) {
    for (const row of db()
      .prepare("SELECT body FROM xyz_source WHERE kind='session'")
      .all()) {
      const source = JSON.parse(String(row.body));
      sessionTimes.set(source.session_id, source.starts_at.slice(11, 16));
    }
  }
  const rolls: { batch: string; date: string; slot: string; label: string }[] =
    [];
  const corrected = new Set(
    log
      .filter((e) => e.kind === "correction" && e.status === "Completed")
      .map((e) => e.batch + "/" + e.date + "/" + (e.fields?.sessionSlot ?? "")),
  );
  const credits =
    courses.reduce(
      (total, c) => total + Math.round(Number(c.credits) * 100),
      0,
    ) / 100;
  for (const e of log) {
    const i = courses.findIndex((c) => c.subjectBatchId === e.batch),
      c = courses[i];
    const date = e.history[0].at.slice(0, 10);
    if (
      [
        "Attendance",
        "Finance",
        "Examination",
        "Leave",
        "leave",
        "document",
      ].includes(e.kind)
    ) {
      const [name, period] = e.value.split("\n");
      rest.requests.unshift({
        id: e.id,
        kind:
          e.kind === "leave"
            ? "leave"
            : e.kind === "document"
              ? "document"
              : "support",
        name,
        date,
        period,
        amount: isDemo ? docs.find((d) => d[0] === name)?.[2] : null,
        status: e.status,
        audit: e.history.map(
          (h) =>
            h.at.slice(0, 10) +
            " · " +
            h.action +
            (h.action === "Reassign" ? "" : " " + h.note),
        ),
        checks: [
          "Unknown",
          e.status === "Completed" ? "Approved" : e.status,
          "Unknown",
          "Unknown",
        ],
      });
    }
    if (e.status !== "Completed") continue;
    if (e.kind === "deadline")
      rest.ledgers.forEach((l) =>
        l.dates.forEach((_, i) => {
          if (e.batch === l.label + "/" + i) l.dates[i] = e.date;
        }),
      );
    if (c && ["attendance", "correction"].includes(e.kind)) {
      if (e.kind === "correction") {
        c.absentLecture--;
        c.attendedLecture++;
      } else {
        const mark = e.fields?.status ?? e.value;
        if (["P", "OD", "Present", "On duty"].includes(mark))
          c.attendedLecture++;
        else if (["ML", "Medical leave"].includes(mark)) c.medicalLeave++;
        else if (["A", "L", "Absent", "Late"].includes(mark)) c.absentLecture++;
        else if (!["X", "Cancelled"].includes(mark))
          throw Error("Unknown attendance code");
        rolls.push({
          batch: e.batch,
          date: e.date,
          slot:
            e.fields?.sessionSlot ||
            sessionTimes.get(e.fields?.sessionId ?? "") ||
            "",
          label:
            e.value === "Absent" &&
            (corrected.has(e.batch + "/" + e.date + "/") ||
              corrected.has(
                e.batch + "/" + e.date + "/" + e.fields?.sessionSlot,
              ))
              ? "Present (corrected)"
              : e.value,
        });
        c.notEntered = Math.max(0, c.notEntered - 1);
      }
      const total = c.attendedLecture + c.absentLecture;
      if (total)
        c.percentageOfLec = Number(
          ((100 * c.attendedLecture) / total).toFixed(precision),
        );
      const counted = courses.reduce(
        (n, x) => n + x.attendedLecture + x.absentLecture,
        0,
      );
      if (counted)
        rest.attendance =
          (
            (100 * courses.reduce((n, x) => n + x.attendedLecture, 0)) /
            counted
          ).toFixed(precision) + "%";
    }
    if (isDemo && c && e.kind === "allocation") c.facultyName = e.value;
    if (c && e.kind === "assignment") {
      // A personal extension changes the displayed deadline, never the original submission key.
      const deadline = e.fields?.deadline;
      rest.tasks.push([
        e.value,
        String(i),
        deadline?.slice(0, 10) || e.date,
        "",
        deadline?.slice(11, 16) ?? "",
        e.date,
      ]);
    }
    if (
      c &&
      ["marks", "examMark"].includes(e.kind) &&
      process.env.CAMPUS_XYZ_PASSWORDS === "true"
    ) {
      const publication = e.history.findLast(
        (h) => h.action === "Publish marks",
      );
      if (publication)
        rest.notices.unshift([
          c.subjectName +
            " · " +
            (e.kind === "marks" ? "Internal" : "End-term") +
            " marks published",
          "Examinations",
          publication.at.slice(0, 10),
          publication.note || "Open results for details.",
        ]);
    }
    if (c && e.kind === "marks")
      published.push({ batch: e.batch, name: c.subjectName, score: e.value });
    if (["notice", "announcement", "examNotice", "feeNotice"].includes(e.kind))
      rest.notices.unshift([
        c?.subjectName ??
          (e.kind === "feeNotice"
            ? "Fee announcement"
            : e.kind === "examNotice"
              ? "Exam announcement"
              : "Department announcement"),
        e.kind === "feeNotice"
          ? "Finance"
          : e.kind === "examNotice"
            ? "Examinations"
            : "Academics",
        date,
        e.value,
      ]);
    if (e.kind === "receipt" || e.kind === "reconcile")
      rest.notices.unshift([
        e.kind === "receipt" ? "Receipt issued" : "Payment reconciled",
        "Finance",
        date,
        e.batch + " · Review the updated transaction in Finance & Fees.",
      ]);
    if (e.kind === "ticket")
      rest.notices.unshift([
        "Hall ticket release",
        "Examinations",
        date,
        "Check current clearance and access your ticket in Exams & Results.",
      ]);
    if (e.kind === "offer" && e.offer)
      rest.notices.unshift([
        "Elective offered",
        "Academics",
        date,
        e.offer.name + " · Check registration in Academics → Courses.",
      ]);
    if (e.kind === "receipt" || e.kind === "reconcile")
      for (const ledger of rest.ledgers) {
        const tx = ledger.transactions.find((t) => t.id === e.batch);
        if (!tx) continue;
        if (e.kind === "receipt" && tx.status === "Settled") {
          tx.receipt = true;
          if (e.fields?.receiptId) tx.receiptId = e.fields.receiptId;
        }
        if (e.kind === "reconcile" && tx.status === "Pending") {
          tx.status = "Settled";
          ledger.StudentPaid += tx.amount;
          ledger.Pending = Math.max(
            0,
            ledger.StudentPayable - ledger.StudentPaid,
          );
          ledger.Excess = Math.max(
            0,
            ledger.StudentPaid - ledger.StudentPayable,
          );
          if (!ledger.Pending) ledger.clearance = "Clear";
        }
      }
  }
  for (const e of log)
    if (
      e.kind === "refund" &&
      e.status === "Completed" &&
      e.fields?.reserved === "true"
    ) {
      const ledger = rest.ledgers.find((l) => l.label === e.batch);
      if (ledger) {
        const amount = Number(e.fields.amount) * 100;
        ledger.StudentPaid -= amount;
        ledger.Excess = Math.max(0, ledger.StudentPaid - ledger.StudentPayable);
        ledger.Pending = Math.max(
          0,
          ledger.StudentPayable - ledger.StudentPaid,
        );
        ledger.clearance = ledger.Pending ? "Pending" : "Clear";
        ledger.refunds = (ledger.refunds ?? 0) + amount;
      }
    }
  const hold = rest.hold && rest.ledgers.some((l) => l.Pending > 0);
  const offers = register.flatMap((e) => {
    if (
      e.owner !== s.userId &&
      !(
        e.offer?.seats &&
        e.branch === s.branch &&
        e.semester === s.semester &&
        e.status === "Completed"
      )
    )
      return [];
    if (
      e.kind !== "offer" ||
      !e.offer ||
      courses.some((c) => c.subjectBatchId === e.batch)
    )
      return [];
    const o = e.offer;
    const remaining = o.seats
      ? Math.max(
          0,
          o.seats -
            register.filter(
              (r) =>
                r.kind === "enrol" &&
                r.branch === s.branch &&
                r.batch === o.batch &&
                r.status === "Completed",
            ).length,
        )
      : undefined;
    const reason =
      remaining === 0
        ? "No seats remaining."
        : o.registerBy && snapshot(0) > o.registerBy
          ? "Registration closed."
          : o.prerequisite &&
              !academicHistory(s, register)?.history.some((t) =>
                t.grades.some((g) => g.code === o.prerequisite && g.points > 0),
              )
            ? "Requires a published pass in " + o.prerequisite + "."
            : hold
              ? "Registration hold · Review pending balances with Accounts."
              : !limit
                ? "Academic administration must set the term credit limit."
                : Math.round(credits * 100) +
                      Math.round(Number(o.credits) * 100) >
                    Math.round(Number(limit) * 100)
                  ? "Exceeds the " +
                    limit +
                    " credit limit. Contact your department."
                  : "";
    return [{ ...o, remaining, id: e.id, date: e.date, reason }];
  });
  const assignmentScores: {
    max: number;
    batch: string;
    name: string;
    title: string;
    score: number;
    target: string;
    offline: boolean;
    feedback?: string;
  }[] = [];
  const closedAssignments: string[] = [];
  const assignmentBriefs: Record<
    string,
    ReturnType<typeof assignmentBrief>
  > = {};
  const assignmentLimits: Record<string, number> = {};
  for (const task of rest.tasks) {
    const [name, index, date, , , due = date] = task;
    const key = [s.userId, courses[+index].subjectBatchId, name, due].join("/");
    const source = log.find(
      (e) =>
        e.kind === "assignment" &&
        [e.owner, e.batch, e.value, e.date].join("/") === key,
    );
    const target = key.slice(s.userId.length + 1);
    assignmentBriefs[target] = assignmentBrief(source);
    if (process.env.CAMPUS_XYZ_PASSWORDS === "true" && date < snapshot(0))
      closedAssignments.push(target);
    const max = assignmentMax(log, key);
    assignmentLimits[key.slice(s.userId.length + 1)] = max;
    const submitted = log.findLast(
      (e) => e.kind === "submission" && e.target === key,
    );
    const offline = log.find(
      (e) => e.kind === "assignmentGrade" && e.target === key,
    );
    const score =
      offline?.value ??
      submitted?.fields?.score ??
      submitted?.history
        .find((h) => h.action === "Grade submission")
        ?.note.split(" ")[0];
    if (score !== undefined) {
      const course = courses[+index];
      assignmentScores.push({
        max,
        batch: course.subjectBatchId,
        name: course.subjectName,
        title: name,
        score: Number(score),
        target: key.slice(s.userId.length + 1),
        offline: !!offline,
        feedback: submitted?.history
          .findLast((h) => h.action === "Grade submission")
          ?.note.split(" · ")
          .slice(1)
          .join(" · "),
      });
    }
    task[3] =
      offline || submitted?.status === "Completed"
        ? "Graded"
        : submitted?.status === "Pending"
          ? "Submitted"
          : "Pending";
  }
  const spring = isDemo && s.activeTerm.id === "term-spring",
    term = spring ? 1 : 0;
  const month = spring ? "May" : "Dec";
  const plan: number[][] = !isDemo
    ? [[], [], [], [], []]
    : baseCount === 6
      ? [
          [0, 1, 2, 3],
          [4, 5, 0],
          [1, 3],
          [0, 4, 2],
          [3, 5, 1],
        ]
      : baseCount === 3
        ? [[0, 2], [1], [2, 0], [1, 2], [0, 1]]
        : [[0, 1], [1], [0], [1], [0]];
  const academicHolidays = !isDemo
    ? register
        .filter((e) => e.kind === "holiday" && e.status === "Completed")
        .map((e) => [e.date, e.value])
    : spring
      ? [["2026-01-26", "Republic Day"]]
      : [
          ["2026-08-15", "Independence Day"],
          ["2026-10-02", "Gandhi Jayanti"],
          ["2026-12-25", "Christmas"],
        ];
  const approvedPeriod = register.find(
    (e) => e.kind === "examPeriod" && e.status === "Completed",
  )?.fields;
  const examWindow = !isDemo
    ? approvedPeriod
      ? [approvedPeriod.start, approvedPeriod.end]
      : []
    : spring
      ? ["2026-05-18", "2026-05-29"]
      : ["2026-12-14", "2026-12-23"];
  const topics: Record<string, string> = {
    L401: "Distributed consensus",
    L402: "Classification and model evaluation",
    B401: "Replicated state machines",
    L403: "Authentication and access control",
    L404: "Cloud architecture",
    L407: "Privacy and technology ethics",
    L301: "Process scheduling",
    L302: "Routing protocols",
    L303: "Syntax analysis",
    E301: "Digital modulation",
    E302: "Microcontroller interfaces",
    EB303: "Amplifier characteristics",
    E201: "Signal sampling",
    E202: "Network theorems",
  };
  const week = plan.map((day) =>
    day.map((id, i) => ({
      course: courses[id],
      topic: topics[courses[id].subjectBatchId],
      time: [
        "09:00 – 09:50",
        "10:00 – 10:50",
        "11:00 – 12:40",
        "14:00 – 14:50",
      ][i],
      room:
        s.branch === "ECE"
          ? ["E-101", "Electronics Lab 2"][i]
          : ["A-204", "B-102", "Lab 3", "C-301"][i],
    })),
  );
  const bounds = recurring[0]?.fields;
  const teachingStart = bounds?.teachingStart ?? s.activeTerm.startsOn;
  const teachingEnd = bounds?.teachingEnd ?? s.activeTerm.endsOn;
  const makeup: string[][] = [];
  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  for (const enrollment of recurring) {
    const fields = enrollment.fields!;
    const allocation = JSON.parse(fields.allocation) as {
      weekdays: string[];
      start_times: string[];
      period_minutes: number;
      room: string;
    };
    const course = courses.find((c) => c.subjectBatchId === enrollment.batch);
    if (
      !course ||
      !Number.isInteger(allocation.period_minutes) ||
      allocation.period_minutes < 1
    )
      throw Error("Invalid teaching allocation");
    for (const weekday of allocation.weekdays) {
      const periods = week[weekdays.indexOf(weekday)];
      if (!periods) throw Error("Unknown teaching day");
      for (const start of allocation.start_times) {
        const [h, m] = start.split(":").map(Number);
        const end = h * 60 + m + allocation.period_minutes;
        if (!Number.isInteger(end) || end >= 1440 || h < 0 || m < 0 || m >= 60)
          throw Error("Invalid teaching time");
        const time =
          start +
          " – " +
          [Math.floor(end / 60), end % 60]
            .map((n) => String(n).padStart(2, "0"))
            .join(":");
        periods.push({ course, topic: "", time, room: allocation.room });
        if (
          fields.makeup &&
          fields.makeupDay === weekday &&
          !academicHolidays.some(([date]) => date === fields.makeup)
        )
          makeup.push([
            fields.makeup,
            enrollment.batch,
            time + " · " + allocation.room,
          ]);
      }
    }
  }
  for (const periods of week)
    periods.sort((a, b) => a.time.localeCompare(b.time));
  const examDates = courses.map((c, i) =>
    i >= baseCount
      ? [c.subjectName, "", "Unscheduled", "—"]
      : [
          c.subjectName,
          (spring ? 18 + i : [14, 15, 16, 17, 18, 21][i]) + " " + month,
          "10:00",
          s.branch === "ECE"
            ? "Electronics Lab 2"
            : i === 2
              ? "Lab 3"
              : "Hall A",
        ],
  );
  const schedules = examForms.map((record, i) => ({
    registrations: log
      .filter((e) => e.kind === "registration" && e.batch.startsWith(i + "/"))
      .map((e) => [
        e.batch.split("/")[1],
        e.status === "Completed" ? "Approved" : e.status,
      ]),
    name: !isDemo
      ? s.activeTerm.name + " · End term"
      : month +
        " 2026 · " +
        (i
          ? "Script review"
          : record.subjects.Backlog
            ? "Backlog & makeup"
            : "End term"),
    record,
  }));
  for (const e of log)
    if (e.kind === "schedule" && e.status === "Completed") {
      const index = courses.findIndex((c) => c.subjectBatchId === e.batch);
      if (index >= 0)
        examDates[index] = [
          courses[index].subjectName,
          e.date,
          e.value.split(" · ")[0],
          e.value.split(" · ").slice(1).join(" · ") || "See schedule",
        ];
    }
  if (!isDemo) {
    const dates = examDates
      .map((d) => d[1])
      .filter(Boolean)
      .sort();
    if (!approvedPeriod && dates.length)
      examWindow.push(dates[0], dates.at(-1)!);
  }
  const scores = isDemo ? examMarks(s.userId) : undefined;
  const scheme = schemeOf(register);
  const conducted = courses
    .flatMap(({ subjectBatchId: batch, subjectName: name }, i) => {
      // Only the original demo offerings have historical midterm sittings.
      const dates = [
        spring ? "2026-02-16" : "2026-09-07",
        spring ? "2026-04-06" : "2026-11-02",
      ].map((start) =>
        i < baseCount ? dayKey(start) + (i === 5 ? 7 : i) * 86400000 : Infinity,
      );
      if (examDates[i][1]) dates.push(dayKey(examDates[i][1]));
      return dates.flatMap((time, component) => {
        if (!(time <= dayKey(snapshot(term)))) return [];
        const date = new Date(time).toISOString().slice(0, 10);
        const id = [s.activeTerm.id, s.branch, batch, component, date].join(
          "/",
        );
        const saved = scores?.get(id);
        const official =
          rest.result.released === "allowed"
            ? rest.result.marks[i]?.[component]
            : undefined;
        return [
          {
            id,
            batch,
            name,
            date,
            component,
            title: ["Mid Term I", "Mid Term II", "End Term"][component],
            max: component === 2 ? scheme.final : 20,
            score: official ?? saved?.score ?? null,
            revision: saved?.revision ?? 0,
            locked: official !== undefined,
          },
        ];
      });
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  const termMarks = courses.map((course) => ({
    course: course.subjectName,
    code: course.subjectCode,
    batch: course.subjectBatchId,
    internal: published.find((m) => m.batch === course.subjectBatchId)?.score,
    endTerm: conducted.find(
      (m) => m.batch === course.subjectBatchId && m.component === 2,
    )?.score,
  }));
  const marksComplete =
    !isDemo &&
    termMarks.length > 0 &&
    termMarks.every((m) => m.internal !== undefined && m.endTerm != null);
  const extraClasses = log
    .filter(
      (e) =>
        (e.kind === "timetable" || e.kind === "enrol") &&
        e.status === "Completed" &&
        e.date,
    )
    .map((e) => [e.date, e.batch, e.offer?.slot ?? e.value]);
  extraClasses.push(...makeup);
  // Expand only the affected occurrences. The weekly pattern stays intact.
  const exceptions: { date: string; batch: string; time: string }[] = [];
  for (const change of register) {
    if (
      change.kind !== "classChange" ||
      change.branch !== s.branch ||
      change.status !== "Completed" ||
      !change.fields
    )
      continue;
    const course = courses.find((c) => c.subjectBatchId === change.batch);
    if (!course) continue;
    const { time, nextDate, slot } = change.fields;
    const index = extraClasses.findIndex(
      ([date, batch, text]) =>
        date === change.date &&
        batch === change.batch &&
        text.startsWith(time + " · "),
    );
    if (index >= 0) extraClasses.splice(index, 1);
    else exceptions.push({ date: change.date, batch: change.batch, time });
    if (nextDate) extraClasses.push([nextDate, change.batch, slot]);
    rest.notices.unshift([
      course.subjectName + " · " + (nextDate ? "Rescheduled" : "Cancelled"),
      "Academics",
      change.date,
      change.value,
    ]);
  }
  if (!isDemo) {
    // Suspend recurring classes only. Individually arranged sessions still need conflict checks.
    if (approvedPeriod) {
      for (
        let t = dayKey(approvedPeriod.start);
        t <= dayKey(approvedPeriod.end);
        t += 86400000
      ) {
        const d = new Date(t);
        for (const { course, time } of week[d.getUTCDay() - 1] ?? [])
          exceptions.push({
            batch: course.subjectBatchId,
            date: d.toISOString().slice(0, 10),
            time,
          });
      }
    }
    // Count periods, including consecutive labs. Future planned classes in
    // a recurring timetable are not missing attendance records.
    const pending = new Map<string, number>();
    const through = snapshot(term);
    const add = (date: string, batch: string, delta: number) => {
      const key = batch + "/" + date;
      pending.set(key, Math.max(0, (pending.get(key) ?? 0) + delta));
    };
    for (const [date, batch] of extraClasses)
      if (!recurring.length || date <= through) add(date, batch, 1);
    if (recurring.length) {
      const last = Math.min(dayKey(teachingEnd), dayKey(through));
      const holidays = new Set(academicHolidays.map(([date]) => date));
      for (let t = dayKey(teachingStart); t <= last; t += 86400000) {
        const d = new Date(t);
        const date = d.toISOString().slice(0, 10);
        if (holidays.has(date)) continue;
        for (const { course, time } of week[d.getUTCDay() - 1] ?? []) {
          const batch = course.subjectBatchId;
          if (
            !exceptions.some(
              (x) => x.batch === batch && x.date === date && x.time === time,
            )
          )
            add(date, batch, 1);
        }
      }
    }
    for (const roll of rolls) add(roll.date, roll.batch, -1);
    for (const c of courses)
      c.notEntered = [...pending].reduce(
        (n, [key, count]) =>
          key.startsWith(c.subjectBatchId + "/") ? n + count : n,
        0,
      );
  }
  const minimum = register.findLast(
    (e) => e.kind === "eligibilityPolicy",
  )?.value;
  const regular = schedules.find(
    (schedule) => schedule.record.subjects.Regular?.length,
  );
  const examCharge = log.find(
    (e) =>
      e.kind === "charge" &&
      e.status === "Completed" &&
      Number(e.fields?.exam) > 0,
  );
  const academic = rest.ledgers.find((l) => l.label === "Academic tuition");
  const clearance =
    log.findLast((e) => e.kind === "clearance")?.value ??
    (examCharge && academic
      ? academic.Pending === 0 && academic.StudentPaid > 0
        ? "Verified"
        : examCharge.date > snapshot(0)
          ? "Exam fee due " + examCharge.date
          : "Awaiting payment verification"
      : "Unknown");
  const ticketReasons: string[] = [];
  if (!regular)
    ticketReasons.push(
      "No regular schedule in this term. Contact Examinations for other tracks.",
    );
  else {
    if (
      !regular.registrations.some(
        ([track, status]) => track === "Regular" && status === "Approved",
      )
    )
      ticketReasons.push(
        "Examinations requires approved regular registration. Check your exam form.",
      );
    if (!isDemo && examDates.some((d) => !d[1]))
      ticketReasons.push("Examinations must schedule all registered subjects.");
    if (clearance !== "Verified")
      ticketReasons.push(
        "Exam fee clearance · " +
          clearance +
          ". Ask Accounts to verify your payment.",
      );
    if (minimum === undefined)
      ticketReasons.push(
        "Examinations needs the institution’s attendance rule. Contact the exam office.",
      );
    else
      for (const i of regular.record.subjects.Regular ?? []) {
        const c = courses[i];
        const total = c.attendedLecture + c.absentLecture;
        if (
          Number(minimum) > 0 &&
          (!total || 100 * c.attendedLecture < Number(minimum) * total)
        )
          ticketReasons.push(
            !total
              ? c.subjectName + " · Attendance not yet available."
              : c.subjectName +
                  " · " +
                  c.attendedLecture +
                  "/" +
                  total +
                  " attended. Minimum " +
                  minimum +
                  "%. Check attendance with your department.",
          );
      }
  }
  const certificates = register.flatMap((e) => {
    if (
      e.kind !== "certificate" ||
      e.branch !== s.branch ||
      e.status !== "Completed"
    )
      return [];
    const source = log.find(
      (x) =>
        x.kind === "document" &&
        x.id === e.target &&
        x.status === "Completed" &&
        x.value.split("\n")[0] === "Bonafide Certificate",
    );
    return source
      ? [
          {
            id: e.id,
            request: source.id,
            issued: e.history.at(-1)!.at,
            template: source.value.split("\n")[1],
          },
        ]
      : [];
  });
  for (const e of certificates)
    rest.notices.unshift([
      "Bonafide certificate issued",
      "Academics",
      e.issued.slice(0, 10),
      "Open Office Document Requests for the printable certificate.",
    ]);
  const campusKeys: string[] = [];
  for (const e of register) {
    if (
      e.kind !== "campusNotice" ||
      e.status !== "Completed" ||
      !e.fields ||
      e.fields.end < snapshot(0) ||
      e.fields.publishOn > snapshot(0) ||
      (e.fields.audience && !["student", "All"].includes(e.fields.audience))
    )
      continue;
    rest.notices.unshift([
      e.fields.name,
      "Academics",
      e.fields.publishOn || e.history.at(-1)!.at.slice(0, 10),
      e.fields.body,
    ]);
    campusKeys.unshift(e.id + "/" + e.history.length);
  }
  const allocation = log.findLast(
    (e) => e.kind === "accommodation" && e.status === "Completed",
  );
  const pass = log.findLast(
    (e) => e.kind === "pass" && e.status === "Completed" && !e.released,
  );
  const release = log.findLast(
    (e) => e.kind === "ticket" && e.batch === rest.ticketId,
  );
  const ticket: Ticket =
    release && !ticketReasons.length
      ? { released: "allowed", issued: release.history[0].at }
      : { released: ticketReasons.length ? "blocked" : "unknown" };
  const clearanceRequest = log.findLast(
    (e) => e.kind === "noDues" && ["Pending", "Completed"].includes(e.status),
  );
  return {
    ...rest,
    sandboxPayments:
      process.env.CAMPUS_XYZ_PASSWORDS === "true" &&
      register.findLast(
        (e) => e.kind === "paymentPolicy" && e.status === "Completed",
      )?.value === "Sandbox",
    academicHistory: academicHistory(s, register),
    dues: clearanceRequest
      ? clearanceRequest.status === "Completed"
        ? ("approved" as const)
        : ("pending" as const)
      : rest.dues,
    clearanceSteps:
      !isDemo || process.env.CAMPUS_XYZ_PASSWORDS === "true"
        ? [
            "Clear hostel",
            "Clear library",
            "Clear stores",
            "Certify no dues",
          ].map((action) => ({
            action,
            done: !!clearanceRequest?.history.some((h) => h.action === action),
          }))
        : undefined,
    demo: isDemo,
    observedOn: snapshot(term),
    rolls,
    precision,
    termName: s.activeTerm.name,
    events: register
      .filter(
        (e) =>
          (e.kind === "campusEvent" ||
            (e.kind === "event" && e.branch === s.branch)) &&
          e.status === "Completed",
      )
      .map((e) => [
        e.date,
        e.value,
        e.fields?.organizer ?? "",
        e.fields?.category ?? "Event",
        e.fields?.location ?? "",
      ])
      .sort((a, b) => a[0].localeCompare(b[0])),
    certificates,
    room: allocation?.released ? undefined : allocation?.label,
    transport: pass?.label,
    noticeKeys: rest.notices.map(
      (n, i) =>
        campusKeys[i] ??
        "notice/" +
          createHash("sha256").update(JSON.stringify(n)).digest("hex"),
    ),
    imported: enrollment.requests,
    hold,
    limit,
    credits,
    offers,
    reference: Number(
      register.findLast((e) => e.kind === "attendanceReference")?.value ??
        (isDemo ? 75 : 0),
    ),
    announcement,
    extraClasses,
    exceptions,
    registrations: log
      .filter((e) => e.kind === "join" || e.kind === "register")
      .map((e) => ({ title: e.value, status: e.status })),
    published,
    termMarks,
    marksComplete,
    conducted,
    assignmentScores,
    assignmentLimits,
    assignmentBriefs,
    courseMaterials: log
      .filter(
        (e) =>
          ["resource", "progress"].includes(e.kind) && e.status === "Completed",
      )
      .map((e) => ({
        id: e.id,
        batch: e.batch,
        title: e.kind === "resource" ? "Course material" : "Syllabus progress",
        text: e.value,
        coverage: e.fields?.coverage,
        lesson: e.fields?.lesson,
      })),
    extensions: log
      .filter((e) => e.kind === "extension" && e.status === "Pending")
      .map((e) => ({ id: e.id, target: e.target.slice(s.userId.length + 1) })),
    pilot: process.env.CAMPUS_XYZ_PASSWORDS === "true",
    scheme,
    closedAssignments,
    submissions: log
      .filter((e) => e.kind === "submission")
      .map((e) => ({
        id: e.id,
        target: e.target.slice(s.userId.length + 1),
        submittedAt: e.history[0].at,
        status: e.status,
        file: e.fields?.pdf,
        response: e.value,
        reason: e.status === "Rejected" ? e.history.at(-1)?.note : undefined,
      })),
    term,
    courses,
    week,
    academicHolidays,
    examWindow,
    examDates,
    schedules,
    ticketReasons,
    clearance,
    minimum,
    ticket: ticket as Ticket,
    month: isDemo ? month : s.activeTerm.name,
    teachingStart: !isDemo
      ? teachingStart
      : spring
        ? "2026-01-05"
        : "2026-07-06",
    teachingEnd: !isDemo ? teachingEnd : spring ? "2026-05-15" : "2026-12-11",
    batchDates: !isDemo
      ? teachingStart + " – " + teachingEnd
      : spring
        ? "1 Jan – 30 Jun 2026"
        : "1 Jul – 31 Dec 2026",
    holidays: academicHolidays.map(([date]) => date),
  };
}
export type StudentRecords = ReturnType<typeof studentRecords>;
