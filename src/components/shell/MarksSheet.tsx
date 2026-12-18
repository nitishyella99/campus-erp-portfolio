"use client";
import { useSession } from "@/context/SessionContext";
import { parseMarksCsv, validMark } from "@/lib/grading";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { StatePill } from "../core/StatePill";
import { Download, Upload, Pencil } from "lucide-react";
import type { ReactNode } from "react";
export function MarksSheet({
  heading,
  tools,

  sheet,
  actor,
  term,
  assignment = false,
}: {
  heading: ReactNode;
  tools?: ReactNode;
  sheet: {
    id: string;
    max: number;
    batch: string;
    title: string;
    roster: {
      student: string;
      name: string;
      score: number | null;
      revision: number;
      locked: boolean;
      offlineReview?: boolean;
      submission?: string;
      work?: ReactNode;
      submitted?: string;
      feedback?: ReactNode;
    }[];
  };
  actor: string;
  term: string;
  assignment?: boolean;
}) {
  const review = !useSession().session?.demo && !assignment;
  const router = useRouter();
  const fieldset = useRef<HTMLFieldSetElement>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const warning = useRef<HTMLDialogElement>(null);
  const editable = sheet.roster.filter((r) => !r.locked);
  const rows = editable.filter(
    (r) => !!draft[r.student] && draft[r.student] !== String(r.score),
  );
  async function upload(file: File) {
    setBusy(true);
    try {
      if (file.size > 1000000) throw Error();
      const values = parseMarksCsv(
        await file.text(),
        new Set(editable.map((r) => r.student)),
        sheet.max,
      );
      setDraft(values);
      setSearch("");
      setFilter("");
      setMessage("CSV loaded.");
    } catch {
      setMessage(
        "Import cancelled. Use the template with unique student IDs and whole marks from 0 to " +
          sheet.max +
          ".",
      );
    } finally {
      setBusy(false);
    }
  }
  const missing = rows.filter((r) => !r.submission && r.score === null);
  async function publish(confirmed = false) {
    if (
      !rows.length ||
      rows.some((r) => !validMark(draft[r.student], sheet.max))
    ) {
      setMessage("Enter changed marks from 0 to " + sheet.max + ".");
      return;
    }
    if (!confirmed && missing.length) {
      warning.current?.showModal();
      return;
    }
    setBusy(true);
    try {
      const result = await fetch(assignment ? "/api/work" : "/api/exam-marks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actor,
          term,
          ...(assignment
            ? { kind: "assignmentMarks", assignment: sheet.id }
            : { exam: sheet.id }),
          rows: rows.map(({ student, revision, submission }) => ({
            submission,
            student,
            revision,
            score: Number(draft[student]),
          })),
        }),
      });
      if (!result.ok) throw Error();
      setMessage(review ? "Submitted for review." : "Marks published.");
      router.refresh();
    } catch {
      setMessage(
        "Could not confirm publication. Refresh to check the latest marks and course access.",
      );
    } finally {
      setBusy(false);
    }
  }
  const list = sheet.roster.filter(
    (r) =>
      (r.name + " " + r.student)
        .toLowerCase()
        .includes(search.trim().toLowerCase()) &&
      (!filter ||
        (filter === "Submitted"
          ? !!r.submitted
          : filter === "Missing"
            ? !r.submitted
            : filter === "Graded"
              ? r.score !== null
              : r.score === null)),
  );
  return (
    <fieldset ref={fieldset} disabled={busy} className="min-w-0 space-y-4">
      <header className="flex flex-wrap justify-between items-start gap-4">
        <div className="space-y-2 flex-1 min-w-[min(100%,300px)]">
          {heading}
        </div>
        <div className="flex gap-2 flex-wrap sm:justify-end sm:max-w-[480px]">
          {!!editable.length && (
            <>
              <button
                className="btn border"
                onClick={() =>
                  fieldset.current
                    ?.querySelector<HTMLInputElement>('input[type="number"]')
                    ?.focus()
                }
              >
                <Pencil size={14} />
                Enter marks manually
              </button>
              <a
                className="btn border"
                download={sheet.batch + "-" + sheet.title + ".csv"}
                href={
                  "data:text/csv;charset=utf-8," +
                  encodeURIComponent(
                    "student_id,marks\n" +
                      editable.map((r) => r.student + ",").join("\n"),
                  )
                }
              >
                <Download size={14} />
                CSV template
              </a>
              <label className="btn border cursor-pointer relative overflow-hidden focus-within:ring-2">
                <Upload size={14} />
                Upload marks CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void upload(file);
                  }}
                />
              </label>
              <button
                className="btn primary"
                disabled={!rows.length}
                onClick={() => publish()}
              >
                {review ? "Submit for review" : "Publish marks"}
                {rows.length ? " (" + rows.length + ")" : ""}
              </button>
            </>
          )}
          {tools}
        </div>
      </header>
      {message && <p role="status">{message}</p>}
      {!!sheet.roster.length && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              className="field max-w-64"
              aria-label="Search students"
              placeholder="Search students"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="btn border"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label="Filter students"
            >
              <option value="">All students</option>
              {[
                ...(assignment ? ["Submitted", "Missing"] : []),
                "Graded",
                "Ungraded",
              ].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </div>
          <div className="overflow-auto rounded-xl border bg-sys-panel">
            <table className="w-full text-left tabular-nums [&_td]:py-3 [&_td]:px-4 [&_th]:px-4 [&_th]:py-2.5">
              <thead className="text-xs text-sys-secondary bg-sys-surface whitespace-nowrap">
                <tr>
                  <th>Student</th>
                  {assignment && (
                    <>
                      <th>Submission</th>
                      <th>Submitted (IST)</th>
                    </>
                  )}
                  <th>Status</th>
                  <th>Marks / {sheet.max}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => {
                  const changed = rows.includes(r);
                  return (
                    <tr key={r.student} className="border-t hover:bg-sys-hover">
                      <td className="min-w-44">
                        <strong className="font-medium">{r.name}</strong>
                        <p className="text-xs text-sys-secondary mt-1">
                          {r.student}
                        </p>
                      </td>
                      {assignment && (
                        <>
                          <td>
                            {r.work ?? (
                              <StatePill label="Missing" tone="danger" />
                            )}
                          </td>
                          <td className="text-sys-secondary">
                            {r.submitted ?? "—"}
                          </td>
                        </>
                      )}
                      <td>
                        <StatePill
                          label={
                            changed
                              ? "Draft"
                              : r.score !== null
                                ? "Graded"
                                : r.offlineReview
                                  ? "Offline review"
                                  : r.locked
                                  ? "In review"
                                  : "Ungraded"
                          }
                          tone={
                            changed
                              ? "info"
                              : r.score !== null
                                ? "positive"
                                : "warning"
                          }
                        />
                      </td>
                      <td>
                        {r.locked ? (
                          (r.score ?? "—")
                        ) : (
                          <input
                            type="number"
                            aria-label={"Marks for " + r.name}
                            className="field !w-24"
                            placeholder="—"
                            min={0}
                            max={sheet.max}
                            value={draft[r.student] ?? r.score ?? ""}
                            onChange={(e) => {
                              setDraft({
                                ...draft,
                                [r.student]: e.target.value,
                              });
                              setMessage("");
                            }}
                          />
                        )}
                        {r.feedback}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!list.length && (
              <p className="text-center p-6">No matching students.</p>
            )}
          </div>
        </>
      )}
      <dialog
        ref={warning}
        aria-labelledby="missing-title"
        className="m-auto rounded-xl border bg-sys-panel text-sys-primary shadow-xl p-6 max-w-[min(420px,94vw)] backdrop:bg-black/35 space-y-4"
      >
        <h2 id="missing-title">
          {assignment
            ? "Grade without a submission?"
            : review
              ? "Submit without an answer script?"
              : "Publish without an answer script?"}
        </h2>
        <p>
          {assignment
            ? "These students have no submission. Publishing their marks closes submission for this assignment."
            : "No exam answer script is recorded for these students."}
        </p>
        <ul className="max-h-48 overflow-auto">
          {missing.map((r) => (
            <li key={r.student}>
              {r.name} · {r.student}
            </li>
          ))}
        </ul>
        <div className="flex justify-end gap-2">
          <button
            className="btn border"
            onClick={() => warning.current?.close()}
          >
            Cancel
          </button>
          <button
            className="btn primary"
            onClick={() => {
              warning.current?.close();
              void publish(true);
            }}
          >
            {review ? "Submit anyway" : "Publish anyway"}
          </button>
        </div>
      </dialog>
    </fieldset>
  );
}
