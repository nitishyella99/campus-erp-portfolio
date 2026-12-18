import { workspace } from "@/services/work";
import { campusData } from "@/services/campus";
import { readRegister } from "@/services/register";
import type { AcademicEvent } from "@/student/calendar";
import { FacultyAttendance } from "@/components/shell/Faculty";
import { routeContext } from "@/services/session.service";
import { AcademicCalendar, CalendarView } from "@/student/AcademicCalendar";
import { overview } from "@/services/overview";
import { departmentSchedule, examSittings } from "@/student/calendar";
import { dayKey, snapshot } from "@/student/data";
import { Suspense } from "react";
import { PageLoading } from "@/components/core/PageLoading";

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <CalendarPage />
    </Suspense>
  );
}

async function CalendarPage() {
  const { session } = await routeContext("/calendar");
  if (session.role === "student")
    return <AcademicCalendar key={session.userId + session.activeTerm.id} />;
  if (session.role === "faculty")
    return <FacultyAttendance session={session} calendar />;
  if (session.role === "office") {
    const data = campusData(session, readRegister(session.activeTerm.id));
    const events: AcademicEvent[] = [];
    for (const r of workspace(session, "/inbox").rows) {
      if (r.due && r.status === "Pending" && r.action)
        events.push({
          kind: "Deadlines",
          date: dayKey(r.due),
          title: r.title + " · " + r.label,
          href: "/inbox?id=" + r.id,
        });
    }
    for (const r of data.records) {
      if (["Rejected", "Withdrawn"].includes(r.stage)) continue;
      for (const [field, name, type] of r.columns) {
        const date = r.values[field];
        if (
          type !== "date" ||
          !date ||
          (r.stage === "Pending" && field === "deadline")
        )
          continue;
        events.push({
          kind: field === "deadline" ? "Deadlines" : "Notice",
          date: dayKey(date),
          title: r.title + " · " + name + " · " + r.label,
          href:
            "/campus?area=" + encodeURIComponent(r.area) + "&record=" + r.id,
        });
      }
    }
    return (
      <CalendarView
        source={events}
        todayDate={dayKey(data.today)}
        term={0}
        scope={session.department}
        initialFilter="All"
      />
    );
  }
  const source = overview(session).agenda;
  const exams = session.role === "exam_controller";
  const term = session.activeTerm.id === "term-spring" ? 1 : 0;
  const schedule = exams
    ? [...examSittings(source).values()].sort((a, b) => a.date - b.date)
    : session.role === "hod"
      ? departmentSchedule(source)
      : source;
  const today = dayKey(snapshot(term));
  return (
    <CalendarView
      source={schedule}
      todayDate={today}
      term={term}
      scope={session.department}
      initialFilter={exams ? "Exams" : "All"}
      initialDate={
        exams
          ? (schedule.find((e) => e.date >= today) ?? schedule.at(-1))?.date
          : undefined
      }
    />
  );
}
