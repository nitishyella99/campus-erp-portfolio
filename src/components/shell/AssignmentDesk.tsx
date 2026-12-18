"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Download,
  FileText,
  Plus,
  Search,
  NotebookPen,
} from "lucide-react";
import type { AssignmentDeskData } from "@/services/assignments";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import { shortDay } from "@/student/data";
import { OfflineReview, SubmissionPreview, useSubmission } from "./Operations";
import { useSession } from "@/context/SessionContext";
import { AssignmentBrief, AssignmentFields } from "./AssignmentBrief";
import { MarksSheet } from "./MarksSheet";

type Task = AssignmentDeskData["assignments"][number];
type Student = Task["students"][number];
type Courses = AssignmentDeskData["courses"];
const base = "/operations/assignments";
const stamp = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});
function status({ submission: s, grade }: Student) {
  if (grade !== undefined) return "Graded";
  if (s?.status === "Completed") return "Graded";
  if (s?.status === "Pending") return "Ungraded";
  return "Missing";
}
function classAverage(task: Task) {
  const grades = task.students
    .map((s) => Number.parseFloat(s.grade ?? ""))
    .filter(Number.isFinite);
  return grades.length
    ? (grades.reduce((a, b) => a + b, 0) / grades.length).toFixed(1) +
        " · " +
        grades.length +
        " graded"
    : "No grades yet";
}
function counts(task: Task) {
  const graded = task.students.filter((s) => status(s) === "Graded").length;
  const submitted = task.students.filter((s) =>
    ["Pending", "Completed"].includes(s.submission?.status ?? ""),
  ).length;
  return {
    graded,
    waiting: task.students.filter(
      (s) => s.submission?.action === "Grade submission",
    ).length,
    received: submitted,
    total: task.students.length,
  };
}
function due(task: Task) {
  return task.due.includes("-")
    ? shortDay(task.due.slice(0, 10)) + task.due.slice(10)
    : task.due;
}
function Progress({ task }: { task: Task }) {
  const { received, total } = counts(task);
  return (
    <span className="grid gap-1.5">
      <span>
        {received} / {total}
        <span className="lg:hidden"> submitted</span>
      </span>
      <span className="block h-1.5 rounded-full bg-sys-active overflow-hidden max-w-32">
        <span
          className="block h-full bg-sys-accent rounded-full"
          style={{ width: (total ? (100 * received) / total : 0) + "%" }}
        />
      </span>
    </span>
  );
}
function Summary({ task }: { task: Task }) {
  const { received, graded, waiting, total } = counts(task);
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2 text-sys-secondary">
      {[
        [received + " / " + total, "submitted"],
        [total - received, "missing"],
        [waiting, "ungraded"],
        [graded, "graded"],
      ].map(([n, label]) => (
        <span key={label}>
          <strong className="text-sys-primary">{n}</strong> {label}
        </span>
      ))}
    </div>
  );
}
function Find({
  value,
  change,
  placeholder,
}: {
  value: string;
  change: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="relative flex-1 min-w-0">
      <Search
        aria-hidden
        size={15}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-sys-secondary"
      />
      <input
        className="field pl-9 h-10"
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
export function AssignmentDesk({ assignments, courses }: AssignmentDeskData) {
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const [batch, setBatch] = useState(params.get("batch") ?? "");
  const waiting = params.get("filter") === "Ungraded";
  const listUrl = base + (waiting ? "?filter=Ungraded" : "");
  const [preview, show] = useState<Task>();
  const [creating, create] = useState(false);
  const available = courses.filter((c) => c.targets.length);
  const selected = assignments.find((t) => t.id === params.get("assignment"));
  const course = (task: Task) =>
    courses.find((c) => c.batch === task.batch)?.name + " · " + task.batch;
  const matches = assignments.filter(
    (t) =>
      (!batch || t.batch === batch) &&
      (t.title + " " + course(t))
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const filtered = matches.filter((t) => !waiting || counts(t).waiting);
  const full = (task: Task) => (
    <Link
      className="btn border border-sys-control h-9 text-sys-accent bg-sys-panel"
      href={
        listUrl +
        (waiting ? "&" : "?") +
        "assignment=" +
        encodeURIComponent(task.id)
      }
      onClick={() => show(undefined)}
      aria-label={
        "Open full view of " + task.title + " to view or upload marks"
      }
    >
      {task.students.some((s) => s.grade === undefined)
        ? "View & grade"
        : "View assignment"}{" "}
      <ArrowUpRight size={15} />
    </Link>
  );
  return (
    <div className="[&_.btn]:min-h-9 max-sm:[&_.btn]:min-h-11 p-4 md:p-6 max-w-[1440px] mx-auto tabular-nums space-y-5 [overflow-wrap:anywhere]">
      {selected ? (
        <FullView key={selected.id} task={selected} course={course(selected)} />
      ) : (
        <>
          <div className="flex flex-wrap gap-3 items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight">
              Assignments{" "}
              <span className="text-sys-secondary font-normal text-base">
                {filtered.length}
              </span>
            </h2>
            <button
              className="btn primary h-10 px-4"
              disabled={!available.length}
              onClick={() => create(true)}
            >
              <Plus size={16} />
              Create assignment
            </button>
          </div>
          <div className="flex gap-3 flex-wrap items-center">
            <select
              className="field h-10 sm:w-auto max-w-full"
              aria-label="Course"
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
            >
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c.batch} value={c.batch}>
                  {c.name} · {c.batch}
                </option>
              ))}
            </select>
            <Find
              value={search}
              change={setSearch}
              placeholder="Search assignments"
            />
            <button
              className="btn border h-10 px-3 aria-pressed:bg-sys-active aria-pressed:text-sys-accent aria-pressed:border-sys-accent"
              aria-pressed={waiting}
              onClick={() => {
                const url = new URL(window.location.href);
                if (waiting) url.searchParams.delete("filter");
                else url.searchParams.set("filter", "Ungraded");
                window.history.replaceState(null, "", url);
              }}
            >
              Needs grading ·{" "}
              {matches.reduce((n, t) => n + counts(t).waiting, 0)}
            </button>
          </div>
          <section
            aria-label="Assignments"
            className="rounded-xl border bg-sys-panel overflow-hidden"
          >
            <div className="hidden lg:grid grid-cols-[minmax(0,1fr)_7rem_9rem_6rem_12rem] gap-4 bg-sys-surface text-sys-secondary px-5 py-3 text-xs font-medium">
              <span>Assignment / Course</span>
              <span>Due</span>
              <span>Submitted</span>
              <span>Ungraded</span>
              <span />
            </div>
            {filtered.map((t) => (
              <div
                key={t.id}
                className="grid lg:grid-cols-[minmax(0,1fr)_12rem] items-center gap-4 px-5 py-4 lg:py-0 border-t first:border-0 hover:bg-sys-hover transition-colors"
              >
                <button
                  className="whitespace-normal text-left grid grid-cols-3 lg:grid-cols-[minmax(0,1fr)_7rem_9rem_6rem] gap-4 items-center lg:py-5"
                  onClick={() => show(t)}
                  aria-haspopup="dialog"
                >
                  <span className="flex items-center gap-3 col-span-3 lg:col-span-1">
                    <span className="p-2.5 rounded-lg bg-sys-accent-tint text-sys-accent">
                      <NotebookPen size={18} />
                    </span>
                    <span>
                      <strong className="block font-semibold text-sm">
                        {t.title}
                      </strong>
                      <span className="block mt-1 text-sys-secondary">
                        {course(t)} · Average {classAverage(t)}
                      </span>
                    </span>
                  </span>
                  <span>
                    <span className="lg:hidden">Due </span>
                    {due(t)}
                  </span>
                  <Progress task={t} />
                  <span
                    className={
                      counts(t).waiting
                        ? "font-semibold text-sys-accent"
                        : "text-sys-secondary"
                    }
                  >
                    {counts(t).waiting}
                    <span className="lg:hidden"> ungraded</span>
                  </span>
                </button>
                {full(t)}
              </div>
            ))}
            {!filtered.length && (
              <p role="status" className="p-10 text-center text-sys-secondary">
                {!available.length && !assignments.length
                  ? "No assigned courses this term."
                  : assignments.length
                    ? "No assignments match these filters."
                    : "No assignments yet."}
              </p>
            )}
          </section>
          {preview && (
            <InspectorDrawer
              title="Assignment overview"
              close={() => show(undefined)}
            >
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg">{preview.title}</h3>
                  <p className="text-sys-secondary">
                    {course(preview)} · Due {due(preview)}
                  </p>
                </div>
                <Summary task={preview} />
                <AssignmentBrief brief={preview.brief} />
                {full(preview)}
                <h3>Students</h3>
                {preview.students.map((s) => (
                  <div
                    key={s.id}
                    className="flex gap-3 justify-between border-b pb-3"
                  >
                    <span>
                      {s.name}
                      <small className="block text-sys-secondary">{s.id}</small>
                    </span>
                    <span>
                      {status(s) === "Ungraded" ? "Submitted" : status(s)}
                    </span>
                  </div>
                ))}
              </div>
            </InspectorDrawer>
          )}
          {creating && (
            <NewTask
              courses={available}
              initial={batch}
              close={() => create(false)}
            />
          )}
        </>
      )}
    </div>
  );
}

function NewTask({
  courses,
  initial,
  close,
}: {
  courses: Courses;
  initial: string;
  close: () => void;
}) {
  const { send, busy, error, term } = useSubmission();
  const [batch, change] = useState(initial);
  const course = courses.find((c) => c.batch === batch) ?? courses[0];
  return (
    <InspectorDrawer title="Create assignment" close={close}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const value = data.get("value"),
            target = data.get("target");
          void send(
            {
              kind: "assignment",
              target,
              value,
              date: data.get("date"),
              instructions: data.get("instructions"),
              pdf: data.getAll("pdf"),
              rubric: data.get("rubric"),
              maxMarks: data.get("maxMarks"),
              batch:
                target === "all"
                  ? course.targets.map((t) => ({ target: t.id, value }))
                  : undefined,
            },
            base + "?batch=" + encodeURIComponent(course.batch),
          );
        }}
      >
        <label>
          Course
          <select
            className="field"
            value={course.batch}
            onChange={(e) => change(e.target.value)}
          >
            {courses.map((c) => (
              <option key={c.batch} value={c.batch}>
                {c.name} · {c.batch}
              </option>
            ))}
          </select>
        </label>
        <label>
          Assign to
          <select className="field" name="target" key={course.batch}>
            {course.targets.length <= 200 && (
              <option value="all">
                Entire course ({course.targets.length})
              </option>
            )}
            {course.targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} · {t.student}
              </option>
            ))}
          </select>
        </label>
        <label>
          Assignment title
          <input
            className="field"
            name="value"
            required
            maxLength={200}
            pattern=".*\S.*"
          />
        </label>
        <AssignmentFields />
        <label>
          Due date
          <input
            className="field"
            name="date"
            type="date"
            min={term?.startsOn}
            max={term?.endsOn}
            required
          />
        </label>
        <label>
          Maximum marks
          <input
            className="field"
            name="maxMarks"
            type="number"
            required
            min={1}
            defaultValue={100}
          />
        </label>
        <label>
          Grading rubric (optional)
          <textarea className="field" name="rubric" rows={5} maxLength={1500} />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="btn primary w-full h-10" disabled={busy}>
          {busy ? "Creating…" : "Create assignment"}
        </button>
      </form>
    </InspectorDrawer>
  );
}

function Work({
  student,
  s = student.submission,
}: {
  student: Student;
  s?: Student["submission"];
}) {
  if (!s) return <>No submission</>;
  return (
    <div className="space-y-1">
      {s.pdf && (
        <a
          href={"/api/submissions/" + s.id}
          className="inline-flex gap-1.5 items-center underline underline-offset-2 text-sys-accent"
          target="_blank"
          rel="noopener noreferrer"
        >
          <FileText size={16} className="shrink-0" />
          {s.pdf}
        </a>
      )}
      {s.value !== s.pdf && <p className="whitespace-pre-wrap">{s.value}</p>}
    </div>
  );
}
function FullView({ task, course }: { task: Task; course: string }) {
  const { session } = useSession();

  const [grading, review] = useState<Student>();
  const [extension, extend] = useState<Student>();
  if (!session) return null;
  return (
    <>
      <Link href={base} className="btn text-sys-accent">
        <ArrowLeft size={15} />
        All assignments
      </Link>
      <MarksSheet
        assignment
        actor={session.userId}
        term={session.activeTerm.id}
        heading={
          <>
            <h2 className="text-xl tracking-tight">{task.title}</h2>
            <p className="text-sys-secondary">
              {course} · Due {due(task)} · {task.max} marks
            </p>
            <Summary task={task} />
            {task.author && (
              <p className="text-xs text-sys-secondary">
                Assigned by {task.author} ·{" "}
                {stamp.format(new Date(task.created))} IST
              </p>
            )}
            <AssignmentBrief brief={task.brief} />
          </>
        }
        sheet={{
          id: task.markKey,
          title: task.title,
          batch: task.batch,
          max: task.max,
          roster: task.students.map((s) => {
            const row = ["Pending", "Completed"].includes(
              s.submission?.status ?? "",
            )
              ? s.submission
              : undefined;
            return {
              student: s.id,
              name: s.name,
              score:
                s.grade === undefined ? null : Number.parseInt(s.grade, 10),
              revision: row?.revision ?? 0,
              submission: row?.id,
              offlineReview: row?.missingAttachment,
              locked:
                s.grade !== undefined ||
                (!!row &&
                  (row.missingAttachment || row.action !== "Grade submission")),
              submitted: row
                ? stamp.format(new Date(row.submitted))
                : undefined,
              work:
                row ||
                s.previous.length ||
                s.submission ||
                s.due !== task.due ? (
                  <div className="space-y-2">
                    {s.due !== task.due && (
                      <p className="text-xs">Individual due date · {s.due}</p>
                    )}
                    {row ? (
                      <div className="space-y-1">
                        <Work student={s} />
                        {row.missingAttachment ? (
                          <p>
                            Use Grade with feedback to confirm offline review.
                          </p>
                        ) : (
                          <a
                            className="btn border text-xs"
                            href={
                              row.pdf
                                ? "/api/submissions/" + row.id + "?download=1"
                                : "data:text/plain;charset=utf-8," +
                                  encodeURIComponent(row.value)
                            }
                            download={row.pdf ?? s.id + ".txt"}
                          >
                            <Download size={13} />
                            Download
                          </a>
                        )}
                      </div>
                    ) : (
                      <p>Missing</p>
                    )}
                    {!!(s.previous.length || (!row && s.submission)) && (
                      <details>
                        <summary className="cursor-pointer text-sys-accent">
                          Submission history
                        </summary>
                        {(!row && s.submission
                          ? [s.submission, ...s.previous]
                          : s.previous
                        ).map((attempt) => (
                          <article key={attempt.id} className="border-t py-2">
                            <p>
                              {stamp.format(new Date(attempt.submitted))} IST ·{" "}
                              {attempt.status}
                            </p>
                            <Work student={s} s={attempt} />
                          </article>
                        ))}
                      </details>
                    )}
                  </div>
                ) : undefined,
              feedback:
                !row && s.grade === undefined && s.source ? (
                  <button
                    type="button"
                    className="btn text-sys-accent text-xs"
                    onClick={() => extend(s)}
                  >
                    Extend deadline
                  </button>
                ) : row?.action === "Grade submission" ? (
                  <button
                    className="btn text-sys-accent text-xs"
                    onClick={() => review(s)}
                  >
                    Grade with feedback
                  </button>
                ) : s.grade?.includes("/") ? (
                  <p className="text-xs text-sys-secondary">
                    {s.grade.split(" · ").slice(1).join(" · ")}
                  </p>
                ) : null,
            };
          }),
        }}
      />
      {extension && (
        <Extension student={extension} close={() => extend(undefined)} />
      )}
      {grading && <Grade student={grading} close={() => review(undefined)} />}
    </>
  );
}
function Extension({
  student,
  close,
}: {
  student: Student;
  close: () => void;
}) {
  const { send, busy, error, term } = useSubmission();
  const nextDay = new Date(Date.parse(student.due.slice(0, 10)) + 86400000)
    .toISOString()
    .slice(0, 10);
  return (
    <InspectorDrawer title="Extend deadline" close={close}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void send({
            ...student.source,
            action: "Extend assignment",
            value: new FormData(e.currentTarget).get("date"),
          });
        }}
      >
        <p>
          {student.name} · {student.id}
        </p>
        <p>Current deadline · {student.due}</p>
        <label className="block">
          New due date
          <input
            required
            className="field"
            name="date"
            type="date"
            min={nextDay}
            max={term?.endsOn}
          />
        </label>
        <p className="text-sys-secondary">
          Only this student will receive the extension, through 23:59 on the
          selected date.
        </p>
        {error && <p role="alert">{error}</p>}
        <button className="btn primary w-full min-h-10" disabled={busy}>
          Save extension
        </button>
      </form>
    </InspectorDrawer>
  );
}
function Grade({ student, close }: { student: Student; close: () => void }) {
  const { send, busy, error } = useSubmission();
  const row = student.submission!;
  return (
    <InspectorDrawer title="Grade submission" close={close} wide={!!row.pdf}>
      <div
        className={row.pdf ? "grid lg:grid-cols-[3fr_2fr] gap-5" : undefined}
      >
        <SubmissionPreview row={row} />
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            void send({
              id: row.id,
              revision: row.revision,
              action: row.action,
              value: data.get("score"),
              feedback: data.get("feedback"),
              offlineReviewed: data.has("offlineReviewed"),
            });
          }}
        >
          <div>
            <h3>
              {student.name} · {student.id}
            </h3>
            <p>{stamp.format(new Date(row.submitted))} IST</p>
          </div>
          <p>
            {row.assignmentTitle} · Assignment due {student.due}
          </p>
          {row.missingAttachment && <OfflineReview />}
          {!row.pdf ? (
            <Work student={student} />
          ) : (
            row.value !== row.pdf && (
              <p className="whitespace-pre-wrap">{row.value}</p>
            )
          )}
          {row.rubric && (
            <div>
              <h3>Grading rubric</h3>
              <p className="whitespace-pre-wrap">{row.rubric}</p>
            </div>
          )}
          <label>
            Grade out of {row.maxMarks}
            <input
              className="field"
              name="score"
              type="number"
              required
              min={0}
              max={row.maxMarks}
            />
          </label>
          <label>
            Feedback (optional)
            <textarea
              className="field"
              name="feedback"
              rows={5}
              maxLength={1500}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="btn primary w-full h-10" disabled={busy}>
            {busy ? "Saving…" : "Publish grade"}
          </button>
        </form>
      </div>
    </InspectorDrawer>
  );
}
