export type Ticket =
  | { released: "unknown" | "blocked" }
  | { released: "allowed"; issued: string };
type Track = "Regular" | "Backlog" | "Makeup" | "Photocopy" | "Revaluation";
export const tracks: Track[] = [
  "Regular",
  "Backlog",
  "Makeup",
  "Photocopy",
  "Revaluation",
];
