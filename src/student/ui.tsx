"use client";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import { createContext, useContext, type ReactNode } from "react";
import { useSearchParams, usePathname, useRouter } from "next/navigation";
import { landing, tabs, withTerm } from "./data";
export { StatePill as Pill } from "@/components/core/StatePill";
export type RequestRow = {
  id?: string;
  kind: "document" | "leave" | "support";
  name: string;
  date: string;
  status: string;
  amount?: number | null;
  checks?: string[];
  period?: string;
  audit?: string[];
};
import type { StudentRecords } from "@/services/student-records";
export const Demo = createContext<{
  records: StudentRecords | null;
  requests: RequestRow[];
  add: (r: RequestRow) => void;
  read: number[];
  mark: (id: number) => void;
}>({ records: null, requests: [], add: () => {}, read: [], mark: () => {} });
export const useDemo = () => useContext(Demo);
export function useRecords() {
  const { records } = useDemo();
  if (!records) throw Error("No student enrollment");
  return records;
}
export function SectionPicker({
  label,
  options,
  current,
}: {
  label: string;
  options: string[][];
  current: string;
}) {
  const router = useRouter();
  return (
    <label className="section-picker">
      <span>{label}</span>
      <select
        aria-label={label + " section"}
        value={current}
        onChange={(event) => router.push(event.target.value)}
      >
        {options.map(([name, href]) => (
          <option key={href} value={href}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Panel({
  domain,
  index,
  children,
  extra,
  term,
}: {
  domain: keyof typeof tabs;
  index: number;
  children: ReactNode;
  extra?: ReactNode;
  term?: number;
}) {
  const strip = useRef<HTMLElement>(null);
  const sections = [
    [landing[domain], "/" + domain],
    ...tabs[domain].map(([name, url]) => [
      name,
      term === undefined ? url : withTerm(url, term),
    ]),
  ];
  const visible = sections.filter((_, i) =>
    domain === "finance"
      ? i === 0 || i === sections.length - 1
      : domain !== "academics" || i !== 0,
  );
  const active = domain === "finance" && index < 3 ? 0 : index + 1;
  const label = {
    academics: "Academics",
    finance: "Finance",
    exams: "Exams",
    engagement: "Campus",
  }[domain];
  useLayoutEffect(() => {
    const row = strip.current;
    const current = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (row && current && row.scrollWidth > row.clientWidth) {
      row.scrollLeft =
        current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
    }
  }, [domain, index]);
  return (
    <>
      <SectionPicker
        label={label}
        options={visible}
        current={sections[active][1]}
      />
      <nav
        aria-label={label + " sections"}
        ref={strip}
        className="strip module-tabs sticky top-0 z-10 bg-sys-panel flex items-center overflow-x-auto gap-2 px-4 h-[46px] border-b"
      >
        <div className="flex gap-1 mr-auto">
          {visible.map(([name, url]) => (
            <Link
              key={url}
              className="btn text-sys-secondary"
              href={url}
              aria-current={sections[active][1] === url ? "page" : undefined}
            >
              {name}
            </Link>
          ))}
        </div>
        {extra}
      </nav>
      <div
        className={
          domain === "academics" && index === 1
            ? "h-[calc(100%-46px)] min-w-0"
            : index === -1
              ? "min-w-0"
              : "space-y-6 p-4 md:p-6 min-w-0"
        }
        key={usePathname() + useSearchParams().toString()}
      >
        {children}
      </div>
    </>
  );
}
export function Heading({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex gap-3 items-center justify-between flex-wrap">
      <h2>{title}</h2>
      {children}
    </div>
  );
}
export function Grid({
  heads,
  rows,
  empty = "No records available",
  numeric = false,
  onInspect,
}: {
  heads: string[];
  rows: ReactNode[][];
  empty?: string;
  numeric?: boolean;
  onInspect?: (i: number) => void;
}) {
  const [record, show] = useState<ReactNode[]>();
  const inspect = (i: number) => (onInspect ? onInspect(i) : show(rows[i]));
  return (
    <div className="overflow-auto record-grid">
      {rows.length > 0 && (
        <table
          aria-label={heads.join(", ")}
          className={
            "w-full whitespace-nowrap tabular-nums text-left " +
            (numeric ? "ledger" : "")
          }
        >
          <thead className="bg-sys-surface text-xs text-sys-secondary">
            <tr>
              {heads.map((h) => (
                <th scope="col" key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={i}
                tabIndex={0}
                aria-haspopup="dialog"
                data-row={"grid-" + i}
                onClick={(e) => {
                  if (
                    !(e.target as Element).closest(
                      "a,button,summary,input,select,textarea",
                    )
                  )
                    inspect(i);
                }}
                onKeyDown={(e) => {
                  if (
                    (e.key === "Enter" || e.key === " ") &&
                    e.target === e.currentTarget
                  ) {
                    e.preventDefault();
                    inspect(i);
                  }
                }}
                className="cursor-pointer border-b border-[var(--sys-row-line)] hover:bg-sys-hover"
              >
                {row.map((v, j) => (
                  <td key={j}>
                    <span className="record-label" aria-hidden>
                      {heads[j]}
                    </span>
                    <div className="record-value">{v}</div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {record && (
        <InspectorDrawer title="Record details" close={() => show(undefined)}>
          <DetailLines items={heads.map((h, i) => [h, record[i]])} />
        </InspectorDrawer>
      )}
      {!rows.length && <Empty>{empty}</Empty>}
    </div>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="p-5 text-sys-muted text-center">{children}</p>;
}
export function DetailLines({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="detail-lines mb-5">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
