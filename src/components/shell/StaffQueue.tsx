"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Disclosure, Filter, Display, X } from "@/components/icons";
import { AnchoredPopover } from "@/components/core/AnchoredPopover";
import { useSession } from "@/context/SessionContext";
import { useWorkspace } from "./WorkspaceContext";
import { useKeyboard } from "./keyboard";
import { CommandMenu, type Command } from "./CommandMenu";
import { IssueRow, IssueLabels, Field, type Edit } from "./IssueRow";
import { matches, viewOf, views, type Issue } from "@/config/issues";
import {
  statuses,
  priorities,
  StatusGlyph,
  PriorityGlyph,
  type Status,
} from "@/glyphs";
import type { Route } from "@/config/navigation";

const filters = ["All reminders", ...priorities, ...statuses] as const;
const displays = [
  "Default",
  "Hide labels",
  "Hide avatars",
  "Titles only",
  "Priority first",
] as const;
const initial: Record<Status, boolean> = {
  "In Progress": true,
  Todo: true,
  Backlog: false,
  Canceled: false,
  Done: false,
  Paused: false,
};
type Props = { items: Issue[]; route: Route; title: string };
export function StaffQueue({
  children,
  ...props
}: Props & { children: React.ReactNode }) {
  const q = useSearchParams();
  const { session } = useSession();
  if (!session?.demo) return <>{children}</>;
  if (!q.has("view") && !q.has("item"))
    return (
      <>
        {children}
        <Link
          className="btn text-sys-secondary mx-5 mb-4"
          href="/?view=reminders"
        >
          Open demo reminders
        </Link>
      </>
    );
  return (
    <>
      <div className="flex flex-wrap gap-3 px-5 py-3 items-center">
        <Link className="text-sys-accent" href="/">
          Back to overview
        </Link>
        <span className="text-xs text-sys-secondary">
          Demo reminders · changes last until refresh
        </span>
      </div>
      <Queue {...props} />
    </>
  );
}
function Queue(props: Props) {
  const q = useSearchParams();
  return (
    <Board
      key={props.route + q.toString()}
      {...props}
      view={viewOf(q.get("view"))}
      target={q.get("item")}
    />
  );
}
function Board({
  items,
  route,
  title,
  view,
  target,
}: Props & { view: ReturnType<typeof viewOf>; target: string | null }) {
  const { session } = useSession();
  const { commands, open, close, state, update } = useWorkspace();
  const [selected, setSelected] = useState<string | null>(target),
    [inspect, show] = useState(!!target);
  const [expanded, expand] = useState(initial),
    [filter, setFilter] = useState<(typeof filters)[number]>("All reminders"),
    [display, arrange] = useState<(typeof displays)[number]>("Default");
  const list = useRef<HTMLDivElement>(null);
  const all = (
    session ? [...(route === "/" ? state.created : []), ...items] : []
  ).map((row) => ({ ...row, ...state.changes[row.id] }));
  const rows = all.filter(
    (row) =>
      matches(row, view, session?.displayName ?? "") &&
      (filter === "All reminders" ||
        row.status === filter ||
        row.priority === filter),
  );
  if (display === "Priority first")
    rows.sort(
      (a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority),
    );
  const groups = statuses
    .map((status) => ({
      status,
      items: rows.filter((r) => r.status === status),
    }))
    .filter((g) => g.items.length);
  const visible = groups.flatMap((g) => (expanded[g.status] ? g.items : []));
  const current = all.find((row) => row.id === selected);
  function focus(id: string) {
    const el = list.current?.querySelector<HTMLElement>(
      '[data-row="' + id + '"]',
    );
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({
      block: "nearest",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  function choose(id: string) {
    setSelected(id);
    show(true);
  }
  function toggle(id: string) {
    setSelected(id);
    show(!inspect || selected !== id);
  }
  function apply(value: typeof filter) {
    setFilter(value);
    setSelected(null);
    show(false);
    expand(
      statuses.includes(value as Status)
        ? { ...initial, [value]: true }
        : initial,
    );
  }
  const edit: Edit = (id, patch) => {
    const row = all.find((i) => i.id === id);
    if (!row) return;
    update((prev) => ({
      ...prev,
      changes: {
        ...prev.changes,
        [id]: { priority: row.priority, status: row.status, ...patch },
      },
    }));
    setSelected(id);
    const status = patch.status;
    if (status) expand((prev) => ({ ...prev, [status]: true }));
    requestAnimationFrame(() => focus(id));
  };
  useKeyboard((key) => {
    if (key === "escape") {
      show(false);
      return;
    }
    const idx = visible.findIndex((r) => r.id === selected);
    if (key === "j" || key === "k") {
      const next =
        visible[
          idx === -1
            ? key === "j"
              ? 0
              : visible.length - 1
            : Math.max(
                0,
                Math.min(visible.length - 1, idx + (key === "j" ? 1 : -1)),
              )
        ];
      if (next) {
        setSelected(next.id);
        focus(next.id);
      }
      return;
    }
    const row = current ?? visible[0];
    if (!row) return;
    if (key === "enter") toggle(row.id);
    if (key === "s" || key === "p") {
      const selector =
        '[data-slot="' + (key === "s" ? "status" : "priority") + '"]';
      const anchor = list.current?.querySelector<HTMLButtonElement>(
        '[data-row="' + row.id + '"] ' + selector,
      );
      const inspector = document.querySelector<HTMLButtonElement>(
        ".issue-detail " + selector,
      );
      const trigger =
        inspector &&
        (window.innerWidth < 1024 || !anchor?.getClientRects().length)
          ? inspector
          : anchor;
      trigger?.click();
    }
  }, "board");
  const actions: Command[] = [
    ...commands,
    ...(current
      ? statuses.map((status) => ({
          kind: "Status",
          label: status,
          run: () => edit(current.id, { status }),
        }))
      : []),
    ...(current
      ? priorities.map((priority) => ({
          kind: "Priority",
          label: priority,
          run: () => edit(current.id, { priority }),
        }))
      : []),
    ...filters.map((f) => ({ kind: "Filter", label: f, run: () => apply(f) })),
  ];
  for (const issue of all.filter((issue) =>
    matches(issue, view, session?.displayName ?? ""),
  ))
    actions.push({
      kind: "reminder",
      label: issue.id + " " + issue.title,
      run: () => {
        setFilter("All reminders");
        expand((prev) => ({ ...prev, [issue.status]: true }));
        choose(issue.id);
      },
    });
  return (
    <div className="issue-board h-full flex flex-col" aria-label={title}>
      <div className="issue-toolbar flex items-center px-3 h-[34px] shrink-0 gap-2 border-b text-sys-secondary">
        <AnchoredPopover
          label="Filter"
          value={filter}
          options={filters}
          onChange={apply}
          icon={(v) =>
            v === "All reminders" ? null : statuses.includes(v as Status) ? (
              <StatusGlyph value={v as Status} />
            ) : (
              <PriorityGlyph value={v as (typeof priorities)[number]} />
            )
          }
        >
          <Filter />
          Filter
        </AnchoredPopover>
        {filter !== "All reminders" && (
          <button
            className="btn text-sys-accent bg-sys-active text-xs"
            aria-label="Clear filter"
            onClick={() => apply("All reminders")}
          >
            {filter}
            <X />
          </button>
        )}
        <span className="ml-auto text-xs text-sys-muted tabular-nums">
          {rows.length} {rows.length === 1 ? "reminder" : "reminders"}
        </span>
        <AnchoredPopover
          label="Display"
          value={display}
          options={displays}
          onChange={arrange}
        >
          <Display />
          Display
        </AnchoredPopover>
      </div>
      <div className="relative flex min-h-0 flex-1">
        <div
          className="issue-list min-w-0 flex-1 overflow-auto pb-2"
          ref={list}
        >
          {groups.map(({ status, items }) => (
            <section className="mt-2" key={status}>
              <h3 className="sticky top-0 z-[2] bg-sys-surface mb-0">
                <button
                  className="groupTitle h-[34px] w-full px-4 gap-2.5 justify-start font-medium"
                  aria-expanded={expanded[status]}
                  onClick={() =>
                    expand((prev) => ({ ...prev, [status]: !prev[status] }))
                  }
                >
                  <Disclosure size={16} className="disclosure text-sys-muted" />
                  <StatusGlyph value={status} />
                  <span>{status}</span>
                  <span className="tabular-nums text-xs text-sys-muted font-normal">
                    {items.length}
                  </span>
                </button>
              </h3>
              {expanded[status] &&
                items.map((issue) => (
                  <IssueRow
                    key={issue.id}
                    issue={issue}
                    selected={selected === issue.id}
                    activate={() => choose(issue.id)}
                    select={() => setSelected(issue.id)}
                    edit={edit}
                    labels={
                      display !== "Hide labels" && display !== "Titles only"
                    }
                    avatars={
                      display !== "Hide avatars" && display !== "Titles only"
                    }
                  />
                ))}
            </section>
          ))}
          {!rows.length && (
            <p className="p-8 text-center text-sys-secondary">
              No issues in this view.
            </p>
          )}
        </div>
        {inspect && current && (
          <Detail
            issue={current}
            edit={edit}
            close={() => {
              show(false);
              focus(current.id);
            }}
          />
        )}
      </div>
      {open && (
        <CommandMenu
          title={
            current
              ? "Commands for " + current.id
              : "Search records and commands"
          }
          commands={actions}
          close={close}
        />
      )}
    </div>
  );
}
function Detail({
  issue,
  edit,
  close,
}: {
  issue: Issue;
  edit: Edit;
  close: () => void;
}) {
  return (
    <aside
      className="issue-detail w-[380px] max-w-full shrink-0 border-l bg-sys-panel overflow-auto p-5 space-y-5 max-lg:absolute max-lg:inset-y-0 max-lg:right-0 max-lg:z-10"
      aria-label="reminder details"
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-sys-muted text-xs tabular-nums">
          {issue.id}
        </span>
        <button className="btn" aria-label="Close inspector" onClick={close}>
          <X />
        </button>
      </div>
      <h2 className="break-words leading-snug">{issue.title}</h2>
      <p className="text-sys-secondary whitespace-pre-wrap break-words">
        {issue.detail || "No description"}
      </p>
      <dl className="grid grid-cols-[90px_1fr] gap-y-3 items-center text-sys-secondary tabular-nums">
        {(["status", "priority"] as const).map((field) => (
          <div className="contents" key={field}>
            <dt className="capitalize">{field}</dt>
            <dd>
              <Field
                full
                issue={issue}
                field={field}
                select={() => {}}
                edit={edit}
              />
            </dd>
          </div>
        ))}
        {Object.entries({
          Assignee: issue.assignee,
          Team: views[issue.team],
          Project: issue.project,
          Estimate: issue.estimate ? issue.estimate + " pts" : "Unestimated",
          Cycle: issue.cycle,
          Updated: issue.date,
        }).map(([k, v]) => (
          <div key={k} className="contents">
            <dt>{k}</dt>
            <dd className="text-sys-primary">{v}</dd>
          </div>
        ))}
      </dl>
      <IssueLabels labels={issue.labels} />
    </aside>
  );
}
