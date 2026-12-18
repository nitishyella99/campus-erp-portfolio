import type { Priority, Status } from "@/glyphs";

export const views = {
  all: "All reminders",
  inbox: "Inbox",
  mine: "My reminders",
  review: "Needs review",
  urgent: "High priority",
  academic: "Academic affairs",
  campus: "Campus life",
  digital: "Digital services",
};
export type View = keyof typeof views;
export const teams = ["academic", "campus", "digital"] as const;
export type Team = (typeof teams)[number];
export type Issue = {
  id: string;
  title: string;
  status: Status;
  priority: Priority;
  labels: string[];
  assignee: string;
  date: string;
  team: Team;
  project: string;
  estimate: number;
  cycle: number;
  detail: string;
  inbox: boolean;
};
export type Changes = Record<string, Pick<Issue, "status" | "priority">>;
export function viewOf(value: string | null): View {
  return value && Object.hasOwn(views, value) ? (value as View) : "all";
}
export function matches(issue: Issue, view: View, me: string) {
  switch (view) {
    case "all":
      return true;
    case "mine":
      return issue.assignee === me;
    case "inbox":
      return issue.inbox;
    case "review":
      return issue.labels.includes("Needs Review");
    case "urgent":
      return ["Urgent", "High"].includes(issue.priority);
    default:
      return issue.team === view;
  }
}
