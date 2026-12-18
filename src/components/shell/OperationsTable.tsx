"use client";
import styles from "./Operations.module.css";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { ProfileSections } from "./WorkspaceViews";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import type { Profile } from "@/services/overview";
import { Wallet, Clock3, ReceiptText, BadgeCheck, UsersRound, Plus, ChevronRight, CalendarDays, ClipboardCheck, Users, FileCheck2, Megaphone, MessagesSquare, FileBadge, ChartColumn, Inbox, BookOpen } from "lucide-react";
import { Grid, Heading, Empty } from "@/student/ui";
import { Create, EntryGrid, Review } from "./Operations";
import type { Workspace } from "@/services/work";
type Table = {
  name: string;
  heads: string[];
  body: string[][];
  tags?: string[][];
  kind?: string;
  dates?: number[];
  members?: string[][];
  details?: string[][][];
};
type Row = Workspace["rows"][number];
type Form = Workspace["forms"][number];
const viewIcons: Record<string, typeof CalendarDays[]> = {
  users: [UsersRound, BadgeCheck, Clock3],
  health: [ClipboardCheck, BookOpen],
  workflows: [ClipboardCheck, UsersRound, MessagesSquare],
  assessments: [FileCheck2, CalendarDays],
  attendance: [UsersRound, ChartColumn, Clock3, BadgeCheck],
};
function usePages<T>(records: T[], label: string, filter: string) {
  const [position, move] = useState({ filter, index: 0 });
  const size = 20;
  const total = Math.ceil(records.length / size);
  const page =
    position.filter === filter
      ? Math.max(0, Math.min(total - 1, position.index))
      : 0;
  const items = records.slice(page * size, (page + 1) * size);
  const controls =
    total > 1 ? (
      <nav
        aria-label={label + " pages"}
        className="flex gap-2 items-center justify-end"
      >
        <button
          type="button"
          className="btn border"
          disabled={!page}
          onClick={() => move({ filter, index: page - 1 })}
        >
          Previous
        </button>
        <span role="status">
          Page {page + 1} of {total}
        </span>
        <button
          type="button"
          className="btn border"
          disabled={page + 1 >= total}
          onClick={() => move({ filter, index: page + 1 })}
        >
          Next
        </button>
      </nav>
    ) : null;
  return { items, controls };
}
function Sheet({
  examController,
  table,
  query,
  open,
  scope,
  tag,
  clear,
}: {
  examController?: boolean;
  table: Table;
  query: string;
  open: (row: string[], index: number) => void;
  scope: string;
  tag: string;
  clear: () => void;
}) {
  const [column, sort] = useState(examController && table.kind === "Exam" ? 1 : 0),
    [desc, reverse] = useState(false);
  const [toolsOpen, toggleTools] = useState(false);
  const [hidden, hide] = useState<number[]>([]);
  const heads = table.heads.filter((_, i) => !hidden.includes(i));
  const dates = column === 1 && table.dates
    ? new Map(table.body.map((row, i) => [row, table.dates![i]]))
    : null;
  const list = table.body
    .filter(
      (r, i) =>
        (!tag || table.tags?.[i]?.includes(tag)) &&
        r.join(" ").toLowerCase().includes(query),
    )
    .sort(
      (a, b) =>
        (dates
          ? dates.get(a)! - dates.get(b)! || a[2].localeCompare(b[2])
          : a[column]?.startsWith("₹")
          ? Number(a[column].replace(/[^0-9.-]/g, "")) -
            Number(b[column].replace(/[^0-9.-]/g, ""))
          : a[column].localeCompare(b[column], undefined, { numeric: true })) *
        (desc ? -1 : 1),
    );
  const { items, controls } = usePages(
    list,
    table.name,
    JSON.stringify([query, column, desc, tag]),
  );
  if (!list.length)
    return (
      <div className="py-2 text-sys-secondary" role="status">
        {table.name} · 0 —{" "}
        {query || tag ? (
          <>
            <span>No matches. </span>
            <button className="btn text-sys-accent" onClick={clear}>
              Clear filters
            </button>
          </>
        ) : table.name === "Assigned duties" ? (
          "No duty assigned."
        ) : (
          "No records in your scope this term."
        )}
      </div>
    );
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <h3 aria-live="polite" className="mr-auto">
          {table.name} · {list.length}
        </h3>
        <button className="btn border sm:hidden" aria-expanded={toolsOpen} onClick={() => toggleTools(!toolsOpen)}>
          Sort &amp; export
        </button>
        <div className={(toolsOpen ? "flex" : "hidden") + " sm:flex flex-wrap items-center gap-2"}>
        <select
          className="btn border bg-sys-panel"
          aria-label={"Sort " + table.name}
          value={column}
          onChange={(e) => sort(+e.target.value)}
        >
          {table.heads.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
        <button
          className="btn border"
          aria-label="Reverse sort"
          onClick={() => reverse(!desc)}
        >
          {desc ? "Descending" : "Ascending"}
        </button>
        </div>
      </div>
      {table.body.length > 0 && (
        <div className={(toolsOpen ? "flex" : "hidden") + " sm:flex items-start gap-2 flex-wrap"}>
          {table.heads.length > 2 && (
            <details>
              <summary className="cursor-pointer py-2">Columns</summary>
              <div className="flex flex-wrap gap-3 py-2">
                {table.heads.map((head, i) => (
                  <label key={head} className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      disabled={i === 0}
                      checked={!hidden.includes(i)}
                      onChange={(e) =>
                        hide(
                          e.target.checked
                            ? hidden.filter((n) => n !== i)
                            : [...hidden, i],
                        )
                      }
                    />
                    {head}
                  </label>
                ))}
              </div>
            </details>
          )}
          {list.length > 0 && (
            <a
              className="ml-auto text-sys-accent py-2"
              download={
                table.name + " - " + scope + " - " + list.length + ".json"
              }
              href={
                "data:application/json;charset=utf-8," +
                encodeURIComponent(
                  JSON.stringify(
                    list.map((row) =>
                      Object.fromEntries(
                        table.heads.flatMap((head, i) =>
                          hidden.includes(i) ? [] : [[head, row[i]]],
                        ),
                      ),
                    ),
                    null,
                    2,
                  ),
                )
              }
            >
              Export {list.length} {list.length === 1 ? "row" : "rows"}{examController ? "" : " · " + scope}
            </a>
          )}
        </div>
      )}
      <Grid
        heads={heads}
        onInspect={(index) => open(items[index], table.body.indexOf(items[index]))}
        rows={items.map((row) =>
          row
            .filter((_, i) => !hidden.includes(i))
            .map((v, i) =>
              i === 0 ? (
                <button
                  type="button"
                  key={v}
                  className="text-sys-accent text-left whitespace-normal justify-start"
                  onClick={() => open(row, table.body.indexOf(row))}
                >
                  {v}
                </button>
              ) : (
                v
              ),
            ),
        )}
        empty={
          query
            ? "No matching records. Clear the search to start again."
            : "No records in your scope for this term."
        }
      />
      {controls}
    </section>
  );
}
export function OperationsTable(props: TableProps) {
  const params = useSearchParams();
  return <TableContent key={props.section + params.toString()} {...props} />;
}
type TableProps = {
  managementRole?: "hod" | "system_admin";
  examController?: boolean;
  section: string;
  title: string;
  scope: string;
  tables: Table[];
  profiles: Profile[];
  forms: Form[];
  rows: Row[];
};
function TableContent({
  managementRole,
  examController,
  scope,
  section,
  title,
  tables,
  profiles,
  forms,
  rows,
}: TableProps) {
  const params = useSearchParams();
  const [query, search] = useState(params.get("q") ?? ""),
    [tag, setTag] = useState(params.get("filter") ?? ""),
    [panel, switchPanel] = useState(
      params.get("table") ??
        (
          {
            revaluation: "All requests",
            moderation: "Verified queue",
            publication: "Ready to publish",
            workflows: "Review sequences",
            assessments: "Marks progress",
            eligibility: "Eligibility checks",
            health: "System health",
            certificates: "Hall ticket",
            scholarships: "Requests",
          } as Record<string, string>
        )[section] ??
        "",
    ),
    [detail, view] = useState<{ table: Table; row: string[]; index: number }>(),
    [target, prefill] = useState<string>(),
    [form, start] = useState<Form>(),
    [student, show] = useState<Profile>(),
    [selected, inspect] = useState<Row | undefined>(() =>
      rows.find((r) => r.id === params.get("id")),
    ),
    [state, filter] = useState("All states");
  const guide = !!managementRole || ["fees", "transactions", "refunds", "clearance", "scholarships"].includes(section);
  const viewButtons = examController || (!!guide && section !== "marks");
  const q = query.toLowerCase().trim();
  const options: Record<string, string[]> = {
    revaluation: ["All requests", "Revaluations", "Exam grievances"],
    moderation: ["Verified queue", "All courses"],
    publication: ["Ready to publish", "Published", "Marks progress"],
    workflows: tables.map((t) => t.name),
    assessments: tables.map((t) => t.name),
    eligibility: [...tables.map((t) => t.name), "Registration requests"],
    health: ["System health", "Audit"],
    certificates: ["Hall ticket", "Grade sheet", "Transcript"],
    scholarships: ["Requests", "History"],
  };
  const matchesPanel = (r: Row, name: string) =>
    name === "Revaluations"
      ? r.kind === "revaluation"
      : name === "Exam grievances"
        ? r.kind === "Examination"
        : name === "Ready to publish"
          ? r.action === "Publish marks"
          : name === "Published"
            ? r.status === "Completed"
            : name === "Requests"
              ? r.status === "Pending"
              : name === "History"
                ? r.status !== "Pending"
                : name === "Hall ticket"
                  ? r.kind === "ticket"
                  : name === "Grade sheet"
                    ? r.kind === "transcript"
                    : name === "Transcript"
                      ? false
                      : true;
  const visible = tables.filter(
    (t) =>
      (!panel ||
        t.name === panel ||
        (section === "certificates" && panel === "Hall ticket")) &&
      (!tag || t.kind !== "Instalment") &&
      !(section === "transactions" && t.kind === "Receipt" && ["Needs receipt", "Pending"].includes(tag)),
  );
  const tags: Record<string, string[]> = {
    marks: [
      "Not submitted",
      "Submitted",
      "Verified",
      "Ready to publish",
      "Published",
    ],
    attendance: ["Below reference", "Open", "Locked"],
    advising: ["Below reference"],
    fees: ["Balance due"],
    transactions: ["Settled", "Pending", "Needs receipt"],
    refunds: ["Pending", "Settled"],
    clearance: ["Unverified", "Verified"],
    eligibility: ["Unverified", "Verified"],
    users: ["Enabled", "Disabled"],
    workflows: ["Unassigned", "Assigned", "Blocked"],
    operations: ["Needs invigilator", "Covered", "Unscheduled"],
    planning: ["Needs invigilator", "Covered", "Unscheduled"],
    assignments: ["Ungraded"],
    assessments: [
      "Not submitted",
      "Submitted",
      "Verified",
      "Ready to publish",
      "Published",
    ],
    publication: [
      "Not submitted",
      "Submitted",
      "Verified",
      "Ready to publish",
      "Published",
    ],
  };
  const available =
    tags[section]?.filter(
      () =>
        !panel ||
        ["Marks progress", "Exam fee clearance", "Delegations"].includes(panel),
    ) ?? [];
  function reset() {
    search("");
    filter("All states");
    setTag("");
  }
  const history = rows
    .filter((r) => matchesPanel(r, panel))
    .filter(
      (r) =>
        (state === "All states" || r.status === state) &&
        [r.id, r.title, r.label, r.department, r.value, ...r.history]
          .join(" ")
          .toLowerCase()
          .includes(q),
    );
  const activity = usePages(history, "Activity", JSON.stringify([state, q]));
  const pending = history.filter((r) => r.action);
  const config = ["setup", "academic", "exams", "finance", "campus"].includes(
    section,
  );
  const settings = Array.from(new Set(rows.map((r) => r.kind))).map(
    (k) => rows.find((r) => r.kind === k)!,
  );
  const showHistory =
    (section !== "eligibility" || panel === "Registration requests") &&
    panel !== "Transcript" &&
    ![
      "System health",
      "All courses",
      "Marks progress",
      "Examination timetable",
      "Review sequences",
      "Integrations",
    ].includes(panel);
  const attendance = tables.find((t) => t.kind === "Attendance");
  const matching =
    attendance?.body.filter(
      (r, i) =>
        (!tag || attendance.tags?.[i]?.includes(tag)) &&
        r.join(" ").toLowerCase().includes(q),
    ) ?? [];
  const action =
    detail &&
    forms.find(
      (f) =>
        (detail.table.kind === "Clearance" && f.kind === "clearance") ||
        (detail.table.kind === "Payment" &&
          f.kind === (detail.row[4] === "Pending" ? "reconcile" : "receipt")) ||
        (detail.table.kind === "Course" && f.kind === "allocation") ||
        (detail.table.kind === "Exam" && f.kind === "duty"),
    );
  const recipient = action?.list.find(
    (t) =>
      (action.kind === "duty"
        ? detail?.table.members?.[detail.index]?.includes(t.owner) &&
          t.label.includes(detail.row[0])
        : t.owner === detail?.row[0]) &&
      (action.kind === "duty" ||
        action.kind === "clearance" ||
        t.batch === detail?.row[1] ||
        detail?.row[1]?.endsWith(" · " + t.batch)),
  );
  return (
    <div className="p-4 md:p-6 space-y-5" data-exam-module={examController || undefined}>
      <Heading title={title}>
        <div className="flex flex-wrap gap-2">
          {forms
            .filter(
              (f) =>
                section !== "certificates" ||
                (panel === "Hall ticket" && f.kind === "ticket") ||
                (panel === "Grade sheet" && f.kind === "transcript"),
            )
            .map((f, i) => (
              <button
                key={f.kind}
                className={"btn " + (i ? "border" : "primary")}
                onClick={() => start(f)}
              >
                <Plus size={14} />
                {f.title}
              </button>
            ))}
        </div>
      </Heading>
      {guide ? <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-sys-secondary">
          <Link className="text-sys-accent hover:underline" href="/">{managementRole === "hod" ? "Department overview" : managementRole === "system_admin" ? "System overview" : "Finance overview"}</Link>
          <ChevronRight size={14} aria-hidden /> {scope}
        </div>
        {(section === "users" || section === "setup") ? (
          <Link className="btn border" href={section === "users" ? "/administration" : "/administration#structure"}>
            {section === "users" ? "Manage users and access" : "Manage academic structure"}
          </Link>
        ) : (section === "fees" || section === "transactions") ? (
          <Link className="btn border" href="/finance">Post charges and payments</Link>
        ) : null}
      </div> : <p className="text-xs text-sys-secondary">
        {scope} ·{" "}
        {section === "activity"
          ? "My admin activity"
          : section === "health"
            ? "Institution audit"
            : "Records within your access"}
      </p>}
      {section === "activity" && (
        <Link
          className="btn text-sys-accent"
          href="/operations/health?table=Audit"
        >
          Institution audit
        </Link>
      )}
      {viewButtons && (options[section] || available.length > 0) && (
        <div className={"exam-views " + (section === "users" ? styles.accountViews : "")} role="group" aria-label={title + " views"}>
          {(options[section] ?? ["", ...available]).map((name, index) => {
            const byPanel = !!options[section];
            const count = byPanel
              ? tables.find(t => t.name === name)?.body.length ?? rows.filter(r => matchesPanel(r, name)).length
              : tables.filter(t => t.kind !== "Instalment").reduce((n, t) => n + (name ? t.tags?.filter(tags => tags.includes(name)).length ?? 0 : t.body.length), 0);
            const Icon = (viewIcons[section] ?? [BookOpen])[index] ?? BookOpen;
            return (
              <button key={name} className="exam-view" aria-pressed={byPanel ? panel === name : tag === name}
                onClick={() => {
                  reset();
                  if (byPanel) switchPanel(name);
                  else setTag(name);
                }}>
                <Icon size={19} aria-hidden />
                <span>{name || (guide ? "All" : "All sittings")}</span>
                {name === "Transcript" ? <ChevronRight size={18}/> : <strong>{count}</strong>}
              </button>
            );
          })}
        </div>
      )}
      {!viewButtons && options[section] && (
        <div className="flex flex-wrap gap-2">
          {options[section].map((name) => {
            const n =
              tables.find((t) => t.name === name)?.body.length ??
              rows.filter((r) => matchesPanel(r, name)).length;
            return (
              <button
                key={name}
                className="btn aria-pressed:bg-sys-active aria-pressed:text-sys-accent"
                aria-pressed={panel === name}
                onClick={() => {
                  switchPanel(name);
                  reset();
                }}
              >
                {name}
                {section !== "certificates" && " · " + n}
              </button>
            );
          })}
        </div>
      )}
      {section === "duties" && (
        <Link className="btn text-sys-accent" href="/exams">
          Exam timetable
        </Link>
      )}
      {section === "assignments" &&
        rows.some((r) => r.kind === "submission" && r.action) && (
          <Link
            className="btn text-sys-accent"
            href="/inbox?scope=Assigned&kind=submission"
          >
            Grade received submissions
          </Link>
        )}
      {attendance && (
        <div role="status" className="text-sys-secondary">
          {matching.length} course record{matching.length === 1 ? "" : "s"} ·{" "}
          {new Set(matching.map((r) => r[0])).size} student
          {new Set(matching.map((r) => r[0])).size === 1 ? "" : "s"} ·{" "}
          {matching.reduce((n, r) => n + Number(r[4]), 0)} unentered sessions
        </div>
      )}
      {available.length > 0 && (!viewButtons || options[section]) && (
        <div className="flex gap-1 flex-wrap">
          {["", ...available].map((t) => (
            <button
              key={t}
              className="btn aria-pressed:bg-sys-active aria-pressed:text-sys-accent"
              aria-pressed={tag === t}
              onClick={() => setTag(t)}
            >
              {panel === "Delegations" && t === "Blocked" ? "Responsibilities with blocked requests" : t || "All"} ·{" "}
              {tables
                .filter(
                  (x) =>
                    x.kind !== "Instalment" && (!panel || panel === x.name),
                )
                .reduce(
                  (n, x) =>
                    n +
                    (!t
                      ? x.body.length
                      : (x.tags?.filter((a) => a.includes(t)).length ?? 0)),
                  0,
                )}
            </button>
          ))}
        </div>
      )}
      {section === "support" && (
        <Link
          href="/inbox?scope=Submitted+by+me"
          className="btn text-sys-accent"
        >
          My requests
        </Link>
      )}
      {section === "support" && (
        <Link className="btn primary" href="/campus?area=Faculty%20%26%20HR">
          Staff support and leave
        </Link>
      )}
      {section === "certificates" && (
        <p className="text-sys-secondary">
          {panel === "Hall ticket"
            ? "Review registration, fee clearance and attendance before releasing a regular hall ticket."
            : panel === "Grade sheet"
              ? "Term grade sheets require published results and a student request."
              : "Cumulative transcripts need verified records across terms. Only term grade sheets are available in this register."}
        </p>
      )}
      {section === "moderation" && panel === "Verified queue" && (
        <p className="text-sys-secondary">
          Only department-verified submissions awaiting controller approval are
          shown. Reject with a reason to allow resubmission.
        </p>
      )}
      {section === "publication" && (
        <p className="text-sys-secondary">
          Review approved components before publication. Released marks are
          read-only.
        </p>
      )}
      {showHistory && pending.length > 0 && (
        <div className="flex gap-3 flex-wrap items-center border-y py-3">
          <strong>{pending.length} awaiting your decision</strong>
          <button
            className="btn text-sys-accent"
            onClick={() => inspect(pending[0])}
          >
            Review next
          </button>
        </div>
      )}
      <div className={"exam-search flex flex-wrap items-center gap-2 " + styles.searchTools} hidden={examController && panel === "Transcript"}>
        <input
          className="field max-w-60"
          type="search"
          placeholder="Search this page…"
          aria-label="Search this page"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {(!examController || showHistory) && rows.some((r) => r.request) && (
          <select
            aria-label="Activity status"
            className="btn border bg-sys-panel"
            value={state}
            onChange={(e) => filter(e.target.value)}
          >
            {[
              "All states",
              "Pending",
              "Completed",
              "Rejected",
              "Withdrawn",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        )}
        {(!viewButtons || query || tag || state !== "All states") && (
          <button className="btn" onClick={reset}>
            Clear filters
          </button>
        )}
      </div>
      {forms
        .filter((f) => f.kind === "attendance" || f.kind === "marks")
        .map((f) => (
          <EntryGrid key={f.kind} form={f} records={rows} />
        ))}
      {config && settings.length > 0 && (
        <section className="space-y-2">
          <h3>Latest settings</h3>
          {settings.length ? (
            <Grid
              heads={["Setting", "Recorded value", "Updated"]}
              rows={settings
                .filter((r) =>
                  [r.title, r.value].join(" ").toLowerCase().includes(q),
                )
                .map((r) => [r.title, r.value, r.updated.slice(0, 10)])}
            />
          ) : (
            <Empty>
              No configuration recorded. Use the actions above to record
              settings.
            </Empty>
          )}
        </section>
      )}
      {tag && !visible.length && (
        <p role="status">
          No matches.{" "}
          <button className="btn" onClick={reset}>
            Clear filters
          </button>
        </p>
      )}
      {visible.map((t) => (
        <Sheet
          examController={examController}
          key={t.name}
          table={t}
          query={q}
          scope={scope}
          tag={tag}
          clear={reset}
          open={(row, index) => view({ table: t, row, index })}
        />
      ))}
      {showHistory &&
        (history.length ? (
          <section className="space-y-2">
            <h3 aria-live="polite">
              {config ? "Change history" : "Activity"} · {history.length}
            </h3>
            <Grid
              heads={[
                "Operation",
                "Affected record",
                "Updated",
                "Status",
                "Next step or decision",
              ]}
              rows={activity.items.map((r) => [
                <button
                  key={r.id}
                  className="text-sys-accent"
                  onClick={() => inspect(r)}
                >
                  {r.title} · {r.id.slice(0, 8)}
                </button>,
                r.label || r.department + " · " + r.id.slice(0, 8),
                r.updated.slice(0, 16).replace("T", " ") + " UTC",
                r.status,
                r.needsReply
                  ? "Changes requested"
                  : (r.action ?? r.outcome ?? r.history.at(-1)),
              ])}
              onInspect={(i) => inspect(activity.items[i])}
              empty={
                query || state !== "All states"
                  ? "No matches. Reset filters to see all activity."
                  : "No activity in this term for your role."
              }
            />
            {activity.controls}
          </section>
        ) : visible.length && state === "All states" ? null : (
          <p className="text-sys-secondary" role="status">
            {q || state !== "All states" ? (
              <>
                No matching activity.{" "}
                <button className="btn" onClick={reset}>
                  Clear filters
                </button>
              </>
            ) : panel === "Verified queue" ? (
              "0 verified submissions awaiting approval."
            ) : panel === "Ready to publish" ? (
              "No approved components ready to publish."
            ) : (
              "No activity this term."
            )}
          </p>
        ))}
      {detail && (
        <InspectorDrawer
          title={detail.table.name}
          close={() => view(undefined)}
        >
          {detail.row.map((v, i) => (
            <div className="flex gap-3 justify-between border-b py-3" key={i}>
              <span className="text-sys-secondary">
                {detail.table.heads[i]}
              </span>
              <span>{v}</span>
            </div>
          ))}
          {detail.table.details?.[detail.index]?.map(([label, value]) => (
            <div className="border-b py-3" key={label}>
              <h3>{label}</h3>
              <p className="text-sys-secondary">{value}</p>
            </div>
          ))}
          {detail.table.details &&
            forms
              .filter((f) => ["account", "delegation"].includes(f.kind))
              .map((f) => {
                const t = f.list.find(
                  (t) => t.owner === detail.row[0].split(" ")[0],
                );
                return t ? (
                  <button
                    className="btn"
                    key={f.kind}
                    onClick={() => {
                      prefill(t.id);
                      start(f);
                    }}
                  >
                    {f.title}
                  </button>
                ) : null;
              })}
          {detail.table.kind === "Attendance" && detail.row[5] === "Locked" && (
            <p className="my-3">
              Locked in the course register. Direct entry is unavailable.{" "}
              <Link className="text-sys-accent" href="/inbox?kind=correction">
                Review corrections
              </Link>
            </p>
          )}
          {detail.table.members?.[detail.index]?.map((id) => (
            <button
              key={id}
              className="btn text-sys-accent"
              onClick={() => show(profiles.find((p) => p.id === id))}
            >
              View student · {id}
            </button>
          ))}
          {detail.table.heads[0] === "Student" && (
            <button
              className="btn text-sys-accent"
              onClick={() => show(profiles.find((p) => p.id === detail.row[0]))}
            >
              Student record
            </button>
          )}
          {action && recipient && (
            <button
              className="btn primary"
              onClick={() => {
                prefill(recipient.id);
                start(action);
              }}
            >
              {action.title}
            </button>
          )}
          {detail.table.name === "Delegations" && (
            <Link className="btn text-sys-accent" href="/operations/users">
              Manage delegations
            </Link>
          )}
        </InspectorDrawer>
      )}
      {form && (
        <Create
          form={form}
          initialTarget={target}
          close={() => {
            start(undefined);
            prefill(undefined);
          }}
        />
      )}
      {student && (
        <InspectorDrawer title={student.name} close={() => show(undefined)}>
          <ProfileSections person={student} focus={detail?.table.kind} />
          <Link
            href={"/students?id=" + encodeURIComponent(student.id)}
            className="btn text-sys-accent"
          >
            Open directory record
          </Link>
        </InspectorDrawer>
      )}
      {selected && <Review row={selected} close={() => inspect(undefined)} />}
    </div>
  );
}
