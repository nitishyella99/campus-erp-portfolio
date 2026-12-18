import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { QrCode, Check, X } from "lucide-react";
import type { Workspace } from "@/services/work";
import type { SessionSlot } from "./AttendanceCalendar";
import { attendanceQR } from "./attendanceQR";

export type AttendanceSession = {
  session: SessionSlot;
  students: { id: string; name: string }[];
  records: Workspace["rows"];
};
type Props = AttendanceSession & {
  targets: Workspace["forms"][number]["list"];
  values: Record<string, string>;
  update: (v: Record<string, string>) => void;
  controls: React.ReactNode;
  query: string;
  review: boolean;
  reviewing: Set<string>;
};
export function AttendanceTable({
  session,
  students,
  records,
  targets,
  values,
  update,
  controls,
  query,
  review,
  reviewing,
}: Props) {
  const [qr, setQR] = useState<{ token: string; expires: number } | null>(null);
  const [checked, setChecked] = useState<string[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const byOwner = new Map(targets.map((t) => [t.owner, t]));
  const visible = students.filter((s) =>
    review
      ? reviewing.has(byOwner.get(s.id)?.id ?? "")
      : (s.name + " " + s.id)
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
  );
  const pending = targets.filter(
    (t) => checked.includes(t.owner) && !values[t.id],
  );
  function merge(ids: string[]) {
    setChecked((old) => Array.from(new Set([...old, ...ids])));
  }
  useEffect(() => {
    if (!qr) return;
    let cancelled = false;
    async function poll(token: string) {
      try {
        const result = await attendanceQR("poll", { token });
        if (!cancelled) {
          merge(result.ids);
          if (result.expired) setQR(null);
          setError("");
        }
      } catch (e) {
        if (cancelled) return;
        setError(
          e instanceof Error ? e.message : "Could not refresh check-ins.",
        );
        if (Date.now() >= qr!.expires) setQR(null);
      }
    }
    const timer = setInterval(() => void poll(qr.token), 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [qr]);
  async function toggle() {
    setBusy(true);
    setError("");
    try {
      if (qr) {
        merge((await attendanceQR("stop", { token: qr.token })).ids);
        setQR(null);
      } else setQR(await attendanceQR("start", session));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update QR.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto mb-0 text-base">
          {review ? "Review attendance" : "Student roster"}{" "}
          <span className="text-xs text-sys-secondary">{visible.length}</span>
        </h3>
        {!review && pending.length > 0 && (
          <button
            type="button"
            className="btn border min-h-8"
            onClick={() =>
              update({
                ...values,
                ...Object.fromEntries(pending.map((t) => [t.id, "Present"])),
              })
            }
          >
            Mark checked-in present ({pending.length})
          </button>
        )}
        {(!review || qr) && (
          <button
            type="button"
            className="btn primary min-h-8"
            disabled={busy}
            onClick={toggle}
          >
            <QrCode size={16} />
            {qr ? "End QR" : "Generate QR"}
          </button>
        )}
      </div>
      {qr && (
        <div className="flex flex-wrap items-center justify-center gap-6 rounded-xl border bg-sys-surface p-4">
          <QRCodeSVG
            title="Student check-in"
            size={224}
            marginSize={4}
            className="max-w-full h-auto"
            value={window.location.origin + "/check-in#" + qr.token}
          />
          <div className="space-y-2 max-w-xs">
            <strong className="text-base">Scan to check in</strong>
            <p>Sign in with your student account and confirm your check-in.</p>
            <p className="text-sys-secondary">
              {checked.length} checked in · Ends at{" "}
              {new Date(qr.expires).toLocaleTimeString()}
            </p>
            {["localhost", "127.0.0.1", "[::1]"].includes(
              window.location.hostname,
            ) && (
              <p>
                For phone scans, open this page using a campus URL students can
                reach.
              </p>
            )}
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {controls}
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-left" aria-label="Student attendance">
          <thead className="bg-sys-surface text-xs text-sys-secondary">
            <tr>
              <th>Student</th>
              <th className="hidden sm:table-cell">Student ID</th>
              <th className="hidden md:table-cell">QR check-in</th>
              <th className="text-right">Attendance</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((s) => {
              const t = byOwner.get(s.id),
                record = records.find((r) => r.studentId === s.id),
                scanned = checked.includes(s.id);
              return (
                <tr key={s.id} className="border-t hover:bg-sys-hover">
                  <td className="py-3 font-medium">
                    {s.name}
                    <span className="block text-xs text-sys-secondary sm:hidden">
                      {s.id}
                    </span>
                    {scanned && (
                      <span className="block text-xs text-sys-accent md:hidden">
                        Checked in
                      </span>
                    )}
                  </td>
                  <td className="hidden sm:table-cell text-sys-secondary">
                    {s.id}
                  </td>
                  <td className="hidden md:table-cell text-sys-secondary">
                    {scanned ? "Checked in" : "—"}
                  </td>
                  <td className="text-right py-2">
                    {!t ? (
                      (record?.value ?? "Locked")
                    ) : review ? (
                      values[t.id]
                    ) : (
                      <div
                        role="group"
                        aria-label={s.name + " attendance"}
                        className="inline-flex rounded-lg border p-0.5"
                      >
                        {["", "Present", "Absent"].map((v) => (
                          <button
                            key={v}
                            type="button"
                            className={
                              "btn min-h-8 aria-pressed:bg-sys-active " +
                              (v === "Absent"
                                ? "aria-pressed:text-[var(--issue-orange)]"
                                : "aria-pressed:text-sys-accent")
                            }
                            aria-label={v || "Skip"}
                            aria-pressed={(values[t.id] ?? "") === v}
                            onClick={() => update({ ...values, [t.id]: v })}
                          >
                            {v === "Present" ? (
                              <Check size={14} />
                            ) : v ? (
                              <X size={14} />
                            ) : null}
                            <span className={v ? "hidden sm:inline" : ""}>
                              {v || "Skip"}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!visible.length && <p className="p-4">No matching students.</p>}
      </div>
    </div>
  );
}
