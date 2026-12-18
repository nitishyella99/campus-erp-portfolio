"use client";
import { dayKey } from "@/student/data";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/context/SessionContext";
import { Grid, Empty, DetailLines, Heading, useDemo } from "@/student/ui";
import type { Overview, Profile } from "@/services/overview";
import { useSubmission, Review } from "./Operations";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import {
  Bell,
  CalendarCheck,
  Megaphone,
  Wallet,
  CheckCheck,
  ChevronRight,
} from "lucide-react";

function Filter({
  values,
  label,
  value,
  set,
}: {
  values: string[];
  label: string;
  value: string;
  set: (v: string) => void;
}) {
  return (
    <select
      className="btn border bg-sys-panel max-w-full"
      aria-label={label}
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      {values.map((v) => (
        <option key={v}>{v}</option>
      ))}
    </select>
  );
}
export function Directory({ profiles }: { profiles: Profile[] }) {
  const q = useSearchParams(),
    router = useRouter();
  const [query, search] = useState(q.get("q") ?? ""),
    [branch, filter] = useState(q.get("department") ?? "All departments"),
    [reverse, sort] = useState(false);
  const list = profiles
    .filter(
      (p) =>
        (branch === "All departments" || p.branch === branch) &&
        [p.id, p.name, p.branch]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => a.name.localeCompare(b.name) * (reverse ? -1 : 1));
  const selected = profiles.find((p) => p.id === q.get("id"));
  const financial = useSession().session?.role === "accounts_officer";
  const departments = [...new Set(profiles.map((p) => p.branch))];
  const open = (p: Profile) =>
    router.push(
      "/students?id=" +
        encodeURIComponent(p.id) +
        (q.get("section") === "Attendance" ? "&section=Attendance" : ""),
      { scroll: false },
    );
  return (
    <div className="p-5 space-y-5">
      <Heading
        title={
          (financial ? "Student accounts" : "Enrolments") + " · " + list.length
        }
      >
        <div className="flex flex-wrap gap-2">
          <input
            className="field max-w-52"
            type="search"
            placeholder="Name, ID or department"
            aria-label="Search students"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {departments.length > 1 && (
            <Filter
              label="Department"
              values={["All departments", ...departments]}
              value={branch}
              set={filter}
            />
          )}
          <button className="btn border" onClick={() => sort(!reverse)}>
            Name {reverse ? "↓" : "↑"}
          </button>
          <button
            className="btn"
            onClick={() => {
              search("");
              filter("All departments");
              sort(false);
            }}
          >
            Reset
          </button>
        </div>
      </Heading>
      <Grid
        heads={[
          "Student",
          "ID",
          "Department",
          "Semester",
          ...(financial ? ["Outstanding", "Last payment"] : ["Attendance"]),
        ]}
        onInspect={(i) => open(list[i])}
        rows={list.map((p) => [
          <button
            className="text-sys-accent"
            key={p.id}
            onClick={() => open(p)}
          >
            {p.name}
          </button>,
          p.id,
          p.branch,
          p.semester,
          ...(financial
            ? [
                p.summary[0]?.[1],
                p.lines
                  .filter((l) => ["Payment", "Receipt"].includes(l.kind))
                  .sort(
                    (a, b) => dayKey(b.fields![0]) - dayKey(a.fields![0]),
                  )[0]?.fields?.[2] ?? "Unknown",
              ]
            : [
                <span key={p.id}>
                  {p.summary.find(([name]) => name === "Attendance")?.[1] ??
                    "No recorded sessions"}
                  {p.lines.some((l) => l.tags?.includes("Below reference")) && (
                    <small className="block text-sys-secondary">
                      Below reference in one or more courses
                    </small>
                  )}
                </span>,
              ]),
        ])}
        empty="No students match this view."
      />
      {q.has("id") && !selected && (
        <p role="alert">
          Record unavailable in this term or outside your access.
        </p>
      )}
      {selected && (
        <InspectorDrawer
          title={selected.name}
          close={() => router.replace("/students", { scroll: false })}
        >
          <ProfileSections key={q.toString()} person={selected} />
        </InspectorDrawer>
      )}
    </div>
  );
}
export function ProfileSections({
  person: p,
  focus,
}: {
  person: Profile;
  focus?: string;
}) {
  const batch = useSearchParams().get("batch");
  const groups = Object.groupBy(p.lines, (l) => l.kind);
  const requested = useSearchParams().get("section");
  const initial = focus ?? requested ?? "All sections";
  const [section, set] = useState(
    Object.hasOwn(groups, initial) ? initial : "All sections",
  );
  return (
    <>
      <DetailLines
        items={[
          ["Student ID", p.id],
          ["Department", p.branch],
          ["Semester", p.semester],
          ...p.summary,
        ]}
      />
      <Filter
        label="Student record section"
        values={["All sections", ...Object.keys(groups)]}
        value={section}
        set={set}
      />
      {Object.entries(groups).map(
        ([kind, list]) =>
          (section === kind || section === "All sections") && (
            <section key={kind} className="mt-5">
              <h3>{kind}</h3>
              {list
                ?.filter(
                  (l) =>
                    !batch ||
                    section === "All sections" ||
                    !l.batch ||
                    l.batch === batch,
                )
                .map((l, i) => (
                  <div key={i} className="py-2 border-b">
                    {l.label}
                    <p className="text-sys-secondary">
                      {[l.date, l.detail].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                ))}
            </section>
          ),
      )}
      <Link className="btn mt-4 text-sys-accent" href={"/inbox?q=" + p.id}>
        Related requests
      </Link>
    </>
  );
}
export function Inbox({
  rows,
  week = "",
  notifications = false,
  seen = [],
}: {
  rows: Overview["rows"];
  week?: string;
  notifications?: boolean;
  seen?: string[];
}) {
  const q = useSearchParams(),
    router = useRouter(),
    { session } = useSession(),
    student = session?.role === "student";
  const [query, search] = useState(q.get("q") ?? ""),
    [scope, set] = useState(
      q.get("scope") ?? (notifications ? "Updates" : "All requests"),
    ),
    [kind, filter] = useState(q.get("kind") ?? ""),
    [priority, choose] = useState("Any priority");
  const [error, fail] = useState(""),
    [read, update] = useState(seen);
  const [ids, select] = useState<string[]>([]),
    [order, sort] = useState("Recently updated");
  const { send, busy, error: submissionError } = useSubmission();
  const requests = rows.filter((r) => r.request);
  const resolved = (r: (typeof requests)[number]) =>
    ["Completed", "Rejected"].includes(r.status) &&
    r.updated.slice(0, 10) >= week;
  const summaries: [string, string, number][] = [
    [
      student ? "Pending" : "Awaiting my review",
      student ? "Pending" : "Assigned",
      requests.filter((r) => (student ? r.status === "Pending" : !!r.action))
        .length,
    ],
    ["Overdue", "Overdue", requests.filter((r) => r.overdue).length],
    [
      "Resolved this week",
      "Resolved this week",
      requests.filter(resolved).length,
    ],
  ];
  const options = notifications
    ? ["Updates", "Unread"]
    : [
        "All requests",
        ...(student ? [] : ["Assigned"]),
        "Submitted by me",
        "Changes requested",
        "Reassigned",
        "Pending",
        "Overdue",
        "Resolved this week",
        "Completed",
        "Rejected",
        "Withdrawn",
        "All activity",
      ];
  const key = (r: (typeof rows)[number]) => r.id + "/" + r.revision;
  const selected = rows.find((r) => r.id === q.get("id"));
  const [limit, expand] = useState(12);
  const items = rows
    .filter(
      (r) =>
        (notifications
          ? (!student ||
              ![
                "feeNotice",
                "examNotice",
                "notice",
                "announcement",
                "campusNotice",
              ].includes(r.kind)) &&
            (!r.mine || r.revision > 1)
          : scope === "All activity" || r.request) &&
        (scope === "Reassigned"
          ? r.reassigned
          : scope === "Changes requested"
            ? r.needsReply
            : scope === "Overdue"
              ? r.overdue
              : scope === "Resolved this week"
                ? resolved(r)
                : scope === "Assigned"
                  ? r.action
                  : scope === "Submitted by me"
                    ? r.mine
                    : scope === "Unread"
                      ? !read.includes(key(r))
                      : [
                            "Pending",
                            "Completed",
                            "Rejected",
                            "Withdrawn",
                          ].includes(scope)
                        ? r.status === scope
                        : true) &&
        (!kind || r.kind === kind) &&
        (priority === "Any priority" || priority === r.priority) &&
        [
          r.title,
          r.id,
          r.label,
          r.value,
          r.department,
          r.requester,
          r.reviewer,
          ...r.history,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
    )
    .sort((a, b) =>
      order === "Earliest deadline"
        ? (a.due ?? "9999").localeCompare(b.due ?? "9999")
        : order === "Priority"
          ? ["High", "Normal", "Low"].indexOf(a.priority) -
            ["High", "Normal", "Low"].indexOf(b.priority)
          : b.updated.localeCompare(a.updated),
    );
  const chosen = items.filter((r) => r.bulk && ids.includes(r.id));
  const group = chosen[0];
  const categories = new Map(
    rows
      .filter((r) => r.request || notifications || scope === "All activity")
      .map((r) => [r.kind, r.title]),
  );
  async function mark(id: string) {
    fail("");
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          actor: session?.userId,
          term: session?.activeTerm.id,
        }),
      });
      if (res.status === 401) return window.location.replace("/login");
      if (!res.ok) throw Error();
      update((prev) => [...prev, id]);
      window.dispatchEvent(new CustomEvent("campus-read", { detail: id }));
    } catch {
      fail("Unable to mark as read. Refresh and try again.");
    }
  }
  const { records, read: noticeRead, mark: markNotice } = useDemo();
  const notices =
    notifications && records && !kind && priority === "Any priority"
      ? records.notices.flatMap((notice, i) =>
          notice.join(" ").toLowerCase().includes(query.trim().toLowerCase()) &&
          (scope !== "Unread" || !noticeRead.includes(i))
            ? [{ notice, i }]
            : [],
        )
      : [];
  const imports =
    (!notifications &&
      records &&
      [
        "All requests",
        "Pending",
        "Completed",
        "Submitted by me",
        "All activity",
      ].includes(scope) &&
      !kind &&
      priority === "Any priority" &&
      records.imported.filter(
        (r) =>
          (scope === "Pending"
            ? ["Pending", "Submitted"].includes(r.status)
            : scope === "Completed"
              ? r.status === "Approved"
              : true) &&
          r.name.toLowerCase().includes(query.trim().toLowerCase()),
      )) ||
    [];
  return (
    <div className="p-4 sm:p-5 space-y-4">
      <Heading
        title={
          notifications
            ? "Record updates"
            : student
              ? "My requests"
              : "Inbox & Approvals"
        }
      >
        {!notifications &&
          (session?.branch === "warden" ||
            requests.some((r) => r.kind === "outpass" && r.action)) && (
            <button
              className="btn border text-sys-accent"
              aria-pressed={kind === "outpass"}
              onClick={() => {
                filter(kind === "outpass" ? "" : "outpass");
                set("All requests");
                search("");
                choose("Any priority");
                select([]);
              }}
            >
              {kind === "outpass" ? "All requests" : "Outing requests"} ·{" "}
              {
                requests.filter(
                  (r) => kind === "outpass" || r.kind === "outpass",
                ).length
              }
            </button>
          )}
        {student && (
          <Link
            className="btn primary"
            href={
              notifications
                ? "/engagement/notices?filter=all"
                : "/engagement?tab=support"
            }
          >
            {notifications ? "Official notices" : "New support request"}
          </Link>
        )}
      </Heading>
      {!notifications && (
        <>
          <div className="grid grid-cols-3 divide-x py-3 border-y">
            {summaries.map(([name, view, total]) => (
              <button
                key={name}
                className="flex-col items-start justify-between whitespace-normal text-left px-2 sm:px-4 hover:bg-sys-hover aria-pressed:text-sys-accent"
                aria-pressed={scope === view}
                onClick={() => {
                  set(view);
                  filter("");
                  choose("Any priority");
                  search("");
                  select([]);
                }}
              >
                <span className="block text-xs text-sys-secondary">{name}</span>
                <span className="text-lg font-medium">{total}</span>
              </button>
            ))}
          </div>
          {!student && (
            <div className="flex gap-2 flex-wrap">
              {["Assigned", "All requests", "Submitted by me", "Completed"].map(
                (view) => (
                  <button
                    key={view}
                    className={
                      "btn " +
                      (scope === view ? "bg-sys-active" : "text-sys-secondary")
                    }
                    aria-pressed={scope === view}
                    onClick={() => {
                      set(view);
                      filter("");
                      select([]);
                    }}
                  >
                    {view === "Assigned" ? "Assigned to me" : view}
                  </button>
                ),
              )}
            </div>
          )}
        </>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <input
          className="field max-w-52"
          type="search"
          aria-label="Search activity"
          placeholder="Search activity…"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {!notifications && (
          <Filter
            values={options}
            label="View"
            value={scope}
            set={(v) => {
              set(v);
              filter("");
            }}
          />
        )}{" "}
        <details className="relative">
          <summary className="btn cursor-pointer border">
            Filters ·{" "}
            {Number(!!kind) +
              Number(priority !== "Any priority") +
              Number(order !== "Recently updated")}
          </summary>
          <div className="flex flex-wrap gap-2 py-2">
            <select
              className="btn border bg-sys-panel max-w-full"
              aria-label="Category"
              value={kind}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All categories</option>
              {[...categories].map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <Filter
              values={["Any priority", "High", "Normal", "Low"]}
              label="Priority"
              value={priority}
              set={choose}
            />
            {!notifications && (
              <Filter
                label="Sort requests"
                values={["Recently updated", "Earliest deadline", "Priority"]}
                value={order}
                set={sort}
              />
            )}
          </div>
        </details>
        {kind && (
          <button className="btn text-sys-accent" onClick={() => filter("")}>
            {categories.get(kind) ?? (kind === "staffLeave" ? "Leave" : kind)} ×
          </button>
        )}
        <button
          className="btn"
          onClick={() => {
            search("");
            filter("");
            choose("Any priority");
            set(options[0]);
            select([]);
            sort("Recently updated");
          }}
        >
          Clear filters
        </button>
      </div>
      {!notifications && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-xs text-sys-secondary" role="status">
            {items.length} workflow records
          </span>
          {items.length > 0 && (
            <a
              className="btn text-sys-accent ml-auto"
              download="requests.json"
              href={
                "data:application/json;charset=utf-8," +
                encodeURIComponent(
                  JSON.stringify(
                    items.map(
                      ({
                        id,
                        title,
                        department,
                        submitted,
                        due,
                        priority,
                        status,
                        outcome,
                        needsReply,
                        reassigned,
                      }) => ({
                        id,
                        title,
                        department,
                        submitted,
                        due,
                        priority,
                        status,
                        outcome,
                        needsReply,
                        reassigned,
                      }),
                    ),
                    null,
                    2,
                  ),
                )
              }
            >
              Export {items.length} workflow records
            </a>
          )}
        </div>
      )}
      {!notifications && group && (
        <form
          className="space-y-2 bg-sys-surface rounded-md p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send({
              decisions: chosen.map(({ id, revision }) => ({ id, revision })),
              action: group.action,
              kind: group.kind,
              value: new FormData(e.currentTarget).get("reason"),
            });
          }}
        >
          <p>
            {chosen.length} selected · {group.title}
          </p>
          {chosen.length > 1 ? (
            <>
              <label>
                Decision reason
                <input
                  className="field"
                  name="reason"
                  maxLength={2000}
                  required
                />
              </label>
              <button className="btn primary" disabled={busy}>
                Confirm · {group.action} ({chosen.length})
              </button>
            </>
          ) : (
            <p>Select another compatible request to approve together.</p>
          )}
          <button type="button" className="btn" onClick={() => select([])}>
            Clear selection
          </button>
          {submissionError && <p role="alert">{submissionError}</p>}
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {notifications && (
        <div className="flex gap-2 flex-wrap">
          {["Updates", "Unread"].map((view) => (
            <button
              key={view}
              className="btn border aria-pressed:bg-sys-accent-tint aria-pressed:text-sys-accent"
              aria-pressed={scope === view}
              onClick={() => {
                set(view);
                expand(12);
              }}
            >
              {view}
            </button>
          ))}
          <span className="self-center ml-auto text-xs text-sys-secondary">
            {items.length + notices.length} updates
          </span>
        </div>
      )}
      {notifications && records?.announcement && (
        <p className="break-words">{records.announcement}</p>
      )}
      {imports.length > 0 && (
        <h3>
          Imported history · {imports.length} · excluded from workflow export
        </h3>
      )}
      {imports.map((r, i) => (
        <Link
          key={i}
          className="dashboard-row"
          href={
            "/engagement?tab=" + (r.kind === "document" ? "documents" : "leave")
          }
        >
          <span className="dashboard-title">
            {r.name} · {r.date}
          </span>
          Imported · {r.status}
        </Link>
      ))}
      {!!notices.length && (
        <section>
          <h3 className="px-4 py-2 bg-sys-surface">
            Official notices · {notices.length}
          </h3>
          {notices
            .slice(0, limit)
            .map(({ notice: [name, office, date], i }) => (
              <div key={i} className="flex items-center border-b">
                <Megaphone
                  size={17}
                  className={
                    noticeRead.includes(i)
                      ? "ml-3 text-sys-muted"
                      : "ml-3 text-sys-accent"
                  }
                />
                <Link
                  href={"/engagement/notices?filter=all&notice=" + i}
                  className="min-w-0 flex-1 px-3 py-3 hover:bg-sys-hover"
                >
                  <span className="block truncate">{name}</span>
                  <span className="text-xs text-sys-secondary">
                    {office} · {date}
                  </span>
                </Link>
                {!noticeRead.includes(i) && (
                  <button
                    className="btn text-xs text-sys-accent"
                    aria-label={"Mark read: " + name}
                    onClick={() => markNotice(i)}
                  >
                    <CheckCheck size={16} />
                    <span className="hidden sm:inline">Mark read</span>
                  </button>
                )}
              </div>
            ))}
        </section>
      )}
      {!items.length && !notices.length && (
        <Empty>
          {query || kind || priority !== "Any priority" ? (
            <>
              {kind === "staffLeave"
                ? "No leave requests"
                : "No matching records"}{" "}
              ·{" "}
              <button
                className="btn text-sys-accent"
                onClick={() => {
                  filter("");
                  search("");
                  choose("Any priority");
                  set(options[0]);
                }}
              >
                Clear filters
              </button>
            </>
          ) : notifications ? (
            "You’re up to date"
          ) : scope === "Assigned" ? (
            "Nothing assigned"
          ) : (
            "No workflow records in this view."
          )}
        </Empty>
      )}
      {Object.entries(
        Object.groupBy(notifications ? items.slice(0, limit) : items, (r) =>
          notifications
            ? r.updated.slice(0, 10)
            : r.action
              ? "Assigned to me"
              : r.status,
        ),
      ).map(([heading, list]) => (
        <section key={heading}>
          <h3 className="px-4 py-2 bg-sys-surface">
            {heading} · {list?.length}
          </h3>
          {list?.map((r) => (
            <div key={r.id} className="flex items-center border-b">
              {notifications && (
                <span
                  className={
                    "ml-2 p-2 rounded-lg " +
                    (read.includes(key(r))
                      ? "text-sys-muted"
                      : "bg-sys-accent-tint text-sys-accent")
                  }
                >
                  {r.domain === "finance" ? (
                    <Wallet size={16} />
                  ) : r.kind === "attendance" ? (
                    <CalendarCheck size={16} />
                  ) : (
                    <Bell size={16} />
                  )}
                </span>
              )}
              {!notifications && r.bulk && (
                <input
                  className="ml-3"
                  type="checkbox"
                  aria-label={"Select " + r.title + " " + r.id}
                  disabled={
                    !!group &&
                    (group.kind !== r.kind || group.action !== r.action)
                  }
                  checked={ids.includes(r.id)}
                  onChange={(e) =>
                    select(
                      e.target.checked
                        ? [...chosen.map((c) => c.id), r.id]
                        : chosen.filter((c) => c.id !== r.id).map((c) => c.id),
                    )
                  }
                />
              )}
              <button
                data-row={r.id}
                className="min-w-0 flex-1 flex gap-2 items-center text-left px-3 py-3 hover:bg-sys-hover"
                onClick={() =>
                  router.push(
                    (notifications ? "/notifications" : "/inbox") +
                      "?id=" +
                      r.id,
                    { scroll: false },
                  )
                }
              >
                <span className="min-w-0 flex-1">
                  <span
                    className={
                      "block truncate " +
                      (notifications && !read.includes(key(r))
                        ? "font-semibold"
                        : "")
                    }
                  >
                    {notifications && r.kind === "attendance"
                      ? "Attendance · " + r.value
                      : r.title}
                  </span>
                  <span className="block truncate text-xs text-sys-secondary">
                    {[
                      !notifications && r.id.slice(0, 8),
                      !student && r.requester,
                      r.label !== r.title && r.label,
                      !student &&
                        r.action &&
                        ["marks", "examMark"].includes(r.kind) &&
                        (r.value === "Absent"
                          ? r.value
                          : r.value + " / " + r.maxMarks),
                      !notifications && r.updated.slice(0, 10),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {!notifications && (
                  <span className="hidden sm:inline text-xs text-sys-secondary">
                    {r.department} · {r.priority} priority
                  </span>
                )}
                {r.due && (
                  <span className="text-xs whitespace-normal max-w-20">
                    {r.overdue ? "Overdue" : "Due"} · {r.due}
                  </span>
                )}
                {(!notifications ||
                  r.status !== "Completed" ||
                  r.action ||
                  r.kind === "loan") && (
                  <span className="text-xs max-w-[32%] whitespace-normal">
                    {r.kind === "loan" &&
                    r.status === "Completed" &&
                    !r.released
                      ? "Return by " + r.date
                      : r.needsReply
                        ? "Changes requested"
                        : (r.action ?? r.status)}
                  </span>
                )}
                <ChevronRight size={14} />
              </button>
              {notifications && !read.includes(key(r)) && (
                <button
                  className="btn text-xs text-sys-accent"
                  aria-label={"Mark read: " + r.title}
                  onClick={() => mark(key(r))}
                >
                  <CheckCheck size={16} />
                  <span className="hidden sm:inline">Mark read</span>
                </button>
              )}
            </div>
          ))}
        </section>
      ))}
      {notifications && Math.max(items.length, notices.length) > limit && (
        <button className="btn border" onClick={() => expand(limit + 12)}>
          Show more updates
        </button>
      )}
      {q.has("id") && !selected && (
        <p role="alert">This record is unavailable in your current scope.</p>
      )}
      {selected && (
        <Review
          key={selected.id}
          row={selected}
          close={() =>
            router.replace(notifications ? "/notifications" : "/inbox", {
              scroll: false,
            })
          }
        />
      )}
    </div>
  );
}
