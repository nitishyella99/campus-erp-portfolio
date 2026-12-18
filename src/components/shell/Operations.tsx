"use client";
import { AssignmentFields, PdfInput } from "./AssignmentBrief";
import { StudentActions } from "@/student/StudentActions";
import { AffectedClasses } from "./TeachingLoad";
import { EntryGrid } from "./EntrySheet";
import { useRef, useState, type ReactNode } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useSession } from "@/context/SessionContext";
import type { Workspace } from "@/services/work";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import { Panel } from "@/student/ui";
import { tabs } from "@/student/data";
import { ChevronRight, Plus } from "lucide-react";
import styles from "./Operations.module.css";

export function useSubmission() {
  const { session } = useSession();
  const [busy, set] = useState(false),
    [error, msg] = useState("");
  async function send(
    data: Record<string, unknown>,
    url?: string | ((id: string) => string),
    onSaved?: () => void,
  ) {
    if (!session || busy) return;
    set(true);
    msg("");
    try {
      const { pdf, ...fields } = data;
      const payload = JSON.stringify({
        ...fields,
        actor: session.userId,
        term: session.activeTerm.id,
      });
      const files = (Array.isArray(pdf) ? pdf : [pdf]).filter(
        (f): f is File => f instanceof File && !!f.name,
      );
      const upload = files.length ? new FormData() : null;
      if (upload) {
        files.forEach((file) => upload.append("pdf", file));
        upload.set("payload", payload);
      }
      const response = await fetch("/api/work", {
        method: "POST",
        headers: upload ? undefined : { "Content-Type": "application/json" },
        body: upload ?? payload,
      });
      if (response.ok) {
        onSaved?.();
        window.location.replace(
          typeof url === "function"
            ? url((await response.json()).id)
            : (url ?? window.location.href),
        );
        return;
      }
      if (response.status === 401) {
        window.location.replace("/login");
        return;
      }
      if (response.status === 422) {
        msg((await response.json()).error);
        set(false);
        return;
      }
      msg(
        "Could not save. Check the date, your access and whether this record has already changed.",
      );
    } catch {
      msg("Could not connect. Check your connection and try again.");
    }
    set(false);
  }
  return {
    send,
    busy,
    error,
    owner: session?.userId + "/",
    term: session?.activeTerm,
  };
}
type Row = Workspace["rows"][number];
type Form = Workspace["forms"][number];
export function Create({
  form,
  close,
  initialTarget,
  returnTo,
}: {
  form: Form;
  close: () => void;
  initialTarget?: string;
  returnTo?: string;
}) {
  const { send, error, busy, term, owner } = useSubmission();
  const { session } = useSession();
  const target = useSearchParams().get("target");
  const [choice, pick] = useState(
    initialTarget ??
      (target
        ? form.list.some((t) => t.id === owner + target)
          ? owner + target
          : ""
        : ["examNotice", "feeNotice", "announcement"].includes(form.kind) &&
            form.list.length > 1
          ? "all"
          : form.list[0]?.id),
  );
  const broadcast =
    returnTo &&
    ["notice", "resource", "assignment", "progress"].includes(form.kind) &&
    form.list.length > 1 &&
    form.list.length <= 200;
  // Office notices are fanned out by the server to the whole audience.
  const everyone =
    ["examNotice", "feeNotice", "announcement"].includes(form.kind) &&
    form.list.length > 1;
  const all = (broadcast || everyone) && choice === "all";
  const current = all ? form.list[0] : form.list.find((t) => t.id === choice);
  const dates = form.kind === "correction" ? current?.absenceDates : undefined;
  const [preview, compose] = useState("");
  const [fileName, setFileName] = useState("");
  const offering = form.kind === "offer";
  const slot = form.kind === "schedule" || form.kind === "timetable";
  const duty = form.kind === "duty";
  const [feedback, report] = useState("");
  const request = useRef<AbortController | null>(null);
  function invalidate() {
    request.current?.abort();
    report("");
  }
  function slotText(data: FormData) {
    return (
      data.get("start") +
      " – " +
      data.get("end") +
      " · " +
      String(data.get("room")).trim()
    );
  }
  async function check(el: HTMLFormElement) {
    invalidate();
    if (!el.reportValidity()) return;
    const data = new FormData(el),
      controller = new AbortController();
    request.current = controller;
    report("Checking…");
    try {
      const r = await fetch("/api/work", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preview: true,
          kind: form.kind,
          target: data.get("target"),
          date: data.get("date"),
          value: slot ? slotText(data) : data.get("value"),
        }),
      });
      const result = await r.json();
      if (!controller.signal.aborted)
        report(
          result.available
            ? duty
              ? "No classes or invigilation duties recorded for this instructor on that date."
              : "No conflict found in the recorded schedule. This slot is checked again when saved."
            : result.error,
        );
    } catch {
      if (!controller.signal.aborted)
        report("Could not check the schedule. Try again.");
    }
  }
  return (
    <InspectorDrawer title={form.title} close={close}>
      <form
        onChange={slot || duty ? invalidate : undefined}
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const absence = dates?.[Number(data.get("absence"))];
          void send(
            {
              kind: form.kind,
              target: data.get("target"),
              amount: data.get("amount"),
              payment: data.get("payment"),
              coverage: data.get("coverage"),
              lesson: data.get("lesson"),
              rubric: data.get("rubric"),
              maxMarks: data.get("maxMarks"),
              batch:
                all && broadcast
                  ? form.list.map((t) => ({
                      target: t.id,
                      value: data.get("value"),
                    }))
                  : undefined,
              offer: offering
                ? {
                    name: data.get("name"),
                    code: data.get("code"),
                    batch: data.get("batch"),
                    instructor: data.get("instructor"),
                    credits: data.get("credits"),
                    ...(data.get("seats")
                      ? {
                          seats: Number(data.get("seats")),
                          registerBy: data.get("registerBy"),
                          prerequisite: data.get("prerequisite") || undefined,
                        }
                      : {}),
                    slot:
                      data.get("start") +
                      " – " +
                      data.get("end") +
                      " · " +
                      String(data.get("room")).trim(),
                  }
                : undefined,
              pdf: data.getAll("pdf"),
              instructions: data.get("instructions"),
              value: slot
                ? slotText(data)
                : fileName && !preview.trim()
                  ? fileName
                  : data.get("value"),
              priority: data.get("priority"),
              category: data.get("category"),
              date: absence?.date ?? data.get("date"),
              sessionSlot: absence?.slot,
            },
            returnTo ??
              (window.location.pathname.startsWith("/operations/")
                ? window.location.href
                : window.location.pathname + "?tab=work"),
          );
        }}
      >
        <label className="min-w-0 grid-cols-1">
          Applies to
          <select
            className={`field ${styles.target}`}
            name="target"
            value={choice}
            onChange={(e) => pick(e.target.value)}
            required
          >
            {!choice && <option value="">Select an available record</option>}
            {broadcast && (
              <option value="all">
                Entire course ({form.list.length} students)
              </option>
            )}
            {everyone && (
              <option value="all">All students ({form.list.length})</option>
            )}
            {form.list
              .filter(
                (t, i, list) =>
                  !t.section ||
                  t.id === choice ||
                  (!list.some(
                    (x) =>
                      x.id === choice &&
                      x.section === t.section &&
                      x.batch === t.batch,
                  ) &&
                    list.findIndex(
                      (x) => x.section === t.section && x.batch === t.batch,
                    ) === i),
              )
              .map((t) => {
                const parts = broadcast ? t.label.split(" · ") : [];
                const course = parts.slice(2).join(" · ");
                return (
                  <option
                    key={t.id}
                    value={t.id}
                    aria-label={t.label}
                    data-course={course || undefined}
                  >
                    {course ? parts.slice(0, 2).join(" · ") : t.label}
                  </option>
                );
              })}
          </select>
        </label>
        {current &&
          [
            "resource",
            "notice",
            "assignment",
            "examNotice",
            "feeNotice",
            "announcement",
            "marks",
            "timetable",
            "schedule",
            "duty",
          ].includes(form.kind) && (
            <details className="rounded-md border p-3">
              <summary className="cursor-pointer">
                Preview · {current.batch || current.branch} ·{" "}
                {all
                  ? form.list.length + " recipients"
                  : current.recipients && !duty
                    ? current.recipients + " recipients"
                    : "1 recipient"}
              </summary>
              <p className="mt-2">{all ? "Entire course" : current.label}</p>
              {preview && (
                <p className="whitespace-pre-wrap break-words mt-2">
                  {preview}
                </p>
              )}
              {form.dated && (
                <p>Confirm the selected date before submitting.</p>
              )}
            </details>
          )}
        {form.kind === "refund" && !session?.demo && (
          <label>
            Original payment
            <select name="payment" required className="field">
              {current?.payments?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {["concession", "refund"].includes(form.kind) && !session?.demo && (
          <label>
            Amount in INR
            <input
              name="amount"
              className="field"
              type="number"
              min={1}
              max={999999}
              required
            />
          </label>
        )}
        {form.kind === "grievance" && (
          <label>
            Confidential complaint category
            <select name="category" className="field" required defaultValue="">
              <option value="">Select category</option>
              {[
                "Safety",
                "Ragging",
                "Harassment",
                "Welfare",
                "Facilities",
                "Other",
              ].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )}
        {form.request && (
          <label>
            Priority
            <select name="priority" className="field" defaultValue="Normal">
              <option>Low</option>
              <option>Normal</option>
              <option>High</option>
            </select>
          </label>
        )}
        {dates ? (
          <label>
            Recorded absence
            <select
              className="field"
              name="absence"
              key={choice}
              required
              defaultValue={dates.length === 1 ? "0" : ""}
            >
              {dates.length > 1 && <option value="">Select date</option>}
              {dates.map(({ date, slot }, i) => (
                <option key={i} value={i}>
                  {[date, slot].filter(Boolean).join(" · ")}
                </option>
              ))}
            </select>
          </label>
        ) : current?.sittingDate ? (
          <input type="hidden" name="date" value={current.sittingDate} />
        ) : (
          form.dated && (
            <label>
              {form.kind === "assignment" ? "Due date" : "Date"}
              <input
                className="field tabular-nums"
                type="date"
                min={term?.startsOn}
                max={term?.endsOn}
                required
                name="date"
              />
            </label>
          )
        )}
        {offering && (
          <>
            <label>
              Subject name
              <input required name="name" className="field" maxLength={120} />
            </label>
            <label>
              Subject code
              <input
                required
                name="code"
                className="field"
                pattern="[A-Z0-9\-]{1,24}"
                placeholder="Uppercase letters, numbers or hyphens"
              />
            </label>
            <label>
              Batch ID
              <input
                required
                name="batch"
                className="field"
                pattern="[A-Z0-9\-]{1,24}"
                placeholder="Uppercase letters, numbers or hyphens"
              />
            </label>
            <label>
              Credits
              <input
                name="credits"
                className="field"
                type="number"
                min="0.01"
                step="0.01"
                required
              />
            </label>
            <label>
              Faculty
              <select
                className="field"
                name="instructor"
                required
                defaultValue=""
              >
                <option value="">Select instructor</option>
                {form.options?.map((o) => (
                  <option key={o} value={o}>
                    {form.staffNames[o] ? form.staffNames[o] + " · " + o : o}
                  </option>
                ))}
              </select>
            </label>
            {form.electiveCatalog && (
              <fieldset className="space-y-2">
                <legend>
                  Offer to the selected student’s branch and semester
                </legend>
                <p>
                  Leave seats empty for an individual offer. A shared elective
                  requires a deadline.
                </p>
                <label>
                  Seats
                  <input
                    name="seats"
                    type="number"
                    min={1}
                    max={9999}
                    className="field"
                  />
                </label>
                <label>
                  Registration closes
                  <input type="date" name="registerBy" className="field" />
                </label>
                <label>
                  Prerequisite course code, if any
                  <input
                    name="prerequisite"
                    pattern="[A-Z0-9\-]{1,24}"
                    className="field"
                  />
                </label>
              </fieldset>
            )}
            <label>
              Prerequisite and academic clearance evidence
              <textarea
                className="field"
                required
                name="value"
                maxLength={2000}
              />
            </label>
            <p>
              Offer one scheduled class to this student. They must confirm
              registration.
            </p>
          </>
        )}
        {slot || offering ? (
          <>
            <label>
              Start time
              <input name="start" type="time" required className="field" />
            </label>
            <label>
              End time
              <input name="end" type="time" required className="field" />
            </label>
            <label>
              Room or lab
              {form.halls.length ? (
                <select name="room" required className="field" defaultValue="">
                  <option disabled value="">
                    Choose an examination hall
                  </option>
                  {form.halls.map((h) => (
                    <option key={h.code} value={h.code}>
                      {h.code} · {h.capacity} seats
                    </option>
                  ))}
                </select>
              ) : (
                <input name="room" maxLength={100} required className="field" />
              )}
            </label>
          </>
        ) : (
          <label>
            {form.kind === "submission" && fileName
              ? "Note (optional)"
              : form.field}
            {form.options ? (
              <select name="value" required className="field" defaultValue="">
                <option disabled value="">
                  Choose an option
                </option>
                {form.options.map((o) => (
                  <option key={o} value={o}>
                    {form.staffNames[o] ? form.staffNames[o] + " · " + o : o}
                  </option>
                ))}
              </select>
            ) : form.score ? (
              <input
                type="number"
                name="value"
                required
                className="field tabular-nums"
                min={0}
                max={form.max ?? 20}
              />
            ) : (
              <textarea
                name="value"
                required={!fileName}
                onChange={(e) => compose(e.target.value)}
                rows={5}
                maxLength={2000}
                className="field"
              />
            )}
          </label>
        )}
        {form.kind === "submission" && <PdfInput select={setFileName} />}
        {form.kind === "assignment" && <AssignmentFields />}
        {form.kind === "assignment" && (
          <label>
            Maximum marks
            <input
              className="field"
              name="maxMarks"
              type="number"
              required
              min={1}
              defaultValue={100}
            />
          </label>
        )}
        {form.kind === "assignment" && (
          <label>
            Grading rubric (optional)
            <textarea
              name="rubric"
              className="field"
              rows={4}
              maxLength={1500}
              placeholder="Criteria and points"
            />
          </label>
        )}
        {form.kind === "progress" && (
          <>
            <label>
              Syllabus completed (%)
              <input
                className="field"
                type="number"
                name="coverage"
                min={0}
                max={100}
              />
            </label>
            <label>
              Next lesson (shared with recipients)
              <textarea className="field" name="lesson" maxLength={500} />
            </label>
          </>
        )}
        {(slot || duty) && (
          <div>
            <button
              type="button"
              className="btn"
              onClick={(e) => void check(e.currentTarget.form!)}
            >
              {duty ? "Check same-day commitments" : "Check conflicts"}
            </button>
            <p role="status" className="text-sm">
              {feedback}
            </p>
          </div>
        )}
        {session?.demo && (
          <p className="text-xs text-sys-muted">
            Shared demo record. Use synthetic details only.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="btn primary">
          {form.title}
        </button>
      </form>
    </InspectorDrawer>
  );
}
export function OfflineReview() {
  return (
    <label className="block border rounded-lg bg-sys-surface p-3">
      <strong className="block mb-2">
        Only the filename is available. Review the original work offline before
        grading.
      </strong>
      <input type="checkbox" required name="offlineReviewed" /> I reviewed this
      submission offline.
    </label>
  );
}
export function SubmissionPreview({ row }: { row: Row }) {
  if (!row.pdf) return null;
  const source = "/api/submissions/" + encodeURIComponent(row.id);
  return (
    <section className="space-y-2 min-w-0">
      <div className="flex flex-wrap gap-2 items-center">
        <a
          className="text-sys-accent underline flex-1 break-all"
          target="_blank"
          rel="noopener noreferrer"
          href={source}
        >
          {row.pdf}
        </a>
        <a
          className="btn border"
          href={source + "?download=1"}
          download={row.pdf}
        >
          Download
        </a>
      </div>
      {/\.pdf$/i.test(row.pdf) && (
        <iframe
          title={"PDF preview of " + row.pdf}
          src={source}
          className="border rounded-lg w-full h-[48dvh] lg:h-[75dvh]"
        />
      )}
    </section>
  );
}
export function Review({
  row,
  close,
  afterGrade,
}: {
  row: Row;
  close: () => void;
  afterGrade?: string;
}) {
  const { send, busy, error } = useSubmission();
  const [reject, set] = useState(false);
  const grade = row.action === "Grade submission" && !reject;
  return (
    <InspectorDrawer
      title={
        grade
          ? "Grade submission · " +
            (row.assignmentTitle || row.studentId || row.label)
          : row.title
      }
      close={close}
      wide={!!row.pdf}
    >
      <div
        className={row.pdf ? "grid lg:grid-cols-[3fr_2fr] gap-5" : undefined}
      >
        <SubmissionPreview row={row} />
        <div className="space-y-4 break-words tabular-nums">
          <p className="text-sys-secondary">
            {[row.label, row.date, row.sessionSlot, row.status]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p className="text-xs text-sys-secondary">Reference · {row.id}</p>
          {row.request && (
            <p>
              {row.requester && <>Submitted by {row.requester} · </>}
              {row.department} · {row.priority} priority
              <br />
              {row.reviewer
                ? (row.needsReply
                    ? "Changes requested · "
                    : "Pending review · ") + row.reviewer
                : "Decision · " + (row.outcome ?? row.status)}
            </p>
          )}
          {row.confidentialDetail && (
            <details>
              <summary>View confidential complaint</summary>
              <p className="whitespace-pre-wrap">{row.confidentialDetail}</p>
            </details>
          )}
          {row.dueTime && row.status === "Pending" && (
            <p>Review by {row.dueTime.slice(0, 16).replace("T", " ")} UTC</p>
          )}
          {row.value !== row.pdf && (
            <p className="whitespace-pre-wrap">{row.value}</p>
          )}
          {row.rubric && (
            <section>
              <h3>Grading rubric</h3>
              <p className="whitespace-pre-wrap">{row.rubric}</p>
            </section>
          )}
          {row.coverage && <p>Syllabus completed · {row.coverage}%</p>}
          {row.lesson && <p>Next lesson · {row.lesson}</p>}
          {row.affected && (
            <section className="rounded border p-3">
              <h3>Affected classes · {row.affected.length}</h3>
              <AffectedClasses sessions={row.affected} />
              {row.affected.length > 0 && (
                <p>Confirm teaching cover separately.</p>
              )}
            </section>
          )}
          <h3>History</h3>
          {row.history.map((h, i) => (
            <p key={i} className="text-sys-secondary">
              {h}
            </p>
          ))}
          {[
            ...(row.candidates.length ? ["Reassign"] : []),
            ...(row.action && row.comment ? ["Request changes"] : []),
            ...(row.reply ? ["Resubmit"] : []),
          ].map((action) => (
            <details key={action}>
              <summary className="cursor-pointer">
                {action === "Resubmit" ? "Respond and resubmit" : action}
              </summary>
              <form
                className="space-y-2 mt-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  void send({
                    id: row.id,
                    revision: row.revision,
                    action,
                    value: data.get("note"),
                    reviewer: data.get("reviewer"),
                  });
                }}
              >
                {action === "Reassign" && (
                  <label>
                    Eligible reviewer
                    <select
                      required
                      className="field"
                      name="reviewer"
                      defaultValue=""
                    >
                      <option disabled value="">
                        Select reviewer
                      </option>
                      {row.candidates.map((id) => (
                        <option key={id}>{id}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  {action === "Resubmit"
                    ? "Additional information"
                    : action === "Reassign"
                      ? "Reason for reassignment"
                      : "Information needed from requester"}
                  <textarea
                    className="field"
                    name="note"
                    maxLength={2000}
                    required
                  />
                </label>
                {error && <p role="alert">{error}</p>}
                <button className="btn border" disabled={busy}>
                  {action}
                </button>
              </form>
            </details>
          ))}
          {row.comment && (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void send({
                  id: row.id,
                  revision: row.revision,
                  action: "Comment",
                  value: new FormData(e.currentTarget).get("note"),
                });
              }}
            >
              <label>
                Message to requester and reviewer
                <textarea
                  required
                  maxLength={2000}
                  className="field"
                  name="note"
                  rows={2}
                />
              </label>
              <button disabled={busy} className="btn border">
                Add comment
              </button>
              {error && !row.action && <p role="alert">{error}</p>}
            </form>
          )}
          {row.request && (
            <p>
              {row.assignmentDeadline && (
                <>
                  Assignment due {row.assignmentDeadline} IST
                  <br />
                </>
              )}
              Submitted {row.submitted.slice(0, 10)} · Review due{" "}
              {row.due ?? "date not set"}
            </p>
          )}
          {row.action && (
            <details>
              <summary className="cursor-pointer">Set review deadline</summary>
              <form
                className="mt-2 space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send({
                    id: row.id,
                    revision: row.revision,
                    action: "Set deadline",
                    value: new FormData(e.currentTarget).get("due"),
                  });
                }}
              >
                <label>
                  Due date
                  <input
                    className="field"
                    type="date"
                    required
                    name="due"
                    defaultValue={row.due}
                  />
                </label>
                <button disabled={busy} className="btn border">
                  Save deadline
                </button>
              </form>
            </details>
          )}
          {row.withdraw && (
            <details>
              <summary className="cursor-pointer">Withdraw request</summary>
              <form
                className="space-y-2 mt-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send({
                    id: row.id,
                    revision: row.revision,
                    action: "Withdraw",
                    value: new FormData(e.currentTarget).get("reason"),
                  });
                }}
              >
                <label>
                  Reason for withdrawal
                  <textarea
                    name="reason"
                    required
                    className="field"
                    maxLength={2000}
                  />
                </label>
                {error && <p role="alert">{error}</p>}
                <button className="btn border" disabled={busy}>
                  Confirm withdrawal
                </button>
              </form>
            </details>
          )}
          {row.action && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void send(
                  {
                    id: row.id,
                    revision: row.revision,
                    action: reject ? "Reject" : row.action,
                    value: new FormData(e.currentTarget).get("value"),
                    salary: new FormData(e.currentTarget).get("salary"),
                    letter: new FormData(e.currentTarget).get("letter"),
                    offlineReviewed: new FormData(e.currentTarget).has(
                      "offlineReviewed",
                    ),
                    feedback: grade
                      ? new FormData(e.currentTarget).get("feedback")
                      : undefined,
                  },
                  grade ? afterGrade : undefined,
                );
              }}
            >
              {!reject && row.requiresOffer && (
                <>
                  <label>
                    Annual pay in INR
                    <input
                      type="number"
                      min="1"
                      max="999999999"
                      name="salary"
                      required
                      className="field"
                    />
                  </label>
                  <label>
                    Offer letter reference
                    <input
                      name="letter"
                      maxLength={250}
                      required
                      className="field"
                    />
                  </label>
                </>
              )}
              {grade && row.missingAttachment && <OfflineReview />}
              <label>
                {grade
                  ? "Grade out of " + row.maxMarks
                  : reject
                    ? "Reason for rejection"
                    : "Decision note"}
                {grade ? (
                  <input
                    type="number"
                    name="value"
                    required
                    min={0}
                    max={row.maxMarks}
                    className="field"
                  />
                ) : (
                  <textarea
                    required
                    name="value"
                    maxLength={2000}
                    className="field"
                    rows={3}
                  />
                )}
              </label>
              {grade && (
                <label>
                  Feedback
                  <textarea
                    className="field"
                    name="feedback"
                    maxLength={1500}
                  />
                </label>
              )}
              {error && <p role="alert">{error}</p>}
              <button disabled={busy} className="btn primary">
                {reject
                  ? "Confirm rejection"
                  : grade && afterGrade?.includes("review=")
                    ? "Grade & open next"
                    : row.action}
              </button>
              <button
                type="button"
                disabled={busy}
                className="btn ml-2"
                onClick={() => set(!reject)}
              >
                {reject ? "Cancel" : "Reject"}
              </button>
            </form>
          )}
        </div>
      </div>
    </InspectorDrawer>
  );
}
export { EntryGrid } from "./EntrySheet";
function Records({ data, home }: { data: Workspace; home: boolean }) {
  const router = useRouter(),
    path = usePathname(),
    action = useSearchParams().get("action");
  const [row, show] = useState<Row>(),
    [form, start] = useState<Form | undefined>(() =>
      data.forms.find((f) => f.kind === action),
    );
  const { session } = useSession();
  const [detail, inspect] = useState<string[]>();
  const reports = path === "/reports";
  const initial = useSearchParams().get("q");
  const [query, search] = useState(initial ?? "");
  const match = (str: string) =>
    str.toLowerCase().includes(query.toLowerCase().trim());
  const [placements, onlyPlacements] = useState(action === "placement");
  const rows = data.rows.filter(
    (r) =>
      (!placements || r.kind === "placement") &&
      match(
        [
          r.id,
          r.domain,
          r.status,
          r.title,
          r.label,
          r.value,
          ...r.history,
        ].join(" "),
      ),
  );
  const studentPage = session?.role === "student";
  const info = data.info.filter((r) => match(r.join(" ")));
  if (home && !data.rows.length && !data.announcement && !data.info.length)
    return null;
  return (
    <div className="space-y-4 tabular-nums">
      {action && !data.forms.some((f) => f.kind === action) && (
        <p role="alert">
          This action is no longer available. Check your term, access or
          existing submissions.
        </p>
      )}
      {studentPage && !!data.forms.length && (
        <section className="space-y-3 pb-5 border-b">
          <h2>
            {path === "/engagement" ? "Campus services" : "Available actions"}
          </h2>
          <StudentActions forms={data.forms} start={start} />
        </section>
      )}
      {data.announcement && (
        <div className="p-4 break-words">
          <h3>Institutional announcement</h3>
          <p className="text-sys-secondary">{data.announcement}</p>
        </div>
      )}
      {!home && (
        <div className="flex flex-wrap gap-2 items-center">
          <h2 className="mr-auto">
            {reports
              ? "Activity by module"
              : session?.role === "student"
                ? "My requests and activity"
                : data.domain === "administration"
                  ? "Accounts & responsibilities"
                  : data.domain === "academics"
                    ? "Academics"
                    : data.domain === "exams"
                      ? "Exams & results"
                      : data.domain === "finance"
                        ? "Finance & fees"
                        : "Engagement & campus"}
          </h2>
          {studentPage && path === "/engagement" && (
            <select
              className="btn border bg-sys-panel"
              value={placements ? "placement" : ""}
              aria-label="Activity type"
              onChange={(event) => onlyPlacements(!!event.target.value)}
            >
              <option value="">All activity</option>
              <option value="placement">Placements &amp; internships</option>
            </select>
          )}
          <input
            className="field max-w-52"
            aria-label="Filter records"
            placeholder="Filter records…"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </div>
      )}
      {reports && rows.length > 0 && (
        <button
          className="btn border"
          onClick={() => {
            const file = new Blob(
              [
                JSON.stringify(
                  {
                    term: session?.activeTerm.id,
                    activity: rows.map(
                      ({ id, title, department, status, history }) => ({
                        id,
                        title,
                        department,
                        status,
                        history,
                      }),
                    ),
                  },
                  null,
                  2,
                ),
              ],
              { type: "application/json" },
            );
            const link = document.createElement("a");
            link.href = URL.createObjectURL(file);
            link.download = "activity-" + session?.activeTerm.id + ".json";
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
          }}
        >
          Export filtered audit activity
        </button>
      )}
      {!studentPage && !!data.forms.length && (
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {data.forms.map((f) => (
            <button
              className="btn text-sys-accent"
              key={f.kind}
              onClick={() => start(f)}
            >
              <Plus size={14} />
              {f.title}
            </button>
          ))}
        </div>
      )}
      {data.forms
        .filter((f) => f.kind === "attendance" || f.kind === "marks")
        .map((f) => (
          <EntryGrid form={f} key={f.kind} records={data.rows} />
        ))}
      {rows.length > 0 && (
        <div>
          <h3 className="bg-sys-surface px-4 flex items-center h-[34px]">
            {home
              ? session?.role === "student"
                ? "Recent updates"
                : "Awaiting your decision"
              : reports
                ? "Audit history"
                : "Activity"}
            <span className="text-sys-muted ml-2">{rows.length}</span>
          </h3>
          {rows.map((r) => (
            <button
              data-row={r.id}
              key={r.id}
              className="dashboard-row"
              onClick={() => show(r)}
            >
              <span className="dashboard-title text-sys-primary">
                {r.title}
              </span>
              <span className="truncate max-w-[40%] text-sys-secondary max-sm:hidden">
                {r.label || r.history.at(-1)}
              </span>
              <span
                className="queue-label"
                data-tone={r.status === "Completed" ? "positive" : "warning"}
              >
                {r.action ?? r.status}
              </span>
              <ChevronRight size={14} />
            </button>
          ))}
        </div>
      )}
      {home && info.length > 0 && (
        <details className="px-4 py-2">
          <summary className="cursor-pointer font-medium text-sys-secondary">
            {session?.role === "faculty"
              ? "Assigned classes"
              : session?.role === "hod"
                ? "Department attendance"
                : session?.role === "system_admin"
                  ? "Account activity"
                  : session?.role === "exam_controller"
                    ? "Exam schedule"
                    : "Fee collection"}
          </summary>
          {info.map((line, i) => (
            <p key={i} className="py-2 text-sys-secondary">
              {line.join(" · ")}
            </p>
          ))}
        </details>
      )}
      {!home && !!info.length && (
        <div>
          <h3 className="bg-sys-surface px-4 flex items-center h-[34px]">
            {reports
              ? "Summary"
              : data.domain === "administration"
                ? "Account directory"
                : data.domain === "academics"
                  ? "Courses and attendance"
                  : data.domain === "exams"
                    ? session?.role === "accounts_officer"
                      ? "Exam clearance"
                      : "Exam timetable"
                    : session?.role === "exam_controller"
                      ? "Exam clearance"
                      : "Balances and transactions"}
          </h3>
          {info.map(([a, b, c], i) => (
            <button
              key={i}
              className="dashboard-row"
              data-row={"record-" + i}
              onClick={() => inspect([a, b, c])}
            >
              <span className="dashboard-title text-sys-primary" title={a}>
                {a}
              </span>
              <span className="truncate max-w-[35%] text-sys-secondary">
                {b}
              </span>
              <span className="truncate max-w-[34%]">{c}</span>
            </button>
          ))}
        </div>
      )}
      {!home && !rows.length && !info.length && (
        <p className="text-sys-muted py-6">
          No matching records for this term.
        </p>
      )}
      {form && (
        <Create
          form={form}
          close={() => {
            start(undefined);
            if (action) router.replace(path + "?tab=work");
          }}
        />
      )}
      {detail && (
        <InspectorDrawer title={detail[0]} close={() => inspect(undefined)}>
          <p className="text-sys-secondary mb-2">{detail[1]}</p>
          <p>{detail[2]}</p>
        </InspectorDrawer>
      )}
      {row && <Review row={row} close={() => show(undefined)} />}
    </div>
  );
}
export function Operations({
  data,
  home,
  student,
  children,
}: {
  data: Workspace;
  home: boolean;
  student: boolean;
  children?: ReactNode;
}) {
  const tab = useSearchParams().get("tab");
  const domain = data.domain;
  const action = useSearchParams().get("action");
  const body = <Records key={action} data={data} home={home} />;
  if (home)
    return student ? (
      children
    ) : (
      <>
        {body}
        {children}
      </>
    );
  if (!student) return <div className="p-5">{body}</div>;
  if (tab !== "work" || domain === "administration") return children;
  return (
    <Panel domain={domain} index={tabs[domain].length - 1}>
      {body}
    </Panel>
  );
}
