"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { useSession } from "@/context/SessionContext";
import { academicTerms } from "@/config/personas";
import { useRecords, Grid, Heading, Panel, Pill, Empty } from "./ui";
import { money, dayKey } from "./data";
import { AcademicCalendar } from "./AcademicCalendar";
import { tracks } from "./examData";
import { ExamOverview } from "./ExamOverview";
import { Results } from "./Results";
export default function Exams() {
  const params = useSearchParams();
  const tab = params.get("tab"),
    i = usePathname().endsWith("results")
      ? 2
      : tab === "timetable"
        ? 1
        : tab === "form"
          ? 0
          : tab === "marks"
            ? 3
            : -1;
  const { ticket, ticketId, examDates, examWindow, observedOn, ticketReasons } =
    useRecords();
  const nextExam = examDates
    .map(([, date]) => dayKey(date))
    .filter((date) => Number.isFinite(date) && date >= dayKey(observedOn))
    .sort((a, b) => a - b)[0];
  return (
    <Panel domain="exams" index={i}>
      {i === -1 ? (
        <ExamOverview />
      ) : i === 0 ? (
        <ExamForm />
      ) : i === 1 ? (
        <>
          <details open={params.has("eligibility")} className="border-b pb-3">
            <summary className="cursor-pointer font-medium">
              Hall ticket ·{" "}
              {ticket?.released === "allowed"
                ? "Available"
                : "Not yet released"}
            </summary>
            {ticket?.released === "allowed" ? (
              <Link href={"/print/hall-ticket/" + ticketId}>
                View hall ticket
              </Link>
            ) : (
              <div className="space-y-2 py-3">
                <p className="text-xs text-sys-secondary">
                  Registration, exam fee verification and attendance eligibility
                  are checked separately.
                </p>
                {ticketReasons.map((reason) => (
                  <p key={reason}>
                    {reason}{" "}
                    <Link
                      className="text-sys-accent"
                      href={
                        reason.startsWith("Exam fee")
                          ? "/engagement?tab=support&category=Finance&source=Exam%20clearance"
                          : reason.includes("attendance")
                            ? "/academics/attendance"
                            : "/exams?tab=form"
                      }
                    >
                      Review
                    </Link>
                  </p>
                ))}
                {!ticketReasons.length && (
                  <p>Checks passed. Awaiting release by Examinations.</p>
                )}
                <Link className="btn text-sys-accent" href="/exams?tab=form">
                  Review registration
                </Link>
              </div>
            )}
          </details>
          <details className="border-b pb-3">
            <summary className="cursor-pointer font-medium">
              Full exam timetable
            </summary>
            <Grid
              heads={["Subject", "Date", "Time", "Venue"]}
              rows={examDates}
            />
          </details>
          <div className="h-[max(520px,calc(100dvh-280px))]">
            <AcademicCalendar
              initialFilter="Exams"
              initialDate={
                nextExam ??
                (examWindow.length ? dayKey(examWindow[0]) : undefined)
              }
            />
          </div>
        </>
      ) : i === 3 ? (
        <>
          <Heading title="My marks" />
          <Results />
        </>
      ) : (
        <PublishedResults />
      )}
    </Panel>
  );
}
function PublishedResults() {
  const { result, marksComplete, termMarks } = useRecords(),
    { session, switchTerm } = useSession();
  const options = session?.terms ?? academicTerms;
  return (
    <>
      <Heading title="Autonomous results">
        <select
          className="btn border"
          aria-label="Result term"
          value={session?.activeTerm.id}
          onChange={(e) =>
            switchTerm(options.find((t) => t.id === e.target.value)!)
          }
        >
          {options.map((s) => (
            <option key={s.id} value={s.id}>
              End term · {s.name}
            </option>
          ))}
        </select>
      </Heading>
      <p>
        Release status ·{" "}
        {marksComplete || result.released === "allowed"
          ? "Published"
          : termMarks.some(m => m.internal != null || m.endTerm != null)
            ? "Partially published"
          : result.released === "unknown"
            ? "Unknown"
            : "Not published"}
      </p>
      {(marksComplete || result.released === "allowed") && (
        <Link className="btn text-sys-accent" href="/documents?type=grades">
          {marksComplete ? "Marks statements" : "Grade sheets"}
        </Link>
      )}
      <Results summary />
    </>
  );
}
function ExamForm() {
  const { schedules, termName, courses, clearance } = useRecords();
  const [schedule, set] = useState(schedules.length === 1 ? "0" : ""),
    current = schedules[+schedule];
  const record = schedule !== "" ? current?.record : undefined;
  return (
    <>
      <Heading title="Exam form" />
      <div className="flex flex-wrap gap-4">
        <label>
          Active schedule
          <select
            className="field"
            value={schedule}
            onChange={(e) => {
              set(e.target.value);
            }}
          >
            <option value="">Select a schedule</option>
            {schedules.map((s, i) => (
              <option key={i} value={i}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {record ? (
        <>
          <div className="flex flex-wrap gap-5">
            {[
              ["Declaration", record.declaration],
              ["Fee clearance", clearance],
              [
                "Approval",
                schedules[+schedule].registrations
                  .map((r) => r.join(" · "))
                  .join(", ") || record.approval,
              ],
            ].map(([k, v]) => (
              <span key={k}>
                {k} <Pill label={v} />
              </span>
            ))}
          </div>
          <div className="grid xl:grid-cols-[2fr_1fr] gap-6">
            <div className="min-w-0">
              <h3>Subject record</h3>
              {schedules[+schedule].registrations.map(([track, status], i) => (
                <p key={i}>
                  {track} registration · {status}
                </p>
              ))}
              <Link className="btn text-sys-accent" href="/exams?tab=work">
                Exam registration and requests
              </Link>
              <Grid
                heads={["Track", "Subject", "Batch", "Source term"]}
                rows={tracks.flatMap((track) =>
                  (record.subjects[track] ?? []).map((id) => {
                    const c = courses[id];
                    return [
                      <Pill key={track} label={track} tone="info" />,
                      c.subjectCode + " · " + c.subjectName,
                      c.subjectBatchId,
                      termName,
                    ];
                  }),
                )}
              />
              <p className="mt-3 text-xs text-sys-muted">
                Listing a subject does not confirm registration or eligibility.
              </p>
            </div>
            <div>
              <h3>Fee breakdown</h3>
              <Grid
                numeric
                heads={["Fee", "Amount"]}
                rows={Object.entries({
                  Regular: record.regularAmount,
                  Backlog: record.backlogAmount,
                  Makeup: record.makeupFees,
                  Photocopy: record.photocopyFee,
                  Revaluation: record.revaluationFee,
                  Practical: record.practicalFee,
                  Late: record.lateFee,
                }).map(([k, v]) => [k, money(v)])}
              />
            </div>
          </div>
        </>
      ) : (
        <Empty>
          {schedules.length
            ? "Select an active schedule to view subjects and fees."
            : "No examination subjects available for this term."}
        </Empty>
      )}
    </>
  );
}
