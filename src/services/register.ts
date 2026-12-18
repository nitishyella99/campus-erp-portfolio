import { reviewDeadline } from "./workflow-time";
import { isDemo } from "./mode";
import "server-only";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { UserRole } from "@/types/roles";
export type Change = {
  actor: string;
  role: UserRole;
  action: string;
  at: string;
  note: string;
};
export interface Offer {
  seats?: number;
  registerBy?: string;
  prerequisite?: string;
  code: string;
  name: string;
  batch: string;
  credits: string;
  instructor: string;
  slot: string;
}
export interface Entry {
  due?: string;
  assignedTo?: string;
  needsReply?: boolean;
  fields?: Record<string, string>;
  released?: boolean;
  offer?: Offer;
  priority?: "Normal" | "High" | "Low";
  id: string;
  term: string;
  branch: string;
  semester: number;
  owner: string;
  batch: string;
  kind: string;
  target: string;
  label: string;
  date: string;
  value: string;
  history: Change[];
  status: "Pending" | "Completed" | "Rejected" | "Withdrawn";
}
// Comments increment the optimistic revision without advancing the approval stage.
export function stage(e: Entry) {
  return (
    e.history.filter(
      (h) =>
        h.action !== "Set deadline" &&
        h.action !== "Reassign" &&
        h.action !== "Request changes" &&
        h.action !== "Resubmit" &&
        h.action !== "Comment" &&
        h.action !== "Withdraw" &&
        h.action !== "Reject",
    ).length - 1
  );
}
let connection: DatabaseSync | undefined;
export function db() {
  if (!connection) {
    const dir = join(process.cwd(), ".campus-demo");
    mkdirSync(dir, { recursive: true });
    const sql = new DatabaseSync(
      join(
        /* turbopackIgnore: true */ dir,
        "work.sqlite",
      ),
    );
    sql.exec("PRAGMA foreign_keys=ON");
    sql.exec(
      "CREATE TABLE IF NOT EXISTS submission_files (id TEXT PRIMARY KEY, pdf BLOB NOT NULL)",
    );
    sql.exec(
      "PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS revisions (n INTEGER PRIMARY KEY, id TEXT NOT NULL, term TEXT NOT NULL, revision INTEGER NOT NULL, body TEXT NOT NULL, UNIQUE(id,revision));",
    );
    sql.exec(
      "CREATE TABLE IF NOT EXISTS notification_reads (actor TEXT NOT NULL, term TEXT NOT NULL, item TEXT NOT NULL, PRIMARY KEY(actor,term,item))",
    );
    sql.exec(`CREATE TABLE IF NOT EXISTS exam_marks (
      exam TEXT, student TEXT, revision INTEGER, score INTEGER, teacher TEXT,
      saved TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(exam, student, revision)
    )`);
    sql.exec(
      "CREATE INDEX IF NOT EXISTS revisions_term_id ON revisions(term,id,n)",
    );
    connection = sql;
  }
  return connection;
}
export function assignmentMax(log: Entry[], target: string) {
  const assignment = log.find(
    (e) =>
      e.kind === "assignment" &&
      [e.owner, e.batch, e.value, e.date].join("/") === target,
  );
  return Number(assignment?.fields?.maxMarks ?? 100);
}
// Masters and open custody records survive a term change. Financial, personnel
// and academic transactions remain scoped to their original term.
export const persistent = [
  "room",
  "bus",
  "copy",
  "facility",
  "asset",
  "project",
  "publication",
  "graduate",
  "contact",
  "evidenceRequest",
  "evidence",
  "checkout",
  "loan",
  "accommodation",
];
export function readRegister(term: string): Entry[] {
  if (term !== "global" && process.env.CAMPUS_XYZ_PASSWORDS === "true") {
    return db()
      .prepare(
        `
      WITH eligible AS (
        SELECT id, MAX(n) AS n FROM revisions WHERE term IN (?, 'global')
          OR term IN (SELECT id FROM terms WHERE startsOn < (SELECT startsOn FROM terms WHERE id=?))
        GROUP BY id
      )
      SELECT body FROM revisions JOIN eligible USING(n)
      WHERE term IN (?, 'global') OR json_extract(body,'$.kind') IN (SELECT value FROM json_each(?))
      ORDER BY n
    `,
      )
      .all(term, term, term, JSON.stringify(persistent))
      .flatMap((row) => {
        const e = JSON.parse(String(row.body)) as Entry;
        if (e.term === term || e.term === "global") return [e];
        if (
          ["checkout", "loan", "accommodation"].includes(e.kind) &&
          (e.status !== "Completed" ||
            (e.released && e.kind !== "accommodation"))
        )
          return [];
        // Preserve the original term on write. Scope visibility in campus.ts.
        return [e];
      });
  }
  return db()
    .prepare(
      "SELECT body FROM revisions WHERE n IN (SELECT MAX(n) FROM revisions WHERE term=? OR term='global' GROUP BY id) ORDER BY n",
    )
    .all(term)
    .map((row) => JSON.parse(String(row.body)));
}
export function examMarks(student: string) {
  return new Map(
    db()
      .prepare(
        "SELECT exam, score, revision FROM exam_marks WHERE student=? ORDER BY revision",
      )
      .all(student)
      .map((row) => [
        String(row.exam),
        {
          score: Number(row.score),
          revision: Number(row.revision),
        },
      ]),
  );
}

export function saveExamMarks(
  teacher: string,
  validate: () => {
    exam: string;
    rows: { student: string; score: number; revision: number }[];
  } | null,
) {
  const sql = db();
  sql.exec("BEGIN IMMEDIATE");
  try {
    const sheet = validate();
    if (!sheet) {
      sql.exec("ROLLBACK");
      return false;
    }
    const insert = sql.prepare(
      "INSERT INTO exam_marks(exam,student,revision,score,teacher) VALUES(?,?,?,?,?)",
    );
    for (const row of sheet.rows)
      insert.run(sheet.exam, row.student, row.revision + 1, row.score, teacher);
    sql.exec("COMMIT");
    return true;
  } catch (error) {
    sql.exec("ROLLBACK");
    throw error;
  }
}
export function accessVersion(userId: string) {
  return (
    readRegister("global").findLast(
      (x) => x.kind === "account" && x.owner === userId,
    )?.id ?? "initial"
  );
}
export function accountEnabled(userId: string) {
  return (
    readRegister("global")
      .filter((x) => x.kind === "account" && x.owner === userId)
      .at(-1)?.value !== "Disabled"
  );
}
export function submissionFile(id: string) {
  return db().prepare("SELECT pdf FROM submission_files WHERE id=?").get(id)
    ?.pdf as Uint8Array | undefined;
}

export type SubmissionFile = { name: string; bytes: Uint8Array };

export function assignmentBrief(entry?: Entry) {
  const fields = entry?.fields;
  return {
    instructions: fields?.instructions,
    rubric: fields?.rubric,
    materials: fields?.materialNames
      ? (JSON.parse(fields.materialNames) as string[]).map((name, index) => ({
          name,
          href: "/api/submissions/" + entry!.id + "?material=" + index,
        }))
      : [],
  };
}

export function commit(
  build: () => Entry | Entry[] | null,
  count = 1,
  files?: SubmissionFile[],
) {
  const sql = db();
  sql.exec("BEGIN IMMEDIATE");
  try {
    let id: string | undefined;
    let materialRoot: string | undefined;
    for (let i = 0; i < count; i++) {
      const built = build();
      if (!built || (Array.isArray(built) && (!built.length || files))) {
        sql.exec("ROLLBACK");
        return;
      }
      for (const record of Array.isArray(built) ? built : [built]) {
        record.due ??= reviewDeadline(record);
        id = record.id;
        if (files) {
          if (
            record.history.length !== 1 ||
            !["assignment", "submission"].includes(record.kind)
          ) {
            sql.exec("ROLLBACK");
            return;
          }
          const insert = sql.prepare(
            "INSERT INTO submission_files(id,pdf) VALUES(?,?)",
          );
          if (record.kind === "submission") {
            record.fields = { ...record.fields, pdf: files[0].name };
            insert.run(id, files[0].bytes);
          } else {
            // All recipients share one set of blobs, even after late enrolment.
            if (!materialRoot) {
              materialRoot = record.id;
              files.forEach((file, index) =>
                insert.run(record.id + "/" + index, file.bytes),
              );
            }
            record.fields = {
              ...record.fields,
              materialRoot,
              materialNames: JSON.stringify(files.map((f) => f.name)),
            };
          }
        }
        sql
          .prepare(
            "INSERT INTO revisions(id,term,revision,body) VALUES(?,?,?,?)",
          )
          .run(
            record.id,
            record.term,
            record.history.length,
            JSON.stringify(record),
          );
      }
    }
    sql.exec("COMMIT");
    return id;
  } catch (e) {
    sql.exec("ROLLBACK");
    throw e;
  }
}

export function readKeys(actor: string, term: string) {
  return db()
    .prepare("SELECT item FROM notification_reads WHERE actor=? AND term=?")
    .all(actor, term)
    .map((r) => String(r.item));
}
export function markRead(actor: string, term: string, item: string) {
  db()
    .prepare(
      "INSERT OR IGNORE INTO notification_reads(actor,term,item) VALUES(?,?,?)",
    )
    .run(actor, term, item);
}

export function registerHealth() {
  const sql = db();
  return {
    readable: sql.prepare("SELECT 1 AS ok").get()?.ok === 1,
    integrity:
      sql.prepare("PRAGMA integrity_check").get()?.integrity_check === "ok",
    references: !sql.prepare("PRAGMA foreign_key_check").get(),
    bytes:
      Number(sql.prepare("PRAGMA page_count").get()?.page_count) *
      Number(sql.prepare("PRAGMA page_size").get()?.page_size),
    revisionCount: Number(
      sql.prepare("SELECT COUNT(*) AS total FROM revisions").get()?.total,
    ),
    lastWrite: sql
      .prepare(
        "SELECT json_extract(body, '$.history[#-1].at') AS stamp FROM revisions ORDER BY n DESC LIMIT 1",
      )
      .get()
      ?.stamp?.toString(),
  };
}
