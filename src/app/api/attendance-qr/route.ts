import { randomUUID } from "node:crypto";
import { getSession } from "@/services/session.service";
import { overview } from "@/services/overview";
import { workspace } from "@/services/work";
import { eventsBetween, day } from "@/student/calendar";
import { dayKey } from "@/student/data";

type Window = {
  teacher: string;
  term: string;
  expires: number;
  course: string;
  allowed: Set<string>;
  checked: Set<string>;
};
const windows = new Map<string, Window>();

export async function POST(request: Request) {
  const fail = (error: string, status = 403) =>
    Response.json({ error }, { status });
  const origin = request.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== request.headers.get("host") ||
    request.headers.get("content-type") !== "application/json"
  )
    return fail("Invalid request.");
  const s = await getSession();
  if (!s)
    return fail("Sign in as a student in this browser, then scan again.", 401);
  const body = await request.json().catch(() => null);
  if (!body) return fail("Invalid request.", 400);
  const { action, token, date, batch, time } = body;
  const term = s.activeTerm.id;
  for (const [key, w] of windows)
    if (w.expires + 60_000 <= Date.now()) windows.delete(key);
  if (action === "start" && s.role === "faculty") {
    if (
      typeof date !== "string" ||
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      date < s.activeTerm.startsOn ||
      date > s.activeTerm.endsOn ||
      !Number.isFinite(dayKey(date))
    )
      return fail("Invalid session date.");
    const start = dayKey(date);
    const event = eventsBetween(overview(s).agenda, start, start + day).find(
      (e) =>
        e.kind === "Classes" &&
        e.course?.subjectBatchId === batch &&
        e.time === time,
    );
    if (!event) return fail("This class is no longer on your timetable.");
    const data = workspace(s, "/academics/attendance");
    const recorded = new Set(
      data.rows
        .filter(
          (r) =>
            r.date === date &&
            r.courseBatch === batch &&
            !["Rejected", "Withdrawn"].includes(r.status),
        )
        .map((r) => r.studentId),
    );
    const allowed = new Set(
      data.forms
        .find((f) => f.kind === "attendance")
        ?.list.filter((t) => t.batch === batch && !recorded.has(t.owner))
        .map((t) => t.owner),
    );
    if (!allowed.size) return fail("No open attendance records.");
    const course = [event.title, batch, date, time].join(" · ");
    for (const [key, w] of windows)
      if (w.teacher === s.userId && w.term === term && w.course === course)
        windows.delete(key);
    const id = randomUUID(),
      expires = Date.now() + 5 * 60_000;
    windows.set(id, {
      teacher: s.userId,
      term,
      expires,
      course,
      allowed,
      checked: new Set(),
    });
    return Response.json({ token: id, expires });
  }
  const w = windows.get(token);
  if (!w || w.term !== term)
    return fail("QR expired or unavailable for your active term.", 410);
  if (s.role === "student" && w.allowed.has(s.userId)) {
    if (w.expires <= Date.now()) return fail("This QR code has expired.", 410);
    if (action === "check") w.checked.add(s.userId);
    if (action === "check" || action === "preview")
      return Response.json({
        course: w.course,
        checked: w.checked.has(s.userId),
      });
  }
  if (
    s.role === "faculty" &&
    w.teacher === s.userId &&
    (action === "poll" || action === "stop")
  ) {
    if (action === "stop") windows.delete(token);
    return Response.json({
      ids: [...w.checked],
      expired: w.expires <= Date.now(),
    });
  }
  return fail(
    "Only enrolled students with an open attendance record can check in.",
  );
}
