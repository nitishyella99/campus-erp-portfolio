"use client";
import { CourseRecords, CourseTable } from "./TeachingTables";
import { StatePill } from "@/components/core/StatePill";
import { useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/context/SessionContext";
import type { TeachingCourse } from "@/components/shell/Faculty";
import type { Workspace } from "@/services/work";
import { Create, Review, EntryGrid } from "./Operations";
import { SummaryStrip } from "./SummaryStrip";

const tabs = [
  "Overview",
  "Students",
  "Attendance",
  "Assignments",
  "Marks",
  "Materials",
  "Syllabus",
  "Notices",
];
const kinds: Record<string, string[]> = {
  Students: ["mentoring"],
  Attendance: ["attendance", "correction"],
  Assignments: ["assignment", "submission"],
  Marks: ["marks"],
  Materials: ["resource"],
  Syllabus: ["progress"],
  Notices: ["notice"],
};
const path = "/operations/courses";
export function CourseDesk({
  courses,
  forms,
  reference,
  scope,
}: {
  courses: TeachingCourse[];
  forms: Workspace["forms"];
  reference: number;
  scope: string;
}) {
  const q = useSearchParams(),
    router = useRouter(),
    { session } = useSession();
  const key =
    "faculty-course/" + session?.userId + "/" + session?.activeTerm.id;
  const batch = q.get("batch"),
    tab = tabs.find((t) => t === q.get("tab")) ?? tabs[0];
  const c = courses.find((c) => c.batch === batch);
  useEffect(() => {
    if (!session) return;
    try {
      if (c) localStorage.setItem(key, c.batch);
      else if (!batch && q.has("tab")) {
        const last = localStorage.getItem(key);
        const selected =
          courses.find((x) => x.batch === last) ??
          (courses.length === 1 ? courses[0] : undefined);
        if (selected) {
          const next = new URLSearchParams(q);
          next.set("batch", selected.batch);
          router.replace(path + "?" + next);
        }
      }
    } catch {}
  }, [key, c, courses, batch, q, router, session]);
  function url(batch: string, tab: string, action?: string | null) {
    const p = new URLSearchParams({ batch, tab });
    if (action) p.set("action", action);
    return path + "?" + p;
  }
  const below = tab === "Students" && q.get("filter") === "below";
  const action = q.get("action");
  if (!c)
    return (
      <section className="p-5 space-y-4 faculty">
        <header className="flex justify-between flex-wrap items-center">
          <h2>{q.has("tab") ? "Choose a course · " + tab : "My courses"}</h2>
          <Link className="btn" href={path + "?register=1"}>
            Course register & export
          </Link>
        </header>
        <p>{scope}</p>
        {courses.length > 0 && (
          <CourseTable
            courses={courses}
            details
            href={(b) => url(b, tab, action)}
          />
        )}
        {!courses.length && <p>No assigned courses for this term.</p>}
      </section>
    );
  const link = (t: string, a?: string) => url(c.batch, t, a);
  const list = forms
    .map((f) => ({ ...f, list: f.list.filter((t) => t.batch === c.batch) }))
    .filter((f) => f.list.length);
  const form = list.find(
    (f) =>
      f.kind === action &&
      kinds[tab]?.includes(f.kind) &&
      !["attendance", "marks"].includes(f.kind),
  );
  const grid = list.find(
    (f) =>
      f.kind ===
      (tab === "Attendance" ? "attendance" : tab === "Marks" ? "marks" : ""),
  );
  const row = c.records.find((r) => r.id === q.get("review"));
  const records = c.records.filter((r) => kinds[tab]?.includes(r.kind));
  const pending = records.filter(
    (r) => r.action === "Grade submission" && r !== row,
  );
  const close = () => router.replace(link(tab), { scroll: false });
  return (
    <section className="p-4 sm:p-5 space-y-4 faculty">
      <div className="flex gap-2 flex-wrap items-center">
        <Link className="text-sys-accent" href={path}>
          My courses
        </Link>{" "}
        /{" "}
        <select
          aria-label="Current course"
          className="field max-w-xs"
          value={c.batch}
          onChange={(e) => router.push(url(e.target.value, tab))}
        >
          {courses.map((x) => (
            <option key={x.batch} value={x.batch}>
              {x.name} · {x.batch}
            </option>
          ))}
        </select>
      </div>
      <header>
        <h2 className="text-lg">{c.name}</h2>
        <p className="text-sys-secondary">
          {scope} · {c.batch} · Semester{" "}
          {Array.from(new Set(c.roster.map((r) => r.semester))).join(", ")}
        </p>
      </header>
      <nav
        aria-label="Course sections"
        className="flex flex-wrap gap-1 border-b pb-2"
      >
        {tabs.map((t) => (
          <Link
            className={
              "btn " + (tab === t ? "bg-sys-active text-sys-accent" : "")
            }
            href={link(t)}
            aria-current={tab === t ? "page" : undefined}
            key={t}
          >
            {t}
          </Link>
        ))}
      </nav>
      {tab === "Overview" ? (
        <>
          <SummaryStrip
            metrics={[
              {
                label: "Enrolled students",
                detail: String(c.roster.length),
                href: link("Students"),
              },
              {
                label: "Student attendance",
                detail: c.attendance,
                href: link("Attendance"),
              },
              {
                label: "Pending evaluations",
                detail: String(c.evaluations),
                href: link("Assignments"),
              },
              {
                label: "Marks to enter",
                detail: String(c.marks),
                href: link("Marks"),
              },
            ]}
          />
          <h2>Course actions</h2>
          <div className="flex gap-2 flex-wrap">
            {[
              ["Mark attendance", "Attendance"],
              ["Create assignment", "Assignments", "assignment"],
              ["Enter marks", "Marks"],
              ["Share material", "Materials", "resource"],
              ["Post announcement", "Notices", "notice"],
            ].map(([label, t, a]) => (
              <Link className="btn border" key={label} href={link(t, a)}>
                {label}
              </Link>
            ))}
          </div>
          <h2>Latest syllabus update</h2>
          <Link
            className="block break-words text-sys-accent"
            href={link("Syllabus")}
          >
            {c.progress?.coverage && (
              <span className="flex items-center gap-2">
                <progress max="100" value={Number(c.progress.coverage)} />
                {c.progress.coverage}% completed
              </span>
            )}
            {c.progress?.value || "Record completed topics"}
            {c.progress?.lesson && (
              <span className="block text-sys-secondary">
                Next lesson · {c.progress.lesson}
              </span>
            )}
          </Link>
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 items-center">
            <h2 className="mr-auto">{tab}</h2>
            {list
              .filter((f) => kinds[tab]?.includes(f.kind) && f !== grid)
              .map((f) => (
                <Link
                  key={f.kind}
                  className="btn primary"
                  href={link(tab, f.kind)}
                >
                  {f.title}
                </Link>
              ))}
          </div>
          {tab === "Students" && (
            <p>
              {c.low} below the {reference}% attendance reference{" "}
              <Link className="text-sys-accent underline" href={link(tab) + (below ? "" : "&filter=below")}>
                {below ? "Show all students" : "Show only flagged students"}
              </Link>
            </p>
          )}
          {grid && (
            <EntryGrid
              key={c.batch + tab + q.get("date")}
              form={grid}
              expanded
              date={q.get("date") ?? ""}
              records={records}
            />
          )}
          {!grid && ["Attendance", "Marks"].includes(tab) && (
            <p>No open entries for this course.</p>
          )}
          {["Students", "Attendance", "Marks", "Assignments"].includes(tab) && (
            <CourseRecords course={below ? { ...c, roster: c.roster.filter(r => r.below) } : c} tab={tab} />
          )}
          <h3>Activity · {records.length}</h3>
          {records.map((r) => (
            <Link
              key={r.id}
              href={link(tab) + "&review=" + r.id}
              className="block break-words py-3 border-t hover:bg-sys-hover"
            >
              <span className="flex flex-wrap gap-2 items-center mb-1">
                <span className="font-medium">{r.title}</span>
                <span className="text-xs text-sys-secondary mr-auto">
                  {r.studentId}
                </span>
                <time className="text-xs text-sys-secondary">
                  {r.date || r.updated.slice(0, 10)}
                </time>
                <StatePill label={r.status} />
              </span>
              <p>{r.value}</p>
              {r.coverage && <p>{r.coverage}% completed</p>}
              {r.lesson && <p>Next lesson · {r.lesson}</p>}
              {r.action && (
                <span className="text-sys-accent">{r.action} →</span>
              )}
            </Link>
          ))}
          {form && (
            <Create
              key={form.kind + c.batch}
              form={form}
              initialTarget={form.list[0].id}
              close={close}
              returnTo={link(tab)}
            />
          )}
          {row && (
            <Review
              key={row.id}
              row={row}
              close={close}
              afterGrade={
                link(tab) + (pending.length ? "&review=" + pending[0].id : "")
              }
            />
          )}
        </>
      )}
    </section>
  );
}
