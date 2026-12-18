"use client";
import { Events } from "./Events";
import { docs } from "./documents";
import { useSubmission } from "@/components/shell/Operations";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import { Empty, Grid, Heading, Panel, Pill, useDemo } from "./ui";
import { useRecords } from "./ui";
import { money, tabs } from "./data";

export default function Engagement() {
  const q = useSearchParams(),
    router = useRouter(),
    action = q.get("new");
  const i = usePathname().endsWith("notices")
    ? 2
    : q.get("tab") === "support"
      ? 3
      : q.get("tab") === "leave"
        ? 1
        : 0;
  const url = tabs.engagement[i][1],
    close = () => router.replace(url);
  const leave = i === 1,
    show = leave
      ? action === "leave"
      : i === 0 && (action === "document" || action === "bonafide");
  if (i === 0 && !q.has("tab") && !action)
    return (
      <Panel domain="engagement" index={-1}>
        <div className="flex gap-2 px-4 pt-4 flex-wrap">
          <Link
            className="btn border text-sys-accent"
            href="/engagement?new=document"
          >
            Request a document
          </Link>
          <Link
            className="btn border text-sys-accent"
            href="/engagement?tab=leave&new=leave"
          >
            Apply for leave
          </Link>
          <Link className="btn border text-sys-accent" href="/campus">
            Campus services
          </Link>
        </div>
        <Events />
      </Panel>
    );
  if (i === 2)
    return (
      <Panel domain="engagement" index={2}>
        <Announcements />
      </Panel>
    );
  return (
    <Panel domain="engagement" index={i}>
      {i === 3 ? (
        <Support />
      ) : (
        <>
          <Heading
            title={leave ? "Leave applications" : "Office document requests"}
          >
            <Link
              className="btn primary"
              href={leave ? url + "&new=leave" : url + "&new=document"}
            >
              {leave ? "Apply Leave" : "New Request"}
            </Link>
          </Heading>
          {leave && (
            <p className="text-sys-secondary">
              Leave approval and attendance adjustments are recorded separately.
            </p>
          )}
          {leave ? <LeaveHistory /> : <Documents />}
          {show && (
            <InspectorDrawer
              title={leave ? "Apply Leave" : "New document request"}
              close={close}
            >
              {leave ? (
                <Leave />
              ) : (
                <DocumentForm bonafide={action === "bonafide"} />
              )}
            </InspectorDrawer>
          )}
        </>
      )}
    </Panel>
  );
}
function Announcements() {
  const { read, mark } = useDemo(),
    router = useRouter(),
    all = useSearchParams().get("filter") === "all",
    [query, search] = useState("");
  const { notices } = useRecords();
  const notice = useSearchParams().get("notice");
  const rows = notices
    .map(([name, office, date, body], id) => ({ name, office, date, body, id }))
    .filter(
      (r) =>
        (all || !read.includes(r.id)) &&
        (r.name + r.office + r.body)
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
  return (
    <>
      <Heading title="Official notices">
        <div className="flex gap-2">
          <button
            className={"btn " + (!all ? "bg-sys-active" : "")}
            aria-pressed={!all}
            onClick={() => router.replace("/engagement/notices")}
          >
            Unread
          </button>
          <button
            className={"btn " + (all ? "bg-sys-active" : "")}
            aria-pressed={all}
            onClick={() => router.replace("/engagement/notices?filter=all")}
          >
            All
          </button>
        </div>
        <input
          className="field max-w-60"
          type="search"
          aria-label="Search announcements"
          placeholder="Search announcements…"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </Heading>
      <div>
        {rows.length ? (
          rows.map(({ name, office, date, body, id }) => (
            <details
              open={notice === String(id)}
              key={id}
              className="border-b border-[var(--sys-row-line)]"
            >
              <summary data-row={id} className="feed cursor-pointer">
                <span className="font-medium flex-1">{name}</span>
                {!read.includes(id) && <Pill label="Unread" tone="info" />}
                <span className="text-xs text-sys-muted">
                  {office} · {date}
                </span>
              </summary>
              <p className="p-3">{body}</p>
              <Link
                className="btn text-sys-accent mb-3"
                href={
                  office === "Examinations"
                    ? "/exams?tab=timetable"
                    : office === "Finance"
                      ? "/finance"
                      : "/academics?tab=schedule"
                }
              >
                {office === "Finance" ? "Fee ledger" : "View schedule"}
              </Link>
              {!read.includes(id) && (
                <button className="btn mb-3 border" onClick={() => mark(id)}>
                  Mark as read
                </button>
              )}
            </details>
          ))
        ) : (
          <Empty>No matching announcements</Empty>
        )}
      </div>
    </>
  );
}
function Documents() {
  const { certificates } = useRecords();
  const { requests } = useDemo();
  return (
    <Grid
      heads={[
        "Requested",
        "Document",
        "Fee",
        "Current stage",
        "Next action",
        "History",
      ]}
      rows={requests
        .filter((r) => r.kind === "document")
        .map((r) => {
          const issued = certificates.find((c) => c.request === r.id);
          const [auth, sanction, payment] = r.checks ?? [];
          const stage = issued
            ? "Released"
            : r.status === "Rejected"
              ? "Rejected"
              : auth !== "Approved"
                ? "Awaiting authentication"
                : sanction !== "Approved"
                  ? "Awaiting sanction"
                  : payment === "Pending"
                    ? "Payment pending"
                    : r.status;
          return [
            r.date,
            r.name,
            money(r.amount ?? null),
            stage,
            issued ? (
              <Link
                key="file"
                className="text-sys-accent"
                href={"/print/certificate/" + issued.id}
              >
                View certificate
              </Link>
            ) : r.id ? (
              <Link
                key="track"
                className="text-sys-accent"
                href={"/inbox?id=" + r.id}
              >
                Track request
              </Link>
            ) : (
              "Await office review"
            ),
            <details key="steps">
              <summary className="cursor-pointer">View steps</summary>
              {["Authentication", "Sanction", "Payment", "Download"].map(
                (label, i) => (
                  <p key={label}>
                    {label} · {r.checks?.[i] ?? "Unknown"}
                  </p>
                ),
              )}
            </details>,
          ];
        })}
    />
  );
}

function Submit({ text, busy }: { text: string; busy: boolean }) {
  const { demo } = useRecords();
  return (
    <>
      {demo && (
        <p className="text-xs text-sys-muted">
          Shared demo. Use synthetic details only.
        </p>
      )}
      <button type="submit" disabled={busy} className="btn primary">
        {text}
      </button>
    </>
  );
}
function DocumentForm({ bonafide }: { bonafide: boolean }) {
  const [type, set] = useState(bonafide ? "0" : ""),
    { send, busy, error, owner } = useSubmission();
  const { demo } = useRecords();
  const doc = type === "" ? null : docs[+type];
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!doc) return;
        const f = new FormData(e.currentTarget);
        void send(
          {
            kind: "document",
            target: owner,
            value: [
              doc[0],
              f.get("template"),
              f.get("description"),
              f.get("reason"),
            ].join("\n"),
          },
          "/engagement?tab=documents",
        );
      }}
    >
      <label>
        Document type
        <select
          className="field"
          required
          value={type}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">Choose a document</option>
          {docs.map(([name], i) => (
            <option value={i} key={name}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {doc && (
        <div className="space-y-4" key={type}>
          <label>
            Template *
            <select name="template" className="field" required defaultValue="">
              <option value="">Select template</option>
              {doc[1].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <div className="flex justify-between bg-sys-surface rounded-lg p-3">
            Payable amount{" "}
            <strong className="tabular-nums">
              {money(demo ? doc[2] : null)}
            </strong>
          </div>
          <label>
            Description
            <textarea
              className="field"
              name="description"
              defaultValue={doc[3]}
            />
          </label>
          <label>
            Reason *<textarea name="reason" className="field" required />
          </label>
          {error && <p role="alert">{error}</p>}
          <Submit busy={busy} text="Send request" />
        </div>
      )}
    </form>
  );
}
function LeaveHistory() {
  const { requests } = useDemo();
  return (
    <Grid
      heads={["Applied", "Leave against", "Period", "Status", "Audit history"]}
      rows={requests
        .filter((r) => r.kind === "leave")
        .map((r) => [
          r.date,
          r.name,
          r.period,
          <Pill key="status" label={r.status} />,
          <details key="audit">
            <summary className="cursor-pointer" data-row="audit">
              View history
            </summary>
            {r.audit?.map((a) => (
              <p key={a} className="py-1 text-sys-secondary">
                {a}
              </p>
            ))}
          </details>,
        ])}
    />
  );
}
function Leave() {
  const { send, busy, error, owner, term } = useSubmission(),
    [start, set] = useState(""),
    [end, until] = useState(""),
    [kind, choose] = useState("Medical leave");
  const { holidays, batchDates } = useRecords();
  const dates = holidays.filter((h) => h >= start && h <= (end || start));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void send(
          {
            kind: "leave",
            target: owner,
            value: [
              kind,
              start + " – " + end,
              new FormData(e.currentTarget).get("reason"),
            ].join("\n"),
          },
          "/engagement?tab=leave",
        );
      }}
    >
      <label>
        Leave against
        <select
          className="field"
          value={kind}
          onChange={(e) => choose(e.target.value)}
        >
          {["Medical leave", "Special leave", "Institute activity"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <label>
          Start date
          <input
            type="date"
            className="field min-w-0"
            required
            min={term?.startsOn}
            max={term?.endsOn}
            value={start}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label>
          End date
          <input
            type="date"
            className="field min-w-0"
            required
            min={start || term?.startsOn}
            max={term?.endsOn}
            value={end}
            onChange={(e) => until(e.target.value)}
          />
        </label>
      </div>
      <div className="bg-sys-surface p-3 rounded-lg text-xs text-sys-secondary">
        <p>Batch dates · {batchDates}</p>
        {start && (
          <p aria-live="polite">
            {dates.length
              ? "Holidays in range · " + dates.join(", ")
              : "No listed holidays in this range."}
          </p>
        )}
        <p>Leave requests do not change attendance counts.</p>
      </div>
      <label>
        Reason
        <textarea name="reason" required className="field" rows={4} />
      </label>

      {error && <p role="alert">{error}</p>}
      <Submit busy={busy} text="Submit application" />
    </form>
  );
}
function Support() {
  const params = useSearchParams();
  const initial = params.get("category") ?? "";
  const [ref, reference] = useState(params.get("reference") ?? "");
  const { send, busy, error, owner } = useSubmission(),
    { requests } = useDemo(),
    [category, set] = useState(
      ["Attendance", "Examination", "Finance", "Leave"].includes(initial)
        ? initial
        : "Attendance",
    ),
    [priority, change] = useState("Normal");
  const submissions = requests.filter((r) => r.kind === "support");
  return (
    <>
      <Heading title="Support submission" />
      <form
        className="max-w-xl space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void send(
            {
              kind: category,
              priority,
              target: owner,
              value: [
                category + " · " + priority,
                f.get("subject"),
                ...(ref ? ["Reference · " + ref] : []),
                f.get("body"),
              ].join("\n"),
            },
            (id) => "/inbox?id=" + encodeURIComponent(id),
          );
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <label>
            Category
            <select
              className="field"
              value={category}
              onChange={(e) => set(e.target.value)}
            >
              {["Attendance", "Examination", "Finance", "Leave"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select
              className="field"
              value={priority}
              onChange={(e) => change(e.target.value)}
            >
              {["Low", "Normal", "High"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Subject
          <input
            name="subject"
            defaultValue={params.get("source") ?? ""}
            required
            className="field"
          />
        </label>
        <label>
          Record reference (optional)
          <input
            value={ref}
            onChange={(e) => reference(e.target.value)}
            className="field"
          />
        </label>
        {ref && (
          <p className="text-xs text-sys-secondary">
            Included with your message · {ref}
          </p>
        )}
        <label>
          Description
          <textarea name="body" className="field" required rows={5} />
        </label>
        {error && <p role="alert">{error}</p>}
        <Submit busy={busy} text="Submit support request" />
      </form>
      <div role="status">
        {submissions.length > 0 && (
          <Grid
            heads={["Category · Priority", "Status"]}
            rows={submissions.map((r) => [
              r.name,
              <Pill key="status" label={r.status} />,
            ])}
          />
        )}
      </div>
    </>
  );
}
