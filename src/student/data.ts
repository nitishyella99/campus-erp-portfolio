export const terms = ["Jul – Dec 2026", "Jan – Jun 2026"];
export const money = (paise: number | null) =>
  paise === null
    ? "Unknown"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
      }).format(paise / 100);
export const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
export const actions = [
  ["Apply Leave", "/engagement?tab=leave&new=leave"],
  ["Request Bonafide", "/engagement?new=bonafide"],
  ["Exam Form", "/exams?tab=form"],
  ["Review academic fees", "/finance?tab=academic"],
];
export const landing = {
  academics: "Courses",
  exams: "Subjects",
  finance: "Ledger",
  engagement: "Events & clubs",
};
export const tabs = {
  academics: [
    ["Courses", "/academics?tab=courses"],
    ["Schedule", "/academics?tab=schedule"],
    ["Attendance", "/academics/attendance"],
    ["Marks", "/academics?tab=marks"],
    ["Assessment", "/academics?tab=assessment"],
    ["Requests & activity", "/academics?tab=work"],
  ],
  exams: [
    ["Exam Form", "/exams?tab=form"],
    ["Timetable & Hall Ticket", "/exams?tab=timetable"],
    ["Autonomous Results", "/exams/results"],
    ["Marks", "/exams?tab=marks"],
    ["Exam requests", "/exams?tab=work"],
  ],
  finance: [
    ["Academic Fees", "/finance?tab=academic"],
    ["Hostel Fees", "/finance?tab=hostel"],
    ["No Dues Status", "/finance?tab=dues"],
    ["Fee requests", "/finance?tab=work"],
  ],
  engagement: [
    ["Office Document Requests", "/engagement?tab=documents"],
    ["Leave Applications", "/engagement?tab=leave"],
    ["Announcements", "/engagement/notices"],
    ["Support", "/engagement?tab=support"],
    ["Campus services", "/engagement?tab=work"],
  ],
};
export function courseUrl(id: string, t = 0) {
  return "/academics?course=" + id + "&term=" + t;
}
export function withTerm(path: string, t: number) {
  return path + (path.includes("?") ? "&" : "?") + "term=" + t;
}
// Both demo terms have a fixed observation date so archived records stay reproducible.
export function snapshot(term: number) {
  // Use the same academic date for server rendering and browser interactions.
  return term ? "2026-06-15" : "2026-12-07";
}
export function dayKey(date: string) {
  const time = Date.parse(date.includes("-") ? date : date + " 2026 UTC");
  return Number.isFinite(time) ? time : Infinity;
}
export function shortDay(date: string) {
  return date.includes("-")
    ? new Date(date).toLocaleDateString("en-GB", {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
      })
    : date;
}
