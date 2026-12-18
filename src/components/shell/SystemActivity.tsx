"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Activity } from "@/services/activity";
import { History, GraduationCap, Megaphone } from "lucide-react";
export function SystemActivity({ events }: { events: Activity[] }) {
  const params = useSearchParams();
  const [query, search] = useState(params.get("q") ?? ""),
    [area, choose] = useState(""),
    [limit, show] = useState(25);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const matching = events.filter(
    (e) =>
      (!start || e.at.slice(0, 10) >= start) &&
      (!end || e.at.slice(0, 10) <= end) &&
      Object.values(e)
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const rows = matching.filter((e) => !area || e.area === area);
  return (
    <div className="max-w-5xl mx-auto p-5 space-y-5">
      <h1 className="text-xl font-semibold">System Activity</h1>
      <div className="flex flex-wrap items-center gap-2">
        {["", "Marks", "Notices"].map((a) => (
          <button
            key={a}
            aria-pressed={a === area}
            className="btn border aria-pressed:bg-sys-accent-tint aria-pressed:text-sys-accent"
            onClick={() => {
              choose(a);
              show(25);
            }}
          >
            {a || "All changes"} ·{" "}
            {matching.filter((e) => !a || a === e.area).length}
          </button>
        ))}
        <select
          className="btn border capitalize"
          aria-label="Module"
          value={area}
          onChange={(e) => {
            choose(e.target.value);
            show(25);
          }}
        >
          <option value="">All modules</option>
          {Array.from(
            new Set(["Marks", "Notices", ...events.map((e) => e.area)]),
          )
            .sort()
            .map((a) => (
              <option key={a}>{a}</option>
            ))}
        </select>
        <input
          className="field sm:max-w-64 ml-auto"
          type="search"
          placeholder="Search member or change"
          aria-label="Search activity"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            show(25);
          }}
        />
      </div>
      <div className="flex gap-3 flex-wrap items-end">
        <label className="min-w-0">
          From (UTC)
          <input
            type="date"
            className="field block"
            value={start}
            max={end || undefined}
            onChange={(e) => {
              setStart(e.target.value);
              show(25);
            }}
          />
        </label>
        <label className="min-w-0">
          Through (UTC)
          <input
            type="date"
            className="field block"
            value={end}
            min={start || undefined}
            onChange={(e) => {
              setEnd(e.target.value);
              show(25);
            }}
          />
        </label>
        {(start || end || area || query) && (
          <button
            className="btn border"
            onClick={() => {
              setStart("");
              setEnd("");
              choose("");
              search("");
              show(25);
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      <p role="status" className="text-sys-secondary">
        {start && end && start > end
          ? "Choose an end date on or after the start date."
          : `Showing ${Math.min(limit, rows.length)} of ${rows.length} matching changes · ${events.length} total`}
      </p>
      <div className="divide-y border-y">
        {rows.slice(0, limit).map((e, i) => {
          const Icon =
            e.area === "Marks"
              ? GraduationCap
              : e.area === "Notices"
                ? Megaphone
                : History;
          return (
            <article key={i} className="flex gap-3 py-4 items-start">
              <Icon size={18} className="text-sys-accent shrink-0 mt-1" />
              <div className="min-w-0 flex-1 break-words">
                <strong>{e.action}</strong>
                <div>{e.actor}</div>
                <p className="text-sys-secondary text-xs">{e.detail}</p>
              </div>
              <div className="text-right text-xs text-sys-secondary max-w-36">
                <span className="capitalize text-sys-accent">{e.area}</span>
                <time className="block mt-1">{e.at.replace("T", " ")} UTC</time>
              </div>
            </article>
          );
        })}
        {!rows.length && (
          <p className="py-8 text-sys-secondary">
            No matching changes recorded.
          </p>
        )}
      </div>
      {rows.length > limit && (
        <button className="btn border" onClick={() => show(limit + 25)}>
          Show more · {rows.length - limit} remaining
        </button>
      )}
    </div>
  );
}
