"use client";
import { useState } from "react";
import { Grid, Heading } from "@/student/ui";
import Link from "next/link";
export function ServiceReport({
  metrics,
  scope,
}: {
  scope: string;
  metrics: {
    area: string;
    measure: string;
    total: number | string;
    href?: string;
    context?: string;
  }[];
}) {
  const [area, set] = useState("");
  const list = metrics.filter((r) => !area || r.area === area);
  const exams = metrics.some((r) => r.area === "Exam readiness");
  const data = encodeURIComponent(
    JSON.stringify({ scope, rows: list }, null, 2),
  );
  return (
    <section className="space-y-3 px-5 pt-5" data-exam-module={exams || undefined}>
      <Heading title={exams ? "Exam readiness" : "Service totals for this term"}>
        <div className="flex gap-2 flex-wrap">
          <select
            className="btn border bg-sys-panel"
            aria-label="Report service"
            value={area}
            onChange={(e) => set(e.target.value)}
          >
            <option value="">All services</option>
            {[...new Set(metrics.map((r) => r.area))].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <a
            className="btn border"
            href={"data:application/json;charset=utf-8," + data}
            download="service-totals.json"
          >
            Export {list.length} totals
          </a>
        </div>
      </Heading>
      <p className="text-xs text-sys-secondary">
        {scope} · {area || "All services"}
      </p>
      {exams && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {list.filter(r => r.area === "Exam readiness" && r.href).map(r => (
          <Link key={r.measure} href={r.href!} className="rounded-xl border hover:bg-sys-hover p-4">
            <span className="block">{r.measure}</span>
            <strong className="block my-2 text-lg tabular-nums">{r.total}</strong>
            <span className="text-sys-secondary">{r.context}</span>
          </Link>
        ))}
      </div>}
      {(!exams || list.some(r => r.area !== "Exam readiness")) && <Grid
        heads={["Service", "Measure", "Total"]}
        rows={list.filter(r => r.area !== "Exam readiness").map((r) => [
          r.area,
          r.href ? (
            <Link key={r.measure} href={r.href} className="text-sys-accent">
              {r.measure} · {r.context}
            </Link>
          ) : (
            r.measure
          ),
          r.total,
        ])}
        numeric
      />}
    </section>
  );
}
