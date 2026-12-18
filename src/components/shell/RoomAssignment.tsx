"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import type { CampusData } from "@/services/campus";
import { useSubmission } from "./Operations";

export function RoomAssignment({
  form,
  data,
  hostel,
  close,
}: {
  form: CampusData["forms"][number];
  data: CampusData;
  hostel: NonNullable<CampusData["hostel"]>;
  close: () => void;
}) {
  const { send, busy, error, term } = useSubmission();
  const resident = useSearchParams().get("resident") ?? "";
  const [student, select] = useState(
    data.student.includes(resident) ? resident : "",
  );
  const [query, search] = useState("");
  const [roomQuery, filter] = useState("");
  const [onlyFree, toggle] = useState(true);
  const [limit, show] = useState(24);
  const [target, choose] = useState("");
  const current = hostel.residents.find((r) => r.id === student);
  const pending = data.records.find(
    (r) =>
      r.owner === student &&
      r.kind === "accommodation" &&
      r.stage === "Pending",
  );
  const capacities = new Map(
    data.records
      .filter((r) => r.kind === "room")
      .map((r) => [r.id, Number(r.values.capacity)]),
  );
  const rooms = form.targets.filter(
    (t) =>
      (!onlyFree || ((t.available ?? 0) > 0 && t.id !== current?.roomId)) &&
      t.label.toLowerCase().includes(roomQuery.trim().toLowerCase()),
  );
  const proposed = rooms.find((t) => t.id === target);
  const label = (id: string) =>
    [hostel.names[id], id].filter(Boolean).join(" · ");
  const students = data.student.filter((id) =>
    label(id).toLowerCase().includes(query.trim().toLowerCase()),
  );
  function roommates(room: string) {
    const known = hostel.residents.filter((r) => r.roomId === room);
    const hidden =
      (capacities.get(room) ?? 0) -
      (form.targets.find((t) => t.id === room)?.available ?? 0) -
      known.length;
    return (
      [
        ...known.filter((r) => r.id !== student).map((r) => label(r.id)),
        hidden > 0 ? hidden + " outside your department" : "",
      ]
        .filter(Boolean)
        .join(", ") || "None"
    );
  }
  return (
    <InspectorDrawer wide title={form.title} close={close}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!student || !proposed || pending || busy) return;
          void send(
            {
              kind: form.kind,
              target: proposed.id,
              previous: current?.allocation ?? "",
              fields: {
                student,
                reason: new FormData(e.currentTarget).get("reason"),
              },
            },
            "/campus?area=Hostel&resident=" + encodeURIComponent(student),
          );
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            Find student
            <input
              className="field"
              type="search"
              value={query}
              placeholder="Name or student ID"
              onChange={(e) => {
                search(e.target.value);
                select("");
                choose("");
              }}
            />
          </label>
          <label>
            Student
            <select
              className="field"
              required
              value={student}
              onChange={(e) => {
                select(e.target.value);
                choose("");
              }}
            >
              <option value="">
                {students.length ? "Choose a student" : "No matching students"}
              </option>
              {students.map((id) => (
                <option key={id} value={id}>
                  {label(id)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {pending ? (
          <Link
            className="btn text-sys-accent"
            href={"/inbox?id=" + pending.id}
          >
            Review pending room request
          </Link>
        ) : (
          <>
            <div className="flex gap-3 items-center flex-wrap">
              <input
                className="field flex-1"
                type="search"
                aria-label="Search building and room"
                placeholder="Building or room"
                value={roomQuery}
                onChange={(e) => {
                  filter(e.target.value);
                  show(24);
                  choose("");
                }}
              />
              <label>
                <input
                  type="checkbox"
                  checked={onlyFree}
                  onChange={(e) => {
                    toggle(e.target.checked);
                    show(24);
                    choose("");
                  }}
                />{" "}
                Available rooms only
              </label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {rooms.slice(0, limit).map((t) => {
                const capacity = capacities.get(t.id) ?? 0;
                const occupied = capacity - (t.available ?? 0);
                return (
                  <button
                    type="button"
                    key={t.id}
                    disabled={current?.roomId === t.id || occupied >= capacity}
                    aria-pressed={target === t.id}
                    onClick={() => choose(t.id)}
                    className="border rounded-lg p-3 text-left hover:bg-sys-hover aria-pressed:bg-sys-active aria-pressed:text-sys-accent disabled:opacity-60"
                  >
                    <strong>{t.label}</strong>
                    <progress
                      aria-label="Occupied beds"
                      className="block w-full my-2 accent-sys-accent"
                      value={occupied}
                      max={capacity}
                    />
                    {occupied} / {capacity} occupied ·{" "}
                    {t.id === current?.roomId
                      ? "Current"
                      : t.available + " free"}
                  </button>
                );
              })}
            </div>
            {!rooms.length && (
              <p role="status">
                {roomQuery
                  ? "No matching rooms. Clear the search."
                  : "No available rooms."}
              </p>
            )}
            {rooms.length > limit && (
              <button
                type="button"
                className="btn border"
                onClick={() => show(limit + 24)}
              >
                Show more rooms
              </button>
            )}
            <div
              className="grid gap-3 sm:grid-cols-2 border-y py-3"
              aria-live="polite"
            >
              <div>
                Current room ·{" "}
                <strong>
                  {current?.room ??
                    (student ? "Unassigned" : "Choose a student")}
                </strong>
                {current && <p>Roommates · {roommates(current.roomId)}</p>}
              </div>
              <div>
                New room · <strong>{proposed?.label ?? "Choose a room"}</strong>
                {proposed && <p>Roommates · {roommates(proposed.id)}</p>}
              </div>
            </div>
            <label>
              Reason for assignment or transfer
              <input
                key={student}
                className="field"
                name="reason"
                maxLength={500}
                required
              />
            </label>
            <p className="text-xs text-sys-secondary">
              Effective immediately for {term?.name}. Fee changes require
              separate review by Accounts.
            </p>
            {error && (
              <p role="alert">
                {error}{" "}
                <button
                  type="button"
                  className="btn border"
                  onClick={() => window.location.reload()}
                >
                  Refresh
                </button>
              </p>
            )}
            <button
              className="btn primary"
              disabled={busy || !student || !proposed}
            >
              {busy
                ? "Saving…"
                : current
                  ? "Confirm room change"
                  : "Confirm assignment"}
            </button>
          </>
        )}
      </form>
    </InspectorDrawer>
  );
}
