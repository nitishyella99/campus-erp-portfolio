"use client";

import Link from "next/link";
import { useState } from "react";
import type { Overview } from "@/services/overview";

type Rows = Overview["performance"];
const measures = [
  ["Attendance", "Recorded sessions attended", 100],
  ["Exam average", "Mean percentage across scored exams", 100],
  ["Internal average", "Mean percentage of published internal marks", 100],
  ["Assignment average", "Mean percentage across graded assignments", 100],
  [
    "Submission rate",
    "Submitted or graded assignments out of all assigned",
    100,
  ],
] as const;

const emptyStates = [
  [
    "No sessions have been recorded.",
    "Open attendance",
    "/operations/attendance",
  ],
  [
    "No exams have recorded scores.",
    "Review completed exams",
    "/operations/duties",
  ],
  [
    "No internal marks have been published.",
    "Review internal marks",
    "/exams/marks",
  ],
  [
    "No assignments have been graded.",
    "Review assignments",
    "/operations/assignments",
  ],
  [
    "No assignments have been set.",
    "Open assignments",
    "/operations/assignments",
  ],
] as const;

function average(values: number[]) {
  return values.length
    ? values.reduce((sum, n) => sum + n, 0) / values.length
    : null;
}

function summarize(rows: Rows) {
  function rate(
    count: "attended" | "submitted",
    total: "recorded" | "assigned",
  ) {
    const denominator = rows.reduce((sum, row) => sum + row[total], 0);
    return denominator
      ? (100 * rows.reduce((sum, row) => sum + row[count], 0)) / denominator
      : null;
  }
  return [
    rate("attended", "recorded"),
    average(rows.flatMap((row) => row.exams)),
    average(
      rows.flatMap((row) => (row.internal === null ? [] : [row.internal])),
    ),
    average(rows.flatMap((row) => row.coursework)),
    rate("submitted", "assigned"),
  ];
}

function format(value: number | null, max: number) {
  return value === null
    ? "—"
    : value.toFixed(1) + (max === 100 ? "%" : " / 20");
}

export function FacultyReports({
  rows,
  scope,
  reference,
}: {
  rows: Rows;
  scope: string;
  reference: number;
}) {
  const [batch, select] = useState("");
  const [metric, show] = useState(0);
  const [students, compare] = useState(false);
  const courses = new Map(rows.map((r) => [r.batch, r.course]));
  const filtered = rows.filter((row) => !batch || row.batch === batch);
  const studentCount = new Set(filtered.map((row) => row.id)).size;
  const [emptyMessage, emptyAction, emptyHref] = emptyStates[metric];
  const totals = summarize(filtered);
  const [title, description, max] = measures[metric];
  const groups = Object.groupBy(filtered, (r) => (students ? r.id : r.batch));
  const bars = Object.values(groups)
    .flatMap((group) => {
      if (!group?.length) return [];
      const row = group[0];
      return [
        {
          id: students ? row.id : row.batch,
          name: students ? row.name : row.course,
          href: students
            ? "/students?id=" + encodeURIComponent(row.id)
            : "/operations/courses?batch=" + encodeURIComponent(row.batch),
          value: summarize(group)[metric],
        },
      ];
    })
    .sort(
      (a, b) =>
        (b.value ?? -1) - (a.value ?? -1) || a.name.localeCompare(b.name),
    );
  return (
    <div className="faculty mx-auto max-w-6xl p-4 sm:p-6 space-y-5 tabular-nums">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg">Student performance</h2>
          <p className="text-sys-secondary">
            {scope} · {studentCount}{" "}
            {studentCount === 1 ? "student" : "students"}
          </p>
        </div>
        <select
          className="field max-w-full sm:max-w-80"
          aria-label="Filter by course"
          value={batch}
          onChange={(e) => {
            select(e.target.value);
            compare(!!e.target.value);
          }}
        >
          <option value="">All assigned courses</option>
          {[...courses].map(([id, name]) => (
            <option key={id} value={id}>
              {name} · {id}
            </option>
          ))}
        </select>
      </header>
      {!rows.length ? (
        <p>No enrolled students in your assigned courses this term.</p>
      ) : (
        <>
          <div
            role="group"
            aria-label="Choose a measure to chart"
            className="grid grid-cols-2 lg:grid-cols-5 gap-2 max-lg:[&>button:last-child]:col-span-2"
          >
            {measures.map(([name, , limit], index) => (
              <button
                key={name}
                aria-pressed={index === metric}
                onClick={() => show(index)}
                className="rounded-lg border p-3 text-left transition-colors hover:bg-sys-hover aria-pressed:border-sys-accent aria-pressed:bg-sys-accent-tint aria-pressed:text-sys-accent"
              >
                <span className="block text-xs font-medium">{name}</span>
                <strong className="block mt-2 text-xl font-semibold">
                  {format(totals[index], limit)}
                </strong>
              </button>
            ))}
          </div>
          <figure className="rounded-xl border bg-sys-panel p-4 sm:p-5">
            <figcaption className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h3>
                  {title} by {students ? "student" : "course"}
                </h3>
                <p className="text-xs text-sys-secondary mt-1">{description}</p>
              </div>
              <div
                role="group"
                aria-label="Compare by"
                className="flex border rounded-lg p-1"
              >
                {["Courses", "Students"].map((label, i) => (
                  <button
                    key={label}
                    className="btn aria-pressed:bg-sys-active aria-pressed:text-sys-accent"
                    aria-pressed={students === !!i}
                    onClick={() => compare(!!i)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </figcaption>
            {totals[metric] === null ? (
              <div className="py-12 text-center text-sys-secondary">
                <p>{emptyMessage}</p>
                <Link href={emptyHref} className="btn text-sys-accent mt-2">
                  {emptyAction}
                </Link>
              </div>
            ) : (
              <div
                key={metric + String(students) + batch}
                className="mt-5 max-h-96 overflow-y-auto"
                aria-live="polite"
              >
                <div
                  className="grid grid-cols-[minmax(0,1fr)_2fr_5rem] gap-3 text-xs text-sys-secondary pb-2"
                  aria-hidden
                >
                  <span>{students ? "Student" : "Course"}</span>
                  <div className="flex justify-between">
                    <span>0</span>
                    <span>{max / 2}</span>
                    <span>
                      {max}
                      {max === 100 ? "%" : ""}
                    </span>
                  </div>
                </div>
                {bars.map((bar) => (
                  <Link
                    key={bar.id}
                    href={bar.href}
                    className="grid grid-cols-[minmax(0,1fr)_2fr_5rem] items-center gap-3 py-3 border-t hover:bg-sys-hover"
                  >
                    <span className="break-words">
                      {bar.name}
                      <small className="block text-sys-secondary">
                        {bar.id}
                      </small>
                    </span>
                    <span className="relative h-3 rounded bg-sys-active">
                      {bar.value !== null && (
                        <span
                          className="block h-full bg-sys-accent rounded"
                          style={{
                            width: Math.min(100, (100 * bar.value) / max) + "%",
                          }}
                        />
                      )}
                      {metric === 0 && reference>0 && (
                        <span
                          className="absolute -inset-y-1 border-l border-dashed border-current"
                          style={{ left: reference + "%" }}
                        />
                      )}
                    </span>
                    <span className="text-right font-medium">
                      {bar.value === null ? "No data" : format(bar.value, max)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
            <div className="mt-4 border-t pt-3 flex flex-wrap items-center gap-2 justify-between text-xs text-sys-secondary">
              <span>
                {metric === 0 && reference>0
                  ? "Dashed line indicates the " +
                    reference +
                    "% attendance reference. "
                  : ""}
                Missing records are excluded from averages.
              </span>
              <Link href="/operations/advising" className="btn text-sys-accent">
                Exam rankings
              </Link>
            </div>
          </figure>
        </>
      )}
    </div>
  );
}
