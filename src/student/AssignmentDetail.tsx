"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, FileText, Upload } from "lucide-react";
import { AssignmentBrief, PdfInput } from "@/components/shell/AssignmentBrief";
import { useSubmission } from "@/components/shell/Operations";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import { Pill, useRecords } from "./ui";
import { dayKey } from "./data";
import { calendarUrl } from "./calendar";

const base = "/academics?tab=assessment";
export function assignmentUrl(target: string) {
  return base + "&assignment=" + encodeURIComponent(target);
}

export function AssignmentDetail({
  target,
  submitting,
}: {
  target: string;
  submitting: boolean;
}) {
  const router = useRouter();
  const {
    courses,
    tasks,
    assignmentScores,
    assignmentLimits,
    assignmentBriefs,
    pilot,
    extensions,
    closedAssignments,
    submissions,
  } = useRecords();
  const task = tasks.find(
    ([title, i, date, , , original = date]) =>
      [courses[+i].subjectBatchId, title, original].join("/") === target,
  );
  const back = (
    <Link className="btn text-sys-accent" href={base}>
      <ArrowLeft size={15} />
      All assignments
    </Link>
  );
  if (!task)
    return (
      <>
        {back}
        <p>No assignment in this term.</p>
      </>
    );
  const [title, i, date, status, time] = task,
    course = courses[+i];
  const mark = assignmentScores.find((x) => x.target === target);
  const history = submissions.filter((row) => row.target === target).reverse();
  const due = [date, time].filter(Boolean).join(" · ");
  const href = assignmentUrl(target);
  const extension = extensions.find((e) => e.target === target);
  const closed = status === "Pending" && closedAssignments.includes(target);
  return (
    <div className="max-w-6xl mx-auto space-y-5 [overflow-wrap:anywhere]">
      {back}
      <header className="space-y-2">
        <p className="text-sys-secondary">
          {course.subjectName} · {course.subjectBatchId} · {course.facultyName}
        </p>
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      </header>
      <div className="grid items-start lg:grid-cols-[minmax(0,1fr)_20rem] gap-5">
        <div className="border rounded-xl p-5 md:p-6 bg-sys-panel">
          <AssignmentBrief brief={assignmentBriefs[target]} />
        </div>
        <aside className="border rounded-xl p-5 bg-sys-panel space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold">Your work</h3>
            <Pill label={closed ? "Closed" : status} />
          </div>
          <div className="space-y-2 border-y py-4">
            <p className="flex flex-wrap justify-between gap-1">
              <span className="text-sys-secondary">Due</span>
              <Link
                className="text-sys-accent hover:underline"
                href={calendarUrl(dayKey(date), "Deadlines")}
              >
                {due}
              </Link>
            </p>
            <p className="flex justify-between">
              <span className="text-sys-secondary">
                {mark ? "Marks" : "Maximum marks"}
              </span>
              <strong>
                {mark
                  ? mark.score + " / " + mark.max
                  : assignmentLimits[target]}
              </strong>
            </p>
          </div>
          {mark?.feedback && (
            <div>
              <h3 className="font-semibold">Faculty feedback</h3>
              <p className="whitespace-pre-wrap mt-1">{mark.feedback}</p>
            </div>
          )}
          {pilot && status === "Pending" && (
            <Link
              className="btn border w-full min-h-10"
              href={
                extension
                  ? "/inbox?id=" + extension.id
                  : "/academics?tab=work&action=extension&target=" +
                    encodeURIComponent(target)
              }
            >
              {extension
                ? "Track extension request"
                : "Request assignment extension"}
            </Link>
          )}
          {closed ? (
            <>
              <button className="btn border w-full min-h-10" disabled>
                Submit assignment
              </button>
              <p className="text-sys-secondary">
                Submissions are closed until the deadline is extended.
              </p>
            </>
          ) : status === "Pending" ? (
            <Link
              className="btn primary w-full min-h-10"
              href={href + "&submit=1"}
            >
              <Upload size={16} />
              Submit assignment
            </Link>
          ) : (
            !mark?.offline && (
              <Link
                className="btn border w-full min-h-10"
                href={"/inbox?kind=submission&q=" + encodeURIComponent(title)}
              >
                View submission
              </Link>
            )
          )}
          {history.map((row) => (
            <article key={row.id} className="border-t pt-4 space-y-2">
              <p className="text-sys-secondary text-xs">
                {row.status === "Pending"
                  ? "Awaiting grade"
                  : row.status === "Completed"
                    ? "Graded"
                    : row.status}{" "}
                ·{" "}
                <time dateTime={row.submittedAt}>
                  {new Date(row.submittedAt).toLocaleString("en-GB", {
                    timeZone: "Asia/Kolkata",
                  })}{" "}
                  IST
                </time>
              </p>
              {row.file && (
                <a
                  className="flex items-center gap-2 text-sys-accent hover:underline"
                  href={"/api/submissions/" + row.id}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <FileText size={16} className="shrink-0" />
                  {row.file}
                </a>
              )}
              {row.response !== row.file && (
                <p className="whitespace-pre-wrap">{row.response}</p>
              )}
              <p className="text-xs">Submission reference · {row.id}</p>
              {!row.file && row.response?.endsWith("(metadata only)") && (
                <p className="text-xs text-sys-secondary">
                  Only the file name was imported. Ask your instructor for the
                  original file and include the submission reference above.
                </p>
              )}
              {row.reason && <p>Faculty note · {row.reason}</p>}
            </article>
          ))}
        </aside>
      </div>
      {submitting && !closed && status === "Pending" && (
        <Submit
          target={target}
          title={title}
          due={due}
          close={() => router.replace(href)}
        />
      )}
    </div>
  );
}

function Submit({
  target,
  title,
  due,
  close,
}: {
  target: string;
  title: string;
  due: string;
  close: () => void;
}) {
  const { send, owner, busy, error } = useSubmission();
  const [file, setFile] = useState("");
  const [answer, setAnswer] = useState("");
  return (
    <InspectorDrawer title="Submit assignment" close={close}>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          const pdf = new FormData(e.currentTarget).get("pdf");
          void send(
            {
              kind: "submission",
              target: owner + target,
              value: answer.trim() || file,
              pdf,
            },
            assignmentUrl(target),
          );
        }}
      >
        <div>
          <h3 className="font-semibold">{title}</h3>
          <p className="text-sys-secondary mt-1">Due {due}</p>
        </div>
        <p>Write your answer, attach a file, or include both.</p>
        <label className="block">
          Your answer
          <textarea
            name="value"
            className="field"
            rows={8}
            maxLength={2000}
            value={answer}
            required={!file}
            onChange={(e) => setAnswer(e.target.value)}
          />
        </label>
        <PdfInput select={setFile} />
        {error && <p role="alert">{error}</p>}
        <button
          className="btn primary w-full min-h-10"
          disabled={busy || (!answer.trim() && !file)}
        >
          {busy ? "Submitting…" : "Submit assignment"}
        </button>
      </form>
    </InspectorDrawer>
  );
}
