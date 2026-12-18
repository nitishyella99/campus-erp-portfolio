import type { SemanticTone } from "@/types/workflow";
export interface StatePillProps {
  label: string;
  tone?: SemanticTone;
}

export function StatePill({
  label,
  tone = /^(Approved|Settled|Clear|Completed|Paid|Verified|Graded|Registered)$/.test(
    label,
  )
    ? "positive"
    : /^(Pending|In Progress|Submitted|Processing)$/.test(label)
      ? "warning"
      : /^(Due|Overdue|Failed|Rejected)$/.test(label)
        ? "danger"
        : "neutral",
}: StatePillProps) {
  return (
    <span data-tone={tone} className="queue-label">
      {label}
    </span>
  );
}
