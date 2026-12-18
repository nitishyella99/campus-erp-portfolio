import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { issuesFor } from "@/config/triage";
import { demoEnabled, type Session } from "@/services/session.service";
import { workspace } from "@/services/work";
import { snapshot } from "@/student/data";
import { StaffQueue } from "./StaffQueue";
export type Task = {
  icon: LucideIcon;
  label: string;
  detail: string;
  href: string;
  count?: number;
};

export function TaskLink({ task }: { task: Task }) {
  return (
    <Link
      href={task.href}
      className="flex items-center gap-3 border-t py-3 px-1 hover:bg-sys-hover group"
    >
      <task.icon
        size={18}
        className="text-sys-secondary shrink-0"
        aria-hidden
      />
      <span className="flex-1 min-w-0 break-words">
        <span className="font-medium group-hover:text-sys-accent">
          {task.label}
        </span>
        <span className="block text-sys-secondary mt-1">{task.detail}</span>
      </span>
      {task.count !== undefined && (
        <strong className="text-sys-accent tabular-nums">{task.count}</strong>
      )}
      <ChevronRight
        size={16}
        aria-hidden
        className="text-sys-secondary shrink-0"
      />
    </Link>
  );
}

export function StaffDashboard({
  session,
  title,
  buttons,
  metrics,
  summary,
  context,
  tasks,
  shortcuts,
  empty,
  children,
}: {
  session: Session;
  title: string;
  buttons: ReactNode;
  metrics: { label: string; detail: string | number; href: string }[];
  summary: string;
  context?: string;
  tasks: Task[];
  shortcuts: Task[];
  empty: string;
  children?: ReactNode;
}) {
  const admin = session.role === "system_admin";
  const announcement = workspace(session, "/").announcement;
  const date = snapshot(session.activeTerm.id === "term-spring" ? 1 : 0);
  return (
    <section data-view="record">
      <StaffQueue items={issuesFor(session, "/")} route="/" title={title}>
        <div className="p-4 sm:p-6 space-y-6 max-w-6xl mx-auto">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg">Welcome, {session.displayName}</h2>
              <p className="text-sys-secondary">
                {new Date(date).toLocaleDateString("en-GB", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  timeZone: "UTC",
                })}{" "}
                · {session.department} {demoEnabled() && "· Demo"}
              </p>
              {context && <p className="text-sys-secondary">{context}</p>}
            </div>
            <div className="flex gap-2 flex-wrap">{buttons}</div>
          </header>
          <nav
            aria-label={summary}
            className="staff-summary grid rounded-lg border bg-sys-surface py-3 gap-y-3"
          >
            {metrics.map((m) => (
              <Link
                key={m.label}
                href={m.href}
                className="px-4 py-1 hover:text-sys-accent"
              >
                <span className="block text-sys-secondary">{m.label}</span>
                <strong className="text-lg tabular-nums break-words">
                  {m.detail}
                </strong>
              </Link>
            ))}
          </nav>
          {announcement && <p className="break-words">{announcement}</p>}
          <div className="grid lg:grid-cols-2 gap-7">
            <section className="min-w-0">
              <h2 className="mb-3">Needs attention</h2>
              {tasks.map((t) => (
                <TaskLink key={t.href} task={t} />
              ))}
              {!tasks.length && (
                <p className="text-sys-secondary py-3 border-t">{empty}</p>
              )}
              <h2 className="mt-6 mb-3">
                {admin
                  ? "Account directory"
                  : session.role === "hod"
                    ? "Find a student"
                    : "Student accounts"}
              </h2>
              <form
                action={admin ? "/operations/users" : "/students"}
                role="search"
                className="flex flex-wrap items-end gap-2"
              >
                <label className="flex-1 min-w-36">
                  {admin
                    ? "Account ID, role or department"
                    : "Student name, ID or department"}
                  <input className="field w-full mt-2" type="search" name="q" />
                </label>
                <button className="btn border" type="submit">
                  {admin ? "Find account" : "Find student"}
                </button>
              </form>
              {children}
            </section>
            <section className="min-w-0">
              <h2 className="mb-3">Quick actions</h2>
              {shortcuts.map((t) => (
                <TaskLink key={t.href} task={t} />
              ))}
            </section>
          </div>
        </div>
      </StaffQueue>
    </section>
  );
}
