import type { StudentRecords } from "@/services/student-records";
import { dayKey, courseUrl } from "./data";

export const day = 86400000;
// Controller calendars receive a copy of a sitting for each enrolled student.
export function examSittings(events: AcademicEvent[]) {
  const unique = new Map<string, AcademicEvent>();
  for (const event of events) {
    if (event.kind !== "Exams" || !event.course) continue;
    const key = [event.course.subjectBatchId, event.date, event.time, event.room].join("/");
    const previous = unique.get(key);
    if (previous) {
      previous.scope = [previous.scope, event.scope].filter(Boolean).join("; ");
    } else {
      unique.set(key, { ...event, href: "/operations/planning?q=" + encodeURIComponent(event.course.subjectBatchId) });
    }
  }
  return unique;
}
// Keep per-student events for timetable conflict detection. Group only for display.
export function departmentSchedule(events: AcademicEvent[]) {
  const groups = new Map<string, { event: AcademicEvent; count: number }>();
  const result: AcademicEvent[] = [];
  for (const e of events) {
    if (!e.course || e.kind !== "Classes") {
      result.push(e);
      continue;
    }
    const { subjectBatchId, facultyName } = e.course;
    const key = JSON.stringify([subjectBatchId, e.date, e.time, e.room, facultyName, e.repeatsUntil, e.excludedDates]);
    let group = groups.get(key);
    if (!group) {
      const event = { ...e, href: "/operations/timetable?q=" + encodeURIComponent(subjectBatchId) };
      group = { event, count: 0 };
      groups.set(key, group);
      result.push(event);
    }
    group.count++;
    group.event.scope = [subjectBatchId, facultyName, group.count + " enrolled"].filter(Boolean).join(" · ");
  }
  return result;
}
export function calendarUrl(date: number, filter?: AcademicEvent["kind"]) {
  const iso = new Date(date).toISOString().slice(0, 10);
  return (
    "/calendar?date=" +
    iso +
    (filter && filter !== "Notice" ? "&filter=" + filter : "")
  );
}
export type AcademicEvent = {
  kind: "Classes" | "Exams" | "Deadlines" | "Notice";
  date: number;
  through?: number;
  title: string;
  time?: string;
  room?: string;
  course?: Pick<
    StudentRecords["courses"][number],
    "subjectCode" | "subjectName" | "subjectBatchId" | "facultyName"
  >;
  scope?: string;
  holiday?: boolean;
  repeatsUntil?: number;
  excludedDates?: number[];
  href?: string;
  assignmentTarget?: string;
  status?: string;
  note?: string;
  topic?: string;
};

export function minutes(value: string) {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

export function weekStart(date: number) {
  return date - ((new Date(date).getUTCDay() + 6) % 7) * day;
}

export function academicEvents(data: StudentRecords) {
  const events: AcademicEvent[] = [];
  const { academicHolidays: holidays, examWindow } = data;
  for (const [date, title] of holidays)
    events.push({
      kind: "Notice",
      holiday: true,
      title,
      date: dayKey(date),
      note: "Academic holiday. Regular classes are suspended.",
    });
  if (examWindow.length) events.push({
    kind: "Exams",
    title: "End-term examinations",
    date: dayKey(examWindow[0]),
    through: dayKey(examWindow[1]),
    note: "Check your individual exam sessions for reporting times and halls.",
  });
  for (const [title, office, date, note] of data.notices)
    if (office === "Academics" || office === "Examinations")
      events.push({
        kind: office === "Examinations" ? "Exams" : "Notice",
        title,
        date: dayKey(date),
        note,
      });

  data.week.forEach((slots, i) => {
    const first = dayKey(data.teachingStart);
    const date = weekStart(first) + i * day;
    for (const { course, time, room, topic } of slots)
      events.push({
        kind: "Classes",
        date: date < first ? date + 7 * day : date,
        repeatsUntil: dayKey(data.teachingEnd),
        excludedDates: data.exceptions
          .filter((x) => x.batch === course.subjectBatchId && x.time === time)
          .map((x) => dayKey(x.date)),
        title: course.subjectName,
        href: courseUrl(course.subjectBatchId, data.term),
        course,
        time,
        room,
        topic,
      });
  });
  for (const [date, batch, slot] of data.extraClasses) {
    const course = data.courses.find((c) => c.subjectBatchId === batch);
    const [time, ...room] = slot.split(" · ");
    if (course)
      events.push({
        kind: "Classes",
        date: dayKey(date),
        course,
        title: course.subjectName,
        href: courseUrl(course.subjectBatchId, data.term),
        time,
        room: room.join(" · "),
      });
  }
  for (const [title, index, date, status, time, original = date] of data.tasks)
    events.push({
      kind: "Deadlines",
      date: dayKey(date),
      title,
      course: data.courses[+index],
      href:
        "/academics?tab=assessment&assignment=" +
        encodeURIComponent(
          [data.courses[+index].subjectBatchId, title, original].join("/"),
        ),
      assignmentTarget: [data.courses[+index].subjectBatchId, title, original].join(
        "/",
      ),
      status,
      time,
      note: "Submit through Coursework and check the submission status after sending.",
    });
  data.examDates.forEach(([title, date, time, room], i) => {
    if (date)
      events.push({
        kind: "Exams",
        date: dayKey(date),
        title,
        course: data.courses[i],
        href:
          "/exams?exam=" + encodeURIComponent(data.courses[i].subjectBatchId),
        time,
        room,
        note: "Check your hall ticket and the latest examination notices before the session.",
      });
  });
  return events;
}

export function eventsBetween(
  events: AcademicEvent[],
  start: number,
  end: number,
) {
  const holidays = new Set(events.filter((e) => e.holiday).map((e) => e.date));
  const result: AcademicEvent[] = [];
  for (const e of events) {
    if (e.repeatsUntil) {
      const first =
        e.date + Math.max(0, Math.ceil((start - e.date) / (7 * day))) * 7 * day;
      for (
        let date = first;
        date < end && date <= e.repeatsUntil;
        date += 7 * day
      )
        if (!holidays.has(date) && !e.excludedDates?.includes(date))
          result.push({ ...e, date });
    } else if ((e.through ?? e.date) >= start && e.date < end) result.push(e);
  }
  return result.sort(
    (a, b) => a.date - b.date || (a.time ?? "").localeCompare(b.time ?? ""),
  );
}
