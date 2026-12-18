export const tones = {
  Pending: "warning",
  "In review": "info",
  "On hold": "danger",
  Approved: "positive",
  Returned: "neutral",
  Rejected: "danger",
  Frozen: "neutral",
  Draft: "neutral",
} as const;
export type Status = keyof typeof tones;
export const priorities = ["Low", "Normal", "High"] as const;
export type Priority = (typeof priorities)[number];
