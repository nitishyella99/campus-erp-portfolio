import "server-only";
import { overview } from "./overview";
import { assignmentBrief, readRegister } from "./register";
import type { Session } from "./session.service";
import type { Workspace } from "./work";

type Recipient = {
  id: string;
  name: string;
  submission?: Workspace["rows"][number];
  source?: { id: string; revision: number };
  previous: Workspace["rows"];
  due: string;
  grade?: string;
};

type Assignment = {
  max: number;
  markKey: string;
  id: string;
  title: string;
  batch: string;
  due: string;
  brief: ReturnType<typeof assignmentBrief>;
  author?: string;
  created: string;
  students: Recipient[];
};

export function assignmentDesk(
  session: Session,
  form?: Workspace["forms"][number],
) {
  const { profiles, rows } = overview(session);
  const records = new Map(
    readRegister(session.activeTerm.id).map((e) => [e.id, e]),
  );
  const submissions = new Map<string, Workspace["rows"]>();
  const offline = new Map<string, string>();
  for (const entry of records.values())
    if (entry.kind === "assignmentGrade")
      offline.set(entry.target, entry.value);
  const published = new Map<string, (typeof rows)[number]>();
  // Inbox rows are newest first. Match the same exact keys as studentRecords.
  for (const row of rows) {
    const entry = records.get(row.id);
    if (!entry) continue;
    if (row.kind === "submission") {
      const attempts = submissions.get(entry.target) ?? [];
      attempts.push(row);
      submissions.set(entry.target, attempts);
    }
    if (row.kind === "assignment")
      published.set(
        [entry.owner, entry.batch, entry.value, entry.date].join("/"),
        row,
      );
  }
  const courses = new Map<string, string>();
  const groups = new Map<string, Assignment>();
  for (const p of profiles) {
    for (const line of p.lines) {
      const batch = line.batch;
      if (!batch) continue;
      if (line.kind === "Course")
        courses.set(batch, line.label.split(" · ")[0]);
      if (line.kind !== "Assignment") continue;
      const key = [p.id, batch, line.label, line.date].join("/");
      const source = published.get(key);
      const [submission, ...previous] = submissions.get(key) ?? [];
      const entry = source && records.get(source.id);
      const author = entry?.fields?.author ?? source?.requester;
      const groupKey = JSON.stringify([
        batch,
        line.label,
        line.date,
        author,
        entry?.fields?.instructions,
        entry?.fields?.materialRoot,
        source?.rubric,
        source?.maxMarks,
      ]);
      const group: Assignment = groups.get(groupKey) ?? {
        max: source?.maxMarks ?? 100,
        markKey: [batch, line.label, line.date].join("/"),
        id: source?.id ?? [batch, line.label, line.date].join("/"),
        batch,
        title: line.label,
        due:
          entry?.fields?.originalDue?.slice(0, 16).replace("T", " ") ??
          line.date!,
        brief: assignmentBrief(entry),
        author,
        created: source?.submitted ?? "",
        students: [],
      };
      const grade =
        submission &&
        records
          .get(submission.id)
          ?.history.find((h) => h.action === "Grade submission")?.note;
      group.students.push({
        id: p.id,
        name: p.name,
        submission,
        source: source && { id: source.id, revision: source.revision },
        previous,
        due: line.fields![1],
        grade: grade ?? offline.get(key),
      });
      groups.set(groupKey, group);
    }
  }
  return {
    assignments: [...groups.values()].sort((a, b) =>
      b.created.localeCompare(a.created),
    ),
    courses: [...courses].map(([batch, name]) => ({
      batch,
      name,
      targets:
        form?.list
          .filter((t) => t.batch === batch)
          .map((t) => ({
            id: t.id,
            name: profiles.find((p) => p.id === t.owner)?.name ?? t.owner,
            student: t.owner,
          })) ?? [],
    })),
  };
}

export type AssignmentDeskData = ReturnType<typeof assignmentDesk>;
