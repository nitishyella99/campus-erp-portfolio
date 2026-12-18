"use client";
import { AcademicCalendar } from "./AcademicCalendar";
import { calendarUrl } from "./calendar";
import { Coursework } from "./Coursework";
import { AssignmentDetail, assignmentUrl } from "./AssignmentDetail";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import { useState } from "react";

import { courseUrl, tabs, withTerm, dayKey } from "./data";
import { useRecords, Panel, Grid, Heading, Pill } from "./ui";
import { Results } from "./Results";
export default function Academics() {
  const q = useSearchParams(),
    t = useRecords().term;
  const i = usePathname().endsWith("attendance")
    ? 2
    : q.get("tab") === "coursework"
      ? -1
      : Math.max(
          0,
          tabs.academics.findIndex(([, url]) =>
            url.endsWith("=" + q.get("tab")),
          ),
        );
  return (
    <Panel domain="academics" index={i} term={t}>
      {i === -1 ? (
        <Coursework />
      ) : (
        <Content key={q.toString() + i} t={t} i={i} batch={q.get("course")} />
      )}
    </Panel>
  );
}
function Content({
  t,
  i,
  batch,
}: {
  t: number;
  i: number;
  batch: string | null;
}) {
  const {
      courses: list,
      courseMaterials,
      tasks,
      closedAssignments,
      offers,
      credits,
      limit,
      hold,
      teachingEnd,
      observedOn,
      attendance,
      precision,
      rolls,
      minimum,
      reference,
    } = useRecords(),
    selected = list.find((c) => c.subjectBatchId === batch);
  const [history, showHistory] = useState<typeof selected>();
  const [lowOnly, setLowOnly] = useState(false);
  const below = (c: (typeof list)[number], threshold = reference) =>
    c.attendedLecture * 100 < threshold * (c.attendedLecture + c.absentLecture);
  const displayed = (n: number) => (precision === 2 ? n.toFixed(2) : String(n));
  const params = useSearchParams();
  const requested = params.get("assignment");
  const [dueOnly, setDueOnly] = useState(params.get("status") === "due");
  const router = useRouter();
  const [search, set] = useState(""),
    [filter, choose] = useState(selected?.subjectBatchId ?? "");
  const matches = (s: string) =>
    s.toLowerCase().includes(search.trim().toLowerCase());
  const input = (
    <input
      type="search"
      aria-label={i === 4 ? "Search assignments" : "Search subjects"}
      placeholder={i === 4 ? "Search assignments…" : "Search subjects…"}
      className="field max-w-56"
      value={search}
      onChange={(e) => set(e.target.value)}
    />
  );
  const selector = (
    <select
      className="btn border max-w-full"
      aria-label="Course"
      value={filter}
      onChange={(e) => choose(e.target.value)}
    >
      <option value="">All courses</option>
      {list.map((c) => (
        <option key={c.subjectBatchId} value={c.subjectBatchId}>
          {c.subjectName} · {c.subjectBatchId}
        </option>
      ))}
    </select>
  );
  if (i === 1)
    return (
      <AcademicCalendar
        initialDate={Math.min(dayKey(observedOn), dayKey(teachingEnd))}
      />
    );
  if (i === 2)
    return (
      <>
        <Heading title="Subject attendance">
          {list.some((c) => c.absentLecture > 0) && (
            <Link
              className="btn primary"
              href="/academics?tab=work&action=correction"
            >
              Request attendance correction
            </Link>
          )}
        </Heading>
        <div className="flex flex-wrap items-center gap-3">
          <p className="mr-auto">
            <strong className="text-lg">{attendance}</strong> overall attendance
          </p>
          {reference > 0 && (
            <button
              className="btn border aria-pressed:bg-sys-accent-tint aria-pressed:text-sys-accent"
              aria-pressed={lowOnly}
              onClick={() => setLowOnly(!lowOnly)}
            >
              Below {reference}% ({list.filter((c) => below(c)).length})
            </button>
          )}
          {input}
        </div>
        <Grid
          empty="No subjects match these filters."
          numeric
          heads={[
            "Subject · Batch",
            "Attendance",
            "Attended / recorded",
            "Unentered",
            "Register",
            "Class history",
          ]}
          rows={list
            .filter(
              (c) =>
                (!lowOnly || below(c)) &&
                matches(
                  [c.subjectName, c.subjectCode, c.subjectBatchId].join(" "),
                ),
            )
            .map((c) => [
              <Link
                key={c.subjectBatchId}
                title={c.subjectName}
                href={courseUrl(c.subjectBatchId, t)}
              >
                <span className="block font-medium text-sys-accent">
                  {c.subjectName}
                </span>
                <span className="text-xs text-sys-secondary">
                  {c.subjectCode} · {c.subjectBatchId}
                </span>
              </Link>,
              c.attendedLecture + c.absentLecture ? (
                <span key="attendance" className="inline-grid gap-1 text-right">
                  <strong>{displayed(c.percentageOfLec)}%</strong>
                  <span
                    aria-hidden
                    className="bg-sys-active h-1.5 w-20 overflow-hidden rounded-full"
                  >
                    <span
                      className={
                        "block h-full " +
                        (below(c) ? "bg-amber-600" : "bg-sys-accent")
                      }
                      style={{ width: c.percentageOfLec + "%" }}
                    />
                  </span>
                  {minimum && below(c, Number(minimum)) ? (
                    <span className="text-xs text-tone-danger">
                      Below {minimum}% minimum
                    </span>
                  ) : (
                    below(c) && (
                      <span className="text-xs text-sys-secondary">
                        Below {reference}%
                      </span>
                    )
                  )}
                </span>
              ) : precision === 2 ? (
                "N/A"
              ) : (
                "No sessions"
              ),
              c.attendedLecture + " / " + (c.attendedLecture + c.absentLecture),
              c.notEntered,
              c.locked ? "Locked" : "Open",
              <button
                key="history"
                className="btn border text-sys-accent"
                aria-label={"Details for " + c.subjectName}
                onClick={() => showHistory(c)}
              >
                Details
              </button>,
            ])}
        />
        {history && (
          <InspectorDrawer
            title={history.subjectName}
            close={() => showHistory(undefined)}
          >
            <p className="text-sys-secondary">
              {history.subjectBatchId} · Present {history.attendedLecture} ·
              Absent {history.absentLecture}
            </p>
            <p className="text-xs">
              Medical {history.medicalLeave} · Special {history.specialLeave} ·
              Institute {history.instituteLevelLeave}
            </p>
            <h3 className="mt-6 mb-3">Class history</h3>
            {!rolls.some((r) => r.batch === history.subjectBatchId) && (
              <p>No individual sessions recorded.</p>
            )}
            {rolls
              .filter((r) => r.batch === history.subjectBatchId)
              .sort((a, b) => (b.date + b.slot).localeCompare(a.date + a.slot))
              .map((r, j) => (
                <div key={j} className="flex items-center gap-4 py-3 border-b">
                  <time className="tabular-nums text-xs text-sys-secondary">
                    {r.slot || "—"}
                  </time>
                  <span
                    className="timeline-dot"
                    data-tone={r.label === "Absent" ? "danger" : "done"}
                  />
                  <div className="flex-1">
                    <strong>{r.date.split("-").reverse().join("/")}</strong>
                    <p className="text-xs text-sys-muted">
                      {history.subjectCode}
                    </p>
                  </div>
                  <Pill
                    label={r.label}
                    tone={
                      r.label === "Absent"
                        ? "danger"
                        : r.label === "Present"
                          ? "positive"
                          : "neutral"
                    }
                  />
                </div>
              ))}
            {history.absentLecture > 0 && (
              <Link
                className="btn primary mt-4"
                href={
                  "/academics?tab=work&action=correction&target=" +
                  encodeURIComponent(history.subjectBatchId)
                }
              >
                Request correction
              </Link>
            )}
          </InspectorDrawer>
        )}
        {list.length > 0 && <AttendancePlanner />}
        <Link
          className="btn border"
          href="/engagement?tab=support&category=Attendance&source=Condonation"
        >
          Ask about condonation
        </Link>
      </>
    );
  if (i === 3)
    return (
      <>
        <Heading title="Component marks">{selector}</Heading>
        <Results batch={filter} />
      </>
    );
  if (i === 4) {
    if (requested)
      return (
        <AssignmentDetail
          target={requested}
          submitting={params.has("submit")}
        />
      );
    const targetFor = ([name, id, date, , , original = date]: string[]) =>
      [list[+id].subjectBatchId, name, original].join("/");
    const rows = tasks.filter(
      ([name, id, , status]) =>
        (!dueOnly || status === "Pending") &&
        matches(name) &&
        (!filter || filter === list[+id].subjectBatchId),
    );
    return (
      <>
        <Heading title={dueOnly ? "Due assignments" : "Assessment"}>
          {selector}
          {input}
        </Heading>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex p-1 border rounded-lg"
            role="group"
            aria-label="Assignment status"
          >
            {["All assignments", "Due"].map((label, index) => (
              <button
                key={label}
                className="btn aria-pressed:bg-sys-active aria-pressed:text-sys-accent"
                aria-pressed={dueOnly === !!index}
                onClick={() => setDueOnly(!!index)}
              >
                {label}
              </button>
            ))}
          </div>
          {!!tasks.length && (
            <label className="flex gap-2 items-center text-xs text-sys-secondary">
              <progress
                aria-label="Assignments submitted or graded"
                className="w-24 accent-sys-accent"
                max={tasks.length}
                value={tasks.filter((r) => r[3] !== "Pending").length}
              />
              {tasks.filter((r) => r[3] !== "Pending").length} / {tasks.length}{" "}
              submitted or graded
            </label>
          )}
          <Link
            className="btn border ml-auto text-sys-accent"
            href="/academics?tab=work"
          >
            Coursework and submissions
          </Link>
        </div>
        <Grid
          heads={["Assignment", "Course", "Due", "Status", "Action"]}
          onInspect={(index) =>
            router.push(assignmentUrl(targetFor(rows[index])))
          }
          rows={rows
            .sort(
              (a, b) =>
                dayKey(a[2]) - dayKey(b[2]) ||
                (a[4] || "").localeCompare(b[4] || ""),
            )
            .map((row) => {
              const [name, id, date, status, time] = row;
              const target = targetFor(row);
              const href = assignmentUrl(target);
              const closed =
                status === "Pending" && closedAssignments.includes(target);
              const submit = status === "Pending" && !closed;
              return [
                <button
                  className="text-sys-accent text-left whitespace-normal font-medium hover:underline"
                  key="assignment"
                  onClick={() => router.push(href)}
                >
                  {name}
                </button>,
                list[+id].subjectName,
                <Link
                  key="due"
                  className="text-sys-accent"
                  href={calendarUrl(dayKey(date), "Deadlines")}
                >
                  {[date, time].filter(Boolean).join(" · ")}
                </Link>,
                <Pill key="status" label={closed ? "Closed" : status} />,
                closed ? (
                  <button
                    key="action"
                    className="btn border min-h-9"
                    disabled
                    title="The deadline has passed. Contact your instructor for an extension."
                  >
                    Submit assignment
                  </button>
                ) : (
                  <Link
                    key="action"
                    className={
                      submit ? "btn primary min-h-9" : "btn border min-h-9"
                    }
                    href={submit ? href + "&submit=1" : href}
                  >
                    {submit
                      ? "Submit assignment"
                      : status === "Graded"
                        ? "View grade"
                        : "View submission"}
                  </Link>
                ),
              ];
            })}
          empty={
            dueOnly
              ? "No pending assignments for this selection"
              : "No assignments for this selection"
          }
        />
      </>
    );
  }
  return (
    <>
      <Heading title="Courses">{input}</Heading>
      <section className="space-y-2">
        <h3>
          Registration · {credits} credits enrolled
          {limit ? " / " + limit + " permitted" : ""}
        </h3>
        {hold && (
          <div className="border rounded-lg p-3">
            <p>Registration on hold · Accounts · last check not recorded</p>
            <Link className="btn text-sys-accent" href="/finance?tab=academic">
              Review balances
            </Link>
            <Link
              className="btn text-sys-accent"
              href="/engagement?tab=support&category=Finance&source=Registration%20hold"
            >
              Contact Accounts
            </Link>
          </div>
        )}
        {offers.map((o) => (
          <div key={o.id} className="py-2 border-b">
            <p>
              {o.code} · {o.name} · {o.credits} credits
            </p>
            <p>
              {o.date} · {o.slot}
              {o.seats && (
                <>
                  {" "}
                  · {o.remaining} of {o.seats} seats left · Register by{" "}
                  {o.registerBy}{" "}
                  {o.prerequisite && " · Requires " + o.prerequisite}
                </>
              )}
            </p>
            {o.reason ? (
              <p>{o.reason}</p>
            ) : (
              <Link
                className="btn text-sys-accent"
                href={"/academics?tab=work&action=enrol&target=" + o.id}
              >
                Register for elective
              </Link>
            )}
          </div>
        ))}
      </section>
      <Grid
        heads={[
          "Code",
          "Subject",
          "Faculty",
          "Credits",
          "Batch ID",
          "Attendance",
          "Assignments",
        ]}
        rows={list
          .filter((c) =>
            matches(
              [
                c.subjectCode,
                c.subjectName,
                c.facultyName,
                c.subjectBatchId,
              ].join(" "),
            ),
          )
          .map((c) => [
            c.subjectCode,
            <Link
              key={c.subjectBatchId}
              data-row={c.subjectBatchId}
              className="font-medium hover:underline"
              href={courseUrl(c.subjectBatchId, t)}
            >
              {c.subjectName}
            </Link>,
            c.facultyName,
            c.credits,
            c.subjectBatchId,
            <Link
              key="attendance"
              className="text-sys-accent"
              href="/academics/attendance"
            >
              {c.attendedLecture + c.absentLecture
                ? displayed(c.percentageOfLec) + "%"
                : "No sessions"}
            </Link>,
            <Link
              key="tasks"
              className="text-sys-accent"
              href={
                "/academics?tab=assessment&course=" +
                encodeURIComponent(c.subjectBatchId)
              }
            >
              {tasks.filter((task) => list[+task[1]] === c).length} assigned
            </Link>,
          ])}
      />
      {selected && (
        <section className="bg-sys-surface rounded-lg p-4">
          <h3>
            {selected.subjectName} · {selected.subjectBatchId}
          </h3>
          <p>
            {selected.facultyName} · {selected.credits} credits ·{" "}
            {selected.attendedLecture + selected.absentLecture
              ? displayed(selected.percentageOfLec) + "% attendance"
              : "No sessions recorded"}
          </p>
          {courseMaterials
            .filter((m) => m.batch === selected.subjectBatchId)
            .map((m) => (
              <article key={m.id} className="mt-3 border-t pt-3 break-words">
                <h4>
                  {m.title} {m.coverage && m.coverage + "%"}
                </h4>
                {m.lesson && <p>{m.lesson}</p>}
                {/^https?:\/\/\S+$/i.test(m.text) ? (
                  <a
                    className="text-sys-accent underline"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={m.text}
                  >
                    {m.text}
                  </a>
                ) : (
                  <p className="whitespace-pre-wrap">{m.text}</p>
                )}
              </article>
            ))}
          <div className="flex gap-3 mt-3">
            {[3, 4].map((j) => (
              <Link
                className="btn bg-sys-panel border"
                key={j}
                href={withTerm(tabs.academics[j][1], t) + "&course=" + batch}
              >
                {tabs.academics[j][0]}
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
function AttendancePlanner() {
  const { courses } = useRecords();
  const [future, attend] = useState("0"),
    [missed, miss] = useState("0");
  const [index, choose] = useState(0),
    [target, set] = useState("");
  const c = courses[index],
    attended = c.attendedLecture,
    total = attended + c.absentLecture;
  const p = Number(target),
    delta = 100 * attended - p * total;
  return (
    <details className="rounded-lg border p-3">
      <summary className="cursor-pointer font-medium text-sys-accent">
        Attendance planner
      </summary>
      <div className="mt-3 flex gap-4 items-end flex-wrap tabular-nums">
        <label>
          Course
          <select
            className="field"
            value={index}
            onChange={(e) => choose(+e.target.value)}
          >
            {courses.map((c, i) => (
              <option key={c.subjectBatchId} value={i}>
                {c.subjectName} · {c.subjectBatchId}
              </option>
            ))}
          </select>
        </label>
        <label>
          Personal target (%)
          <input
            className="field"
            type="number"
            min={1}
            max={100}
            value={target}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label>
          Future attended
          <input
            className="field"
            type="number"
            min="0"
            step="1"
            value={future}
            onChange={(e) => attend(e.target.value)}
          />
        </label>
        <label>
          Future missed
          <input
            className="field"
            type="number"
            min="0"
            step="1"
            value={missed}
            onChange={(e) => miss(e.target.value)}
          />
        </label>
        <p aria-live="polite">
          {total + Number(future) + Number(missed) === 0
            ? "No sessions to project"
            : [future, missed].every(
                  (x) => /^\d+$/.test(x) && Number.isSafeInteger(+x),
                )
              ? "Projected attendance · " +
                (
                  (100 * (attended + Number(future))) /
                  (total + Number(future) + Number(missed))
                ).toFixed(1) +
                "% (unofficial)"
              : "Enter non-negative whole numbers."}
        </p>
        <p aria-live="polite">
          {attended} of {total} attended
          {p > 0 &&
            p <= 100 &&
            " · " +
              (delta >= 0
                ? Math.floor(delta / p) + " classes can be missed"
                : p === 100
                  ? "Target cannot be reached with existing absences"
                  : Math.ceil(-delta / (100 - p)) +
                    " consecutive classes needed")}
        </p>
      </div>
      <p className="text-sys-muted mt-2">
        Estimate for equally weighted classes. Eligibility and condonation rules
        remain unconfirmed.
      </p>
    </details>
  );
}
