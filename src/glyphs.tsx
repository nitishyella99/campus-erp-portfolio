import type { ReactNode } from "react";
export const statuses = [
  "In Progress",
  "Todo",
  "Backlog",
  "Canceled",
  "Paused",
  "Done",
] as const;
export const priorities = ["Urgent", "High", "Medium", "Low"] as const;
export type Status = (typeof statuses)[number];
export type Priority = (typeof priorities)[number];

function Glyph({ children, color }: { children: ReactNode; color: string }) {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      stroke={color}
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      {children}
    </svg>
  );
}
export function StatusGlyph({ value }: { value: Status }) {
  if (value === "Done")
    return (
      <Glyph color="var(--issue-blue)">
        <circle cx="7" cy="7" r="6.4" stroke="none" fill="var(--issue-blue)" />
        <path d="M4 7.1 6.1 9.2 10.2 4.9" stroke="white" />
      </Glyph>
    );
  if (value === "In Progress")
    return (
      <Glyph color="var(--issue-gold)">
        <circle cx="7" cy="7" r="5.6" opacity=".24" />
        <path d="M7 1.4a5.6 5.6 0 1 1-5.6 5.6" strokeWidth="1.7" />
        <path d="M7 4v3l2.2 1.4" />
      </Glyph>
    );
  const color =
    value === "Paused" ? "var(--issue-umber)" : "var(--sys-text-muted)";
  return (
    <Glyph color={color}>
      <circle
        cx="7"
        cy="7"
        r="5.8"
        strokeLinecap="butt"
        strokeDasharray={value === "Backlog" ? "2.4 1.244" : undefined}
      />
      {value === "Paused" && <path d="M5.5 5v4m3-4v4" />}
      {value === "Canceled" && <path d="m5 5 4 4m0-4L5 9" />}
    </Glyph>
  );
}
export function PriorityGlyph({ value }: { value: Priority }) {
  const color =
    value === "Low"
      ? "var(--sys-text-secondary)"
      : value === "Medium"
        ? "var(--issue-gold)"
        : "var(--issue-orange)";
  return (
    <Glyph color={color}>
      {value === "Urgent" ? (
        <>
          <path d="M7 1 13 7 7 13 1 7Z" fill={color} />
          <path stroke="white" d="M7 4.2v3.1M7 9.6v.1" />
        </>
      ) : value === "High" ? (
        <path d="m2 7 5-4 5 4M2 11l5-4 5 4" strokeWidth="1.8" />
      ) : value === "Medium" ? (
        <path d="M2.5 5.2h9M2.5 8.8h9" strokeWidth="1.8" />
      ) : (
        <path d="m2.5 5 4.5 4 4.5-4" strokeWidth="1.8" />
      )}
    </Glyph>
  );
}
