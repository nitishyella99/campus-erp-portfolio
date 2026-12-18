"use client";
import { validScore } from "@/lib/mark-scheme";
import { useState, useEffect, useRef } from "react";
import type { Workspace } from "@/services/work";
import { Check, X } from "lucide-react";
import { useSubmission } from "./Operations";
import { AttendanceTable, type AttendanceSession } from "./AttendanceTable";
type Form = Workspace["forms"][number];
type Props = {
  form: Form;
  expanded?: boolean;
  session?: AttendanceSession["session"];
  students?: AttendanceSession["students"];
  date?: string;
  records?: Workspace["rows"];
};
export function EntryGrid({
  form,
  expanded,
  date = "",
  records = [],
  session,
  students,
}: Props) {
  const { term, owner } = useSubmission();
  const batches = Array.from(new Set(form.list.map((t) => t.batch)));
  const [batch, pick] = useState(batches[0]);
  const [when, setDate] = useState(form.dated ? date : "");
  const dateKey = ["attendance-date", owner, term?.id, batch].join("/");
  useEffect(() => {
    if (date || !form.dated) return;
    const frame = requestAnimationFrame(() => {
      try {
        setDate(sessionStorage.getItem(dateKey) ?? "");
      } catch {}
    });
    return () => cancelAnimationFrame(frame);
  }, [dateKey, date, form.dated]);
  const roster = form.list.filter((t) => t.batch === batch);
  const recorded = new Set(
    records
      .filter(
        (r) =>
          r.courseBatch === batch &&
          r.date === when &&
          (!session ||
            !r.sessionSlot ||
            r.sessionSlot === session.time + " · " + session.room) &&
          (r.kind === "attendance" || r.kind === "correction") &&
          !["Rejected", "Withdrawn"].includes(r.status),
      )
      .map((r) => r.studentId),
  );
  const list = form.dated
    ? roster.filter((t) => !recorded.has(t.owner))
    : roster;
  const id = [
    "sheet",
    owner,
    term?.id,
    batch,
    form.kind,
    when,
    session?.time,
    session?.room,
  ].join("/");
  if (session && students && date)
    return list.length ? (
      <Sheet
        attendance={{ session, students, records }}
        key={id}
        id={id}
        form={{ ...form, list }}
        date={when}
      />
    ) : (
      <p>Attendance or corrections already recorded.</p>
    );
  return (
    <details open={expanded} className="py-2 faculty">
      <summary className="cursor-pointer font-medium">
        Bulk entry · {form.title}
      </summary>
      <div className="flex gap-3 flex-wrap py-3">
        {batches.length > 1 && (
          <label>
            Course
            <select
              className="field"
              value={batch}
              onChange={(e) => {
                setDate(date);
                pick(e.target.value);
              }}
            >
              {batches.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </label>
        )}
        {form.dated && (
          <label>
            Session date
            <input
              className="field"
              type="date"
              min={term?.startsOn}
              max={term?.endsOn}
              value={when}
              onChange={(e) => {
                setDate(e.target.value);
                try {
                  sessionStorage.setItem(dateKey, e.target.value);
                } catch {}
              }}
            />
          </label>
        )}
      </div>
      {form.dated &&
      (!when || !term || when < term.startsOn || when > term.endsOn) ? (
        <p>
          Select the session date within the active term to load {roster.length}{" "}
          open student {roster.length === 1 ? "record" : "records"}.
        </p>
      ) : list.length ? (
        <Sheet key={id} id={id} form={{ ...form, list }} date={when} />
      ) : (
        <p>
          All open rows already have attendance or a correction for this date.
        </p>
      )}
    </details>
  );
}
function Sheet({
  form,
  date,
  id,
  attendance,
}: {
  attendance?: AttendanceSession;
  form: Form;
  date: string;
  id: string;
}) {
  const { send, error, busy } = useSubmission();
  const sessionSlot =
    attendance && attendance.session.time + " · " + attendance.session.room;
  const [values, set] = useState<Record<string, string>>({});
  const [status, report] = useState("Loading draft…"),
    [ready, enable] = useState(false),
    [query, search] = useState(""),
    [review, confirm] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const draft = sessionStorage.getItem(id);
        if (draft) set(JSON.parse(draft));
        report(
          draft
            ? "Draft restored in this tab."
            : "Drafts autosave in this tab.",
        );
      } catch {
        report("Draft storage unavailable.");
      }
      enable(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [id]);
  function update(next: Record<string, string>) {
    set(next);
    confirm(false);
    try {
      sessionStorage.setItem(id, JSON.stringify(next));
      report("Draft saved in this tab.");
    } catch {
      report("Draft could not be saved in this tab.");
    }
  }
  const selected = form.list
    .map((t) => ({ target: t.id, value: values[t.id] }))
    .filter((r) => r.value);
  const batch = review ? selected.slice(0, 200) : selected;
  const reviewing = new Set(batch.map((r) => r.target));
  const present = batch.filter((r) => r.value === "Present").length;
  const max = form.max ?? 20;
  const valid = (v: string) =>
    form.options ? form.options.includes(v) : validScore(v, max);
  const visible = form.list.filter((t) =>
    review
      ? reviewing.has(t.id)
      : t.label.toLowerCase().includes(query.toLowerCase().trim()),
  );
  const unmarked = visible.filter((t) => !values[t.id]);
  function paste(raw: string) {
    const next = { ...values },
      seen = new Set<string>();
    const byId = new Map(form.list.map((t) => [t.owner, t.id]));
    for (const line of raw.trim().split(/\r?\n/)) {
      const [student, value, ...rest] = line
        .split(/[,\t]/)
        .map((x) => x.trim());
      const target = byId.get(student);
      if (!target || seen.has(target) || !valid(value) || rest.length)
        return report(
          "Import cancelled. Use unique student IDs and marks from 0 to " +
            max +
            " or Absent, without a header.",
        );
      seen.add(target);
      next[target] = value;
    }
    update(next);
  }
  const draftActions = (
    <>
      <button
        className="btn primary"
        disabled={!batch.length}
        onClick={() => {
          if (batch.some((r) => !valid(r.value)))
            return report(
              "Check all marks. Enter whole numbers from 0 to " +
                max +
                " or Absent.",
            );
          if (batch.length > 200) {
            try {
              sessionStorage.setItem(id, JSON.stringify(values));
            } catch {
              return report(
                "Draft storage unavailable. Select at most 200 entries.",
              );
            }
          }
          confirm(true);
          grid.current?.scrollTo(0, 0);
        }}
      >
        Review entries
      </button>
      <button className="btn" onClick={() => update(values)}>
        Save draft
      </button>
      <button
        className="btn"
        onClick={() => {
          if (window.confirm("Discard this draft?")) update({});
        }}
      >
        Discard draft
      </button>
    </>
  );
  const controls = !review && (
    <div
      className={
        attendance
          ? "flex flex-wrap items-center gap-2"
          : "flex flex-wrap items-end gap-2"
      }
    >
      <label>
        <span className={attendance ? "sr-only" : ""}>Find student</span>
        <input
          type="search"
          placeholder={attendance ? "Find student…" : undefined}
          className="field"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {form.options ? (
        <button
          className="btn border"
          disabled={!unmarked.length}
          onClick={() =>
            update({
              ...values,
              ...Object.fromEntries(unmarked.map((t) => [t.id, "Present"])),
            })
          }
        >
          {query.trim()
            ? "Mark matching unmarked present"
            : batch.length
              ? "Mark remaining present"
              : "Mark all present"}{" "}
          ({unmarked.length})
        </button>
      ) : (
        <label>
          Paste student ID and mark columns from CSV or Excel
          <input
            className="field"
            placeholder="Student ID,mark"
            onPaste={(e) => {
              e.preventDefault();
              paste(e.clipboardData.getData("text"));
            }}
            readOnly
          />
        </label>
      )}
      {attendance && (
        <div className="ml-auto flex flex-wrap items-center justify-end gap-1 sm:gap-2">
          {draftActions}
        </div>
      )}
    </div>
  );
  return (
    <fieldset className="space-y-3 min-w-0" disabled={busy || !ready}>
      {!attendance && controls}
      {attendance ? (
        <AttendanceTable
          {...attendance}
          targets={form.list}
          values={values}
          update={update}
          controls={controls}
          query={query}
          review={review}
          reviewing={reviewing}
        />
      ) : (
        <div
          className="max-h-96 overflow-auto"
          ref={grid}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || review || form.options) return;
            e.preventDefault();
            const inputs = Array.from(
              grid.current!.querySelectorAll<HTMLElement>("input,select"),
            );
            inputs[
              inputs.indexOf(e.target as HTMLElement) + (e.shiftKey ? -1 : 1)
            ]?.focus();
          }}
        >
          {visible.map((t) => (
            <div
              key={t.id}
              className="flex flex-wrap gap-2 items-center border-t py-2 justify-between"
            >
              <span className="break-words min-w-0">
                {t.label}
                {t.attendance && t.attendance.recorded > 0 && (
                  <span className="block text-xs text-sys-secondary">
                    {t.attendance.attended} / {t.attendance.recorded} attended
                    {t.attendance.attended * 100 <
                      t.attendance.reference * t.attendance.recorded &&
                      " · Below " + t.attendance.reference + "%"}
                  </span>
                )}
              </span>
              {review ? (
                <strong>{values[t.id]}</strong>
              ) : form.options ? (
                <div
                  className="inline-flex flex-wrap gap-1 rounded-lg border p-1"
                  role="group"
                  aria-label={t.label}
                >
                  {["", ...form.options].map((o) => (
                    <button
                      key={o}
                      aria-label={(o || "Skip") + " · " + t.label}
                      type="button"
                      className={
                        "btn min-h-9 aria-pressed:bg-sys-active " +
                        (o === "Absent"
                          ? "aria-pressed:text-[var(--issue-orange)]"
                          : "aria-pressed:text-sys-accent")
                      }
                      aria-pressed={(values[t.id] ?? "") === o}
                      onClick={() => update({ ...values, [t.id]: o })}
                    >
                      {o === "Present" ? (
                        <Check size={14} />
                      ) : o === "Absent" ? (
                        <X size={14} />
                      ) : null}
                      {o || "Skip"}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="flex items-center gap-1 shrink-0">
                  <input
                    className="field max-w-24 min-h-10"
                    aria-label={t.label + " out of " + max}
                    inputMode="numeric"
                    placeholder={"/ " + max}
                    value={values[t.id] ?? ""}
                    aria-invalid={!!values[t.id] && !valid(values[t.id])}
                    onChange={(e) =>
                      update({ ...values, [t.id]: e.target.value })
                    }
                  />
                  <button
                    type="button"
                    className="btn border"
                    aria-label={"Absent · " + t.label}
                    aria-pressed={values[t.id] === "Absent"}
                    onClick={() =>
                      update({
                        ...values,
                        [t.id]: values[t.id] === "Absent" ? "" : "Absent",
                      })
                    }
                  >
                    Absent
                  </button>
                </span>
              )}
            </div>
          ))}
          {!visible.length && <p>No matching students.</p>}
        </div>
      )}
      <p role="status" className="text-sys-secondary">
        {status}
      </p>
      <div className="space-y-2">
        {selected.length > 200 && (
          <p role="status">
            Review and save the first 200 entries. Reopen this sheet in this tab
            to review the remaining {selected.length - 200} draft entries.
          </p>
        )}
        <div className="flex justify-between flex-wrap gap-2 text-xs">
          <span>
            {batch.length} of {form.list.length} selected
          </span>
          {form.options && (
            <span>
              {present} present ·{" "}
              {batch.filter((r) => r.value === "Absent").length} absent ·{" "}
              {
                batch.filter((r) => !["Present", "Absent"].includes(r.value))
                  .length
              }{" "}
              other
            </span>
          )}
        </div>
        <div
          aria-hidden="true"
          className="flex overflow-hidden h-1.5 rounded-full bg-sys-active"
        >
          <span
            className="bg-sys-accent"
            style={{
              width:
                (100 * (form.options ? present : batch.length)) /
                  form.list.length +
                "%",
            }}
          />
          {form.options && (
            <span
              className="bg-[var(--issue-orange)]"
              style={{
                width:
                  (100 * (batch.length - present)) / form.list.length + "%",
              }}
            />
          )}
        </div>
        <p className="text-xs text-sys-secondary">
          {batch.length < form.list.length && "Blank rows are skipped. "}
          {form.options
            ? "One entry per student and teaching period."
            : "Internal marks out of " +
              max +
              " require approval before publication."}
        </p>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="flex gap-2 flex-wrap">
        {review ? (
          <>
            <button className="btn border" onClick={() => confirm(false)}>
              Edit draft
            </button>
            <button
              className="btn primary"
              onClick={() =>
                void send(
                  { batch, kind: form.kind, date: date || null, sessionSlot },
                  undefined,
                  () => {
                    try {
                      if (selected.length <= 200) sessionStorage.removeItem(id);
                      else
                        sessionStorage.setItem(
                          id,
                          JSON.stringify(
                            Object.fromEntries(
                              selected
                                .slice(200)
                                .map((r) => [r.target, r.value]),
                            ),
                          ),
                        );
                    } catch {}
                  },
                )
              }
            >
              {busy
                ? "Saving…"
                : form.options
                  ? "Save attendance"
                  : "Submit for approval"}
            </button>
          </>
        ) : (
          !attendance && draftActions
        )}
      </div>
    </fieldset>
  );
}
