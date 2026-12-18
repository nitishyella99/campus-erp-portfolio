"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { useRecords } from "./ui";
import { dayKey, shortDay } from "./data";

type Mark = {
  name: string;
  value?: number | string;
  max?: number;
  date?: string;
  pending?: string;
};

function Breakdown({ title, rows }: { title: string; rows: Mark[] }) {
  return (
    <section className="min-w-0" aria-label={title}>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <dl className="divide-y">
        {rows.map(({ name, value, max, date, pending }, index) => (
          <div
            key={name + index}
            className="flex items-baseline justify-between gap-3 py-2.5"
          >
            <dt className="min-w-0 break-words text-sys-secondary">
              {name}
              {date && (
                <span className="block text-xs mt-0.5">{shortDay(date)}</span>
              )}
            </dt>
            <dd className="text-right tabular-nums shrink-0">
              {value == null ? (
                <span className="text-xs text-sys-secondary">
                  {pending ?? "Not published"}
                </span>
              ) : (
                <strong className="font-semibold">
                  {value}
                  {max && value !== "Absent" && (
                    <span className="font-normal text-sys-secondary">
                      {" "}
                      / {max}
                    </span>
                  )}
                </strong>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function SubjectMarks({ index }: { index: number }) {
  const {
    courses,
    conducted,
    published,
    assignmentScores,
    result,
    examDates,
    observedOn,
    scheme,
  } = useRecords();
  const batch = courses[index].subjectBatchId;
  const sittings = conducted.filter((e) => e.batch === batch);
  const official =
    result.released === "allowed" ? result.marks[index] : undefined;
  const internal = published.find((e) => e.batch === batch);
  const examDate = examDates[index]?.[1];

  // Individual internal and assignment scores are separate releases. Only the
  // official semester record determines the final total and grade.
  const components: Mark[] = ["Mid Term I", "Mid Term II", "End Term"].map(
    (name, i) => {
      const exam = sittings.find((e) => e.component === i);
      const date = exam?.date ?? (i === 2 ? examDate : undefined);
      return {
        name,
        date,
        max: exam?.max ?? (i === 2 ? scheme.final : 20),
        value: official?.[i] ?? exam?.score ?? undefined,
        pending:
          date && dayKey(date) > dayKey(observedOn)
            ? "Upcoming"
            : !date
              ? "Not scheduled"
              : "Not published",
      };
    },
  );
  if (internal)
    components.push({
      name: "Internal",
      value: internal.score,
      max: scheme.internal,
    });
  for (const assignment of assignmentScores.filter((a) => a.batch === batch)) {
    components.push({
      name: assignment.title,
      value: assignment.score,
      max: assignment.max,
    });
  }
  const [first, second, final] = components;
  const mids =
    typeof first.value === "number" && typeof second.value === "number"
      ? first.value + second.value
      : undefined;
  const parameters: Mark[] = [
    { name: "Midterms combined", value: mids, max: 40 },
    { name: "End term", value: final.value, max: 60, pending: final.pending },
    {
      name: "Total marks",
      value: official?.reduce((sum, n) => sum + n, 0),
      max: 100,
    },
    {
      name: "Grade",
      value: result.released === "allowed" ? result.grades[index] : undefined,
    },
  ];
  return (
    <div className="grid md:grid-cols-2 bg-sys-surface border-t gap-5 md:gap-8 p-4 md:p-6">
      <Breakdown title="Parameter-wise marks" rows={parameters} />
      <Breakdown title="Component marks" rows={components} />
    </div>
  );
}

export function ExamOverview() {
  const { courses, ticket, result, examDates, observedOn } = useRecords();
  const next = examDates
    .map((x) => x[1])
    .filter((d) => d >= observedOn)
    .sort()[0];
  const params = useSearchParams();
  const [selected, select] = useState<string | null>(params.get("exam"));
  return (
    <div className="p-4 md:p-6">
      <div className="mb-5 grid sm:grid-cols-3 gap-2">
        {[
          [
            "Next exam",
            next ? shortDay(next) : "None scheduled",
            "/exams?tab=timetable",
          ],
          [
            "Hall ticket",
            ticket?.released === "allowed" ? "Available" : "Not released",
            "/exams?tab=timetable&eligibility=1",
          ],
          [
            "Results",
            result.released === "allowed" ? "Published" : "Not released",
            "/exams/results",
          ],
        ].map(([title, value, url]) => (
          <Link
            key={title}
            href={url}
            className="flex items-center justify-between border rounded-lg p-3 hover:bg-sys-hover"
          >
            <span>
              <span className="block text-xs text-sys-secondary">{title}</span>
              <strong>{value}</strong>
            </span>
            <ChevronRight size={15} />
          </Link>
        ))}
      </div>
      <div className="rounded-xl border divide-y overflow-hidden">
        {courses.map((course, index) => {
          const batch = course.subjectBatchId;
          const expanded = selected === batch;
          const id = "subject-marks-" + index;
          return (
            <section key={batch}>
              <h2>
                <button
                  className="w-full min-h-14 px-4 sm:px-5 py-3 text-left text-sm font-medium gap-3 sm:gap-5 whitespace-normal hover:bg-sys-hover aria-expanded:bg-sys-accent-tint aria-expanded:text-sys-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sys-accent"
                  aria-expanded={expanded}
                  aria-controls={id}
                  onClick={() => select(expanded ? null : batch)}
                >
                  <span className="font-mono text-xs text-sys-secondary w-14 shrink-0">
                    {course.subjectCode}
                  </span>
                  <span className="flex-1 min-w-0 break-words">
                    {course.subjectName}
                  </span>
                  <ChevronRight
                    size={16}
                    className={expanded ? "rotate-90" : "text-sys-secondary"}
                    aria-hidden
                  />
                </button>
              </h2>
              <div id={id} hidden={!expanded}>
                {expanded && <SubjectMarks index={index} />}
              </div>
            </section>
          );
        })}
      </div>
      {!courses.length && (
        <p className="text-sys-secondary">No subjects enrolled this term.</p>
      )}
    </div>
  );
}
