import Link from "next/link";
import type { CSSProperties } from "react";
import {
  ChevronRight,
  CircleCheck,
  ClipboardCheck,
  LockKeyhole,
  Info,
  MapPin,
  TriangleAlert,
} from "lucide-react";
import { StatePill } from "@/components/core/StatePill";
import type { TeachingCourse } from "./Faculty";
import s from "./TeachingTables.module.css";

export function courseColor(batch: string) {
  const colors = ["#43877e", "#5079b5", "#9a72b3", "#ae723d", "#65874c"];
  const hash = Array.from(batch).reduce((h, c) => h * 31 + c.charCodeAt(0), 0);
  return { "--course-color": colors[hash % colors.length] } as CSSProperties;
}
export function Meter({
  value,
  below = false,
}: {
  value: string;
  below?: boolean;
}) {
  const n = parseFloat(value);
  if (!Number.isFinite(n))
    return <span className="text-xs text-sys-secondary">{value}</span>;
  return (
    <span className={s.meter}>
      <span className={s.track} aria-hidden>
        <span
          style={{
            width: Math.max(0, Math.min(n, 100)) + "%",
            background: below ? "var(--issue-orange)" : undefined,
          }}
        />
      </span>
      <strong>{value}</strong>
    </span>
  );
}
export function AttendanceState({ status }: { status: string }) {
  const Icon =
    status === "Recorded"
      ? CircleCheck
      : status === "Register locked"
        ? LockKeyhole
        : status === "Mark attendance"
          ? ClipboardCheck
          : Info;
  return (
    <span
      title={status}
      aria-label={status}
      className={
        s.status + " " + (status === "Mark attendance" ? s.action : "")
      }
    >
      <Icon size={15} aria-hidden />
      <span>{status === "Register locked" ? "Locked" : status}</span>
    </span>
  );
}
type Slot = {
  batch: string;
  name: string;
  time: string;
  room: string;
  date: string;
};
export function DayTable<T extends Slot>({
  classes,
  select,
  status,
}: {
  classes: T[];
  select?: (slot: T) => void;
  status?: (slot: T) => string;
}) {
  return (
    <div className={s.wrap}>
      <table className={s.table} aria-label="Class timetable">
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Class</th>
            <th scope="col">Room</th>
            {status && <th scope="col">Status</th>}
            <th aria-label="Open class" className={s.end} />
          </tr>
        </thead>
        <tbody>
          {classes.map((e) => {
            const [start, end] = e.time.split(" – ");
            const subject = (
              <span
                className={"block " + s.course}
                style={courseColor(e.batch)}
              >
                {e.name}
                <span className={s.sub}>{e.batch}</span>
              </span>
            );
            const label = [e.name, e.batch, e.time, e.room, status?.(e)]
              .filter(Boolean)
              .join(", ");
            return (
              <tr key={e.batch + e.time}>
                <td className={s.compact}>
                  {start}
                  <span className={s.sub}>{end}</span>
                </td>
                <th scope="row">
                  {select ? (
                    <button
                      className={s.target}
                      aria-label={label}
                      onClick={() => select(e)}
                    >
                      {subject}
                    </button>
                  ) : (
                    <Link
                      className={s.target}
                      aria-label={label}
                      href={
                        "/operations/attendance?" +
                        new URLSearchParams({
                          date: e.date,
                          course: e.batch,
                          time: e.time,
                        })
                      }
                    >
                      {subject}
                    </Link>
                  )}
                </th>
                <td className={s.compact}>
                  <span className="flex items-center gap-1">
                    <MapPin
                      size={13}
                      className={"text-sys-muted shrink-0 " + s.optional}
                    />
                    {e.room}
                  </span>
                </td>
                {status && (
                  <td>
                    <AttendanceState status={status(e)} />
                  </td>
                )}
                <td className={s.end}>
                  <ChevronRight size={14} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export function CourseTable({
  courses,
  href,
  details = false,
}: {
  courses: TeachingCourse[];
  href: (batch: string) => string;
  details?: boolean;
}) {
  const coverage = courses.some((c) => c.progress);
  return (
    <div className={s.wrap}>
      <table className={s.table} aria-label="My courses">
        <thead>
          <tr>
            <th scope="col">Course</th>
            <th scope="col" className={s.optional}>
              Enrolled
            </th>
            <th scope="col">Attendance</th>
            {coverage && (
              <th className={s.optional} scope="col">
                Syllabus
              </th>
            )}
            <th scope="col">To grade</th>
            <th className={s.end} aria-label="Open course" />
          </tr>
        </thead>
        <tbody>
          {courses.map((c) => (
            <tr key={c.batch}>
              <th scope="row">
                <Link href={href(c.batch)} className={s.target}>
                  <span
                    className={"block " + s.course}
                    style={courseColor(c.batch)}
                  >
                    {c.name}
                    <span className={s.sub}>
                      {c.batch}
                      {details && (
                        <span className={s.optional}> · {c.detail}</span>
                      )}
                    </span>
                    <span className={s.mobile + " " + s.sub}>
                      {c.roster.length} enrolled
                      {c.progress?.coverage &&
                        " · " + c.progress.coverage + "% syllabus"}
                    </span>
                  </span>
                </Link>
              </th>
              <td className={s.optional}>{c.roster.length}</td>
              <td>
                <Meter value={c.attendance} />
                {!!c.missing && <span className={s.sub}>{c.missing} unentered</span>}
              </td>
              {coverage && (
                <td className={s.optional}>
                  {c.progress?.coverage ? (
                    <Meter value={c.progress.coverage + "%"} />
                  ) : (
                    <span
                      className="block truncate max-w-40"
                      title={c.progress?.value}
                    >
                      {c.progress?.value ?? "—"}
                    </span>
                  )}
                </td>
              )}
              <td>{c.evaluations}</td>
              <td className={s.end}>
                <ChevronRight size={14} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function CourseRecords({
  course,
  tab,
}: {
  course: TeachingCourse;
  tab: string;
}) {
  const marks = tab === "Marks";
  const assignments = course.roster.flatMap((r) =>
    r.assignments.map((a) => ({ id: r.id, assignment: a })),
  );
  if (tab === "Assignments")
    return assignments.length ? (
      <div className={s.wrap}>
        <table className={s.table} aria-label="Assignments">
          <thead>
            <tr>
              <th>Assignment</th>
              <th className={s.optional}>Student</th>
              <th>Due</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {assignments.map(({ id, assignment: a }, i) => (
              <tr key={i}>
                <th scope="row">
                  {a.label}
                  <span className={s.mobile + " " + s.sub}>{id}</span>
                </th>
                <td className={s.optional}>{id}</td>
                <td>{a.fields![1]}</td>
                <td>
                  <StatePill label={a.fields![2]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <p className="text-sys-secondary">No assignments yet.</p>
    );
  return (
    <div className={s.wrap}>
      <table
        className={s.table}
        aria-label={tab === "Students" ? "Student records" : tab + " records"}
      >
        <thead>
          <tr>
            <th>Student</th>
            {marks ? (
              <>
                <th>Stage</th>
                <th>Mark</th>
              </>
            ) : (
              <>
                <th>Attendance</th>
                <th className={s.optional}>Attended</th>
                <th>Register</th>
                <th className={s.optional}>Missing</th>
              </>
            )}
            <th className={s.end} aria-label="Open student" />
          </tr>
        </thead>
        <tbody>
          {course.roster.map((r) => (
            <tr key={r.id}>
              <th scope="row">
                <Link
                  className={s.target}
                  href={
                    "/students?" +
                    new URLSearchParams({
                      id: r.id,
                      batch: course.batch,
                      section: marks ? "Progress" : "Attendance",
                    })
                  }
                >
                  {r.name}
                  <span className={s.sub}>{r.id}</span>
                </Link>
              </th>
              {marks ? (
                <>
                  <td>
                    <StatePill label={r.marks[0]} />
                  </td>
                  <td>{r.marks[1]}</td>
                </>
              ) : (
                <>
                  <td>
                    <Meter value={r.percent} below={r.below} />
                    {r.below && (
                      <span className="flex items-center gap-1 text-xs">
                        <TriangleAlert size={12} />
                        Below reference
                      </span>
                    )}
                    <span className={s.mobile + " " + s.sub}>{r.count}</span>
                  </td>
                  <td className={s.optional}>{r.count}</td>
                  <td>
                    <StatePill label={r.status} />
                    <span className={s.mobile + " " + s.sub}>
                      {r.missing} missing
                    </span>
                  </td>
                  <td className={s.optional}>{r.missing}</td>
                </>
              )}
              <td className={s.end}>
                <ChevronRight size={14} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
