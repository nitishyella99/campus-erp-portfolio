import { academicEvents, eventsBetween, day } from "@/student/calendar";
import "server-only";
import { directory } from "./accounts";
import { assigned } from "./duties";
import { teachingSession, persona, type Session } from "./session.service";
import { studentRecords } from "./student-records";
import { dayKey } from "@/student/data";
import type { Entry } from "./register";
export class ScheduleError extends Error {}
const clock = "(?:[01]\\d|2[0-3]):[0-5]\\d";
const slot = new RegExp("^(" + clock + ") – (" + clock + ") · (.{1,100})$");
const normalize = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();
export function checkSlot(
  s: Session,
  log: Entry[],
  target: { owner: string; batch: string; branch: string },
  kind: string,
  date: string,
  value: string,
  instructor?: string,
  moving?: { date: string; time: string },
  joiningSection?: string,
) {
  const match = slot.exec(value);
  if (!match || match[1] >= match[2] || !match[3].trim())
    throw new ScheduleError("Enter a start and later end time with a room.");
  const [, from, to, room] = match;
  if (kind === "schedule" && process.env.CAMPUS_XYZ_PASSWORDS === "true") {
    const period = log.find(
      (e) => e.kind === "examPeriod" && e.status === "Completed",
    )?.fields;
    if (period && (date < period.start || date > period.end))
      throw new ScheduleError("Choose a date in the approved exam period.");
    if (log.some((e) => e.kind === "holiday" && e.date === date))
      throw new ScheduleError("This is an academic holiday.");
    const hall = log.find(
      (e) =>
        e.kind === "facility" &&
        e.status === "Completed" &&
        normalize(e.fields?.code ?? "") === normalize(room),
    );
    if (!hall) throw new ScheduleError("Select a registered examination hall.");
    const enrolled = log.filter(
      (e) =>
        e.kind === "enrol" &&
        e.batch === target.batch &&
        e.status === "Completed",
    );
    const section = enrolled.find((e) => e.owner === target.owner)?.fields
      ?.section;
    const count = section
      ? enrolled.filter((e) => e.fields?.section === section).length
      : 1;
    if (!(Number(hall.fields?.capacity) >= count))
      throw new ScheduleError(
        room + " has insufficient capacity for " + count + " candidates.",
      );
  }
  for (const event of log) {
    if (
      event.kind !== "booking" ||
      event.status !== "Completed" ||
      event.date !== date
    )
      continue;
    const f = event.fields!;
    const code = log.find((x) => x.id === event.target)?.fields?.code;
    if (
      f.from < to &&
      from < f.to &&
      (event.owner === target.owner ||
        (code && normalize(code) === normalize(room)))
    )
      throw new ScheduleError(
        "This slot overlaps a confirmed facility booking.",
      );
  }
  const instructors = directory(log)
    .filter((a) => a.role === "faculty" || a.role === "hod")
    .map((a) => teachingSession(persona(a, s.activeTerm)))
    .filter((f) =>
      instructor
        ? f.userId === instructor
        : assigned(f, target.branch, target.batch, log),
    );
  for (const student of directory(log).filter((a) => a.role === "student")) {
    const data = studentRecords(persona(student, s.activeTerm), log),
      same = target.owner === student.userId;
    function conflict(
      batch: string,
      start: string,
      end: string | undefined,
      venue: string,
      exam = false,
    ) {
      // Imported exams have only a start time. Compare that point without assuming a duration.
      if (start >= to || (end ? end <= from : start < from)) return;
      if (
        same ||
        normalize(venue) === normalize(room) ||
        (!exam &&
          kind === "timetable" &&
          instructors.some((f) => assigned(f, student.branch, batch, log)))
      )
        throw new ScheduleError(
          "This time overlaps an existing student, room or teaching commitment. Choose another slot.",
        );
    }
    for (const event of eventsBetween(
      academicEvents(data),
      dayKey(date),
      dayKey(date) + day,
    )) {
      if (event.kind !== "Classes" || !event.course || !event.time) continue;
      const batch = event.course.subjectBatchId;
      if (
        joiningSection &&
        !same &&
        batch === target.batch &&
        target.branch === student.branch &&
        event.time + " · " + event.room === value &&
        log.some(
          (e) =>
            e.kind === "enrol" &&
            e.owner === student.userId &&
            e.batch === batch &&
            e.fields?.section === joiningSection,
        )
      )
        continue;
      if (
        moving &&
        student.branch === target.branch &&
        batch === target.batch &&
        moving.date === date &&
        moving.time === event.time
      )
        continue;
      if (moving && student.branch === target.branch && batch === target.batch)
        throw new ScheduleError(
          "This course already has a class on the selected day.",
        );
      const [start, end] = event.time.split(" – ");
      conflict(batch, start, end, event.room ?? "");
    }
    data.examDates.forEach(([, day, time, venue], i) => {
      const batch = data.courses[i].subjectBatchId;
      if (
        !day ||
        dayKey(day) !== dayKey(date) ||
        ((same ||
          (joiningSection &&
            student.branch === target.branch &&
            log.some(
              (e) =>
                e.owner === student.userId &&
                e.batch === batch &&
                e.fields?.section === joiningSection,
            ))) &&
          kind === "schedule" &&
          batch === target.batch)
      )
        return;
      const [start, end] = time.split(" – ");
      conflict(batch, start, end, venue, true);
    });
  }
}
