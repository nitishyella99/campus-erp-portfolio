"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronRight, ListFilter } from "lucide-react";
import {
  PriorityGlyph,
  StatusGlyph,
  type Status,
  type Priority,
} from "@/glyphs";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import { DetailLines, Empty, Pill, useRecords } from "./ui";
import { dayKey, shortDay } from "./data";
import { useRouter } from "next/navigation";
import { assignmentUrl } from "./AssignmentDetail";
const groups = ["Due This Week", "Upcoming", "Completed", "Backlog"] as const;
type Item = {
  title: string;
  course: number;
  date: string;
  group: (typeof groups)[number];
  priority: Priority;
  status: Status;
  task?: string;
  time?: string;
  target?: string;
};
export function Coursework() {
  const router = useRouter();
  const { courses, tasks, observedOn, reference } = useRecords();
  const [active, open] = useState<Item>(),
    [filter, set] = useState("All"),
    [collapsed, toggle] = useState<string[]>(["Backlog"]);
  const start = dayKey(observedOn),
    weekEnd = start + 7 * 86400000;
  const items: Item[] = tasks.map(
    ([title, i, date, task, time, original = date]) => {
      const due = dayKey(date);
      return {
        title,
        course: +i,
        date,
        task,
        time,
        target: [courses[+i].subjectBatchId, title, original].join("/"),
        priority:
          task !== "Pending"
            ? "Low"
            : due < start
              ? "Urgent"
              : due <= start + 86400000
                ? "High"
                : due < weekEnd
                  ? "Medium"
                  : "Low",
        status:
          task === "Graded"
            ? "Done"
            : task === "Submitted"
              ? "In Progress"
              : due < start
                ? "Backlog"
                : "Todo",
        group:
          task !== "Pending"
            ? "Completed"
            : due < start
              ? "Backlog"
              : due < weekEnd
                ? "Due This Week"
                : "Upcoming",
      };
    },
  );
  courses.forEach((c, course) =>
    items.push({
      title: c.subjectName,
      course,
      date: "",
      priority:
        c.attendedLecture + c.absentLecture > 0 && c.percentageOfLec < reference
          ? "High"
          : "Low",
      status: c.notEntered ? "In Progress" : c.locked ? "Done" : "Todo",
      group: c.notEntered || !c.locked ? "Upcoming" : "Completed",
    }),
  );
  const visible = items
    .filter(
      (i) =>
        filter === "All" || (filter === "Assignments" ? !!i.task : !i.task),
    )
    .sort((a, b) => dayKey(a.date) - dayKey(b.date));
  const c = active && courses[active.course];
  return (
    <>
      <div className="flex flex-wrap min-h-11 items-center px-3 py-1 gap-1 border-b text-xs text-sys-secondary">
        <ListFilter size={14} />
        <span className="hidden sm:inline">Filter</span>
        {["All", "Assignments", "Attendance"].map((name) => (
          <button
            key={name}
            aria-pressed={filter === name}
            className={
              "btn text-xs " +
              (name === filter ? "bg-sys-surface text-sys-primary" : "")
            }
            onClick={() => set(name)}
          >
            {name}
          </button>
        ))}
        <span className="ml-auto text-sys-muted">{visible.length}</span>
      </div>
      {groups.map((group) => {
        const rows = visible.filter((r) => r.group === group),
          hide = collapsed.includes(group);
        return (
          <section key={group} className="mt-2 first:mt-0">
            <button
              className="flex min-h-10 gap-2 items-center px-4 w-full justify-start bg-sys-surface font-medium"
              aria-expanded={!hide}
              onClick={() =>
                toggle(
                  hide
                    ? collapsed.filter((g) => g !== group)
                    : [...collapsed, group],
                )
              }
            >
              <ChevronRight
                size={14}
                className={hide ? "text-sys-muted" : "rotate-90 text-sys-muted"}
              />
              {group}
              <span className="text-sys-muted font-normal">{rows.length}</span>
            </button>
            {!hide &&
              (!rows.length ? (
                <Empty>No items</Empty>
              ) : (
                rows.map((r, i) => {
                  const course = courses[r.course];
                  return (
                    <button
                      className="dashboard-row coursework-row"
                      key={i}
                      onClick={() =>
                        r.target
                          ? router.push(assignmentUrl(r.target))
                          : open(r)
                      }
                      data-row={group + i}
                    >
                      <span
                        className="w-4 shrink-0"
                        title={r.priority + " priority"}
                      >
                        <PriorityGlyph value={r.priority} />
                      </span>
                      <span className="w-16 shrink-0 font-mono text-xs">
                        {course.subjectCode}
                      </span>
                      <span className="w-4 shrink-0" title={r.status}>
                        <StatusGlyph value={r.status} />
                      </span>
                      <span className="dashboard-title">
                        {r.title}
                        <span className="block md:hidden font-normal text-xs text-sys-secondary">
                          {r.task ??
                            (course.attendedLecture + course.absentLecture
                              ? course.percentageOfLec + "% attendance"
                              : "No sessions")}
                        </span>
                      </span>
                      <span className="max-md:hidden flex items-center gap-1.5">
                        <Pill
                          label={r.task ? "Assignment" : course.subjectBatchId}
                        />
                        <Pill
                          label={
                            r.task ??
                            (course.attendedLecture + course.absentLecture
                              ? course.percentageOfLec + "%"
                              : "No sessions")
                          }
                          tone={
                            !r.task &&
                            course.attendedLecture + course.absentLecture > 0 &&
                            course.percentageOfLec < reference
                              ? "danger"
                              : undefined
                          }
                        />
                      </span>
                      <span className="text-right text-xs shrink-0 max-md:max-w-16">
                        {r.date
                          ? [shortDay(r.date), r.time]
                              .filter(Boolean)
                              .join(" · ")
                          : "—"}
                      </span>
                    </button>
                  );
                })
              ))}
          </section>
        );
      })}
      {active && !active.task && c && (
        <InspectorDrawer title={active.title} close={() => open(undefined)}>
          <DetailLines
            items={[
              ["Course", c.subjectName],
              ["Batch", c.subjectCode + " · " + c.subjectBatchId],
              ["Instructor", c.facultyName],
              [
                "Attendance",
                c.attendedLecture + c.absentLecture
                  ? c.percentageOfLec + "%"
                  : "No sessions",
              ],
              ["Attended", c.attendedLecture],
              ["Absent", c.absentLecture],
              ["Not entered", c.notEntered],
              ["Register", c.locked ? "Locked" : "Open"],
            ]}
          />
          <Link className="btn primary" href="/academics/attendance">
            View attendance
          </Link>
        </InspectorDrawer>
      )}
    </>
  );
}
