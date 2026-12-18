import { AnchoredPopover } from "@/components/core/AnchoredPopover";
import {
  priorities,
  statuses,
  PriorityGlyph,
  StatusGlyph,
  type Priority,
  type Status,
} from "@/glyphs";
import type { Issue } from "@/config/issues";
export function IssueLabels({ labels }: { labels: string[] }) {
  return (
    <span className="issue-labels flex shrink-0 items-center gap-1.5">
      {labels.slice(0, 2).map((label) => (
        <span className="issue-label" key={label} data-label={label}>
          {label}
        </span>
      ))}
    </span>
  );
}
export type Edit = (
  id: string,
  patch: Partial<Pick<Issue, "status" | "priority">>,
) => void;
export function Field({
  issue,
  field,
  edit,
  select,
  full = false,
}: {
  issue: Issue;
  field: "status" | "priority";
  edit: Edit;
  select: () => void;
  full?: boolean;
}) {
  const props = {
    slot: field,
    onOpen: select,
    className: full
      ? "btn justify-start"
      : "w-4 shrink-0 h-6 rounded hover:bg-sys-active",
    label: "Change " + field + " for " + issue.id + " · " + issue[field],
    value: issue[field],
  };
  return field === "status" ? (
    <AnchoredPopover
      {...props}
      options={statuses}
      onChange={(status: Status) => edit(issue.id, { status })}
      icon={(value) => <StatusGlyph value={value} />}
    >
      <StatusGlyph value={issue.status} />
      {full && issue.status}
    </AnchoredPopover>
  ) : (
    <AnchoredPopover
      {...props}
      options={priorities}
      onChange={(priority: Priority) => edit(issue.id, { priority })}
      icon={(value) => <PriorityGlyph value={value} />}
    >
      <PriorityGlyph value={issue.priority} />
      {full && issue.priority}
    </AnchoredPopover>
  );
}
export function IssueRow({
  issue,
  selected,
  activate,
  select,
  edit,
  labels,
  avatars,
}: {
  issue: Issue;
  selected: boolean;
  activate: () => void;
  select: () => void;
  edit: Edit;
  labels: boolean;
  avatars: boolean;
}) {
  return (
    <div
      data-row={issue.id}
      data-selected={selected}
      className="issue-row flex items-center gap-2.5 px-4 h-[38px] whitespace-nowrap cursor-pointer"
      tabIndex={0}
      role="group"
      aria-label={issue.id + " " + issue.title}
      onFocus={(e) => {
        if (e.target === e.currentTarget) select();
      }}
      onClick={(e) => {
        e.currentTarget.focus({ preventScroll: true });
        activate();
      }}
    >
      <Field issue={issue} field="priority" select={select} edit={edit} />
      <span className="w-[64px] shrink-0 text-[12px] text-sys-muted font-mono tabular-nums">
        {issue.id}
      </span>
      <Field issue={issue} field="status" select={select} edit={edit} />
      <span
        className="min-w-0 flex-1 truncate font-medium text-sys-primary"
        title={issue.title}
      >
        {issue.title}
      </span>
      {labels && issue.labels.length > 0 && (
        <IssueLabels labels={issue.labels} />
      )}
      <span className="flex items-center gap-2.5 shrink-0 text-[12px] text-sys-muted tabular-nums">
        {avatars && (
          <span
            className="issue-avatar"
            title={issue.assignee}
            aria-label={issue.assignee}
          >
            {issue.assignee
              .split(" ")
              .slice(0, 2)
              .map((s) => s[0])
              .join("")}
          </span>
        )}
        <span className="w-11 text-right">{issue.date}</span>
      </span>
    </div>
  );
}
