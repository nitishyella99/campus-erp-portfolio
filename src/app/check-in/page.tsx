"use client";
import { useEffect, useState } from "react";
import { attendanceQR } from "@/components/shell/attendanceQR";
export default function CheckIn() {
  const [course, setCourse] = useState(""),
    [checked, setChecked] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(true);
  function request(action: string) {
    return attendanceQR(action, { token: window.location.hash.slice(1) })
      .then((result) => {
        setCourse(result.course);
        setChecked(result.checked);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Unable to check in."))
      .finally(() => setBusy(false));
  }
  useEffect(() => {
    void request("preview");
  }, []);
  return (
    <main className="mx-auto mt-[12vh] max-w-md rounded-xl border bg-sys-panel p-6 space-y-4">
      <h2>Attendance check-in</h2>
      <p>{course}</p>
      {error ? (
        <p role="alert">
          {error}{" "}
          <a
            className="text-sys-accent"
            href="/login"
            target="_blank"
            rel="noreferrer"
          >
            Sign in
          </a>
        </p>
      ) : checked ? (
        <p role="status">Checked in. Your instructor will review attendance.</p>
      ) : (
        <button
          disabled={busy}
          className="btn primary"
          onClick={() => {
            setBusy(true);
            void request("check");
          }}
        >
          {busy ? "Please wait…" : "Check in"}
        </button>
      )}
    </main>
  );
}
