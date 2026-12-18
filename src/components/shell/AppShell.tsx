"use client";
import { permission, type Route } from "@/config/navigation";
import type { StudentRecords } from "@/services/student-records";
import { WorkspaceContext, type IssueState } from "./WorkspaceContext";
import { NewIssue } from "./NewIssue";
import { useSession } from "@/context/SessionContext";
import { useState, useEffect } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Sidebar, type SidebarProps } from "./Sidebar";
import { TopChrome, type TopChromeProps } from "./TopChrome";
import { CommandMenu } from "./CommandMenu";
import { useKeyboard } from "./keyboard";
import { Demo, type RequestRow } from "@/student/ui";
import type { Overview } from "@/services/overview";
import { landing, actions, tabs } from "@/student/data";
export interface AppShellProps extends Pick<TopChromeProps, "role"> {
  updates: string[];
  children: React.ReactNode;
  seen: string[];
  records: StudentRecords | null;
  links: SidebarProps["links"];
  actionLinks: SidebarProps["links"];
}
export function AppShell(props: AppShellProps) {
  const [open, setOpen] = useState(false),
    [collapsed, toggle] = useState(false),
    [requests, save] = useState<RequestRow[]>(props.records?.requests ?? []),
    [read, update] = useState<number[]>(
      () =>
        props.records?.noticeKeys.flatMap((k, i) =>
          props.seen.includes(k) ? [i] : [],
        ) ?? [],
    );
  const [dismissed, saveUpdates] = useState<string[]>([]);
  const updates = props.updates.filter((id) => !dismissed.includes(id));
  const [ready, activate] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => activate(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    function mark(e: Event) {
      saveUpdates((current) => [...current, (e as CustomEvent).detail]);
    }
    window.addEventListener("campus-read", mark);
    return () => window.removeEventListener("campus-read", mark);
  }, []);
  const [readError, fail] = useState("");
  const router = useRouter(),
    path = usePathname(),
    student = props.role === "student";
  const staffDashboard = ["accounts_officer", "hod", "system_admin"].includes(
    props.role,
  );
  const { session } = useSession();
  const [state, setState] = useState<IssueState>({ created: [], changes: {} });
  const [creating, create] = useState(false);
  const params = useSearchParams();
  const board =
    session?.demo &&
    !student &&
    path === "/" &&
    (params.has("view") || params.has("item"));
  const [results, setResults] = useState<Overview["search"]>([]);
  const [message, status] = useState("");
  async function search() {
    setOpen(true);
    setResults([]);
    status("Searching records…");
    try {
      const res = await fetch("/api/search", { cache: "no-store" });
      if (res.status === 401) return window.location.replace("/login");
      if (!res.ok) throw Error();
      const data = await res.json();
      if (
        !session ||
        data.actor !== session.userId ||
        data.term !== session.activeTerm.id
      )
        return window.location.reload();
      setResults(data.items);
      status("");
    } catch {
      status("Records unavailable. Reopen search to retry.");
    }
  }
  const key = "campus-nav/" + session?.userId;
  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    function restore() {
      try {
        toggle(media.matches && localStorage.getItem(key) === "collapsed");
      } catch {
        toggle(false);
      }
    }
    const frame = requestAnimationFrame(restore);
    media.addEventListener("change", restore);
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener("change", restore);
    };
  }, [key]);
  function flip() {
    toggle(!collapsed);
    if (window.innerWidth >= 768) {
      try {
        localStorage.setItem(key, collapsed ? "expanded" : "collapsed");
      } catch {}
    } else
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLElement>(
            collapsed
              ? '[aria-label="Toggle sidebar"]'
              : '[aria-label="Close sidebar"]',
          )
          ?.focus(),
      );
  }
  useKeyboard(
    (key) => {
      if (key === "command") search();
      if (key === "[") flip();
      if (key === "j" || key === "k") {
        const rows = Array.from(
          document.querySelectorAll<HTMLElement>("main [data-row]"),
        ).filter(
          (el) =>
            !el.parentElement?.closest("[data-row]") &&
            el.getClientRects().length > 0,
        );
        const i = rows.findIndex((el) => el === document.activeElement);
        rows[
          Math.max(
            0,
            Math.min(
              rows.length - 1,
              i === -1 && key === "k"
                ? rows.length - 1
                : i + (key === "j" ? 1 : -1),
            ),
          )
        ]?.focus();
      }
    },
    board ? "shell" : "all",
  );
  const views = [
    ...props.links,
    ...props.links.flatMap((l) =>
      (l.children ?? []).map(([label, href]) => ({ label, href })),
    ),
    ...(student ? [] : [{ label: "Notifications", href: "/notifications" }]),
  ];
  const commands = views
    .filter(
      (view, index) =>
        views.findIndex(
          (v) => v.href === view.href && v.label === view.label,
        ) === index,
    )
    .map((l) => ({
      label: l.label,
      kind: "View",
      run: () => router.push(l.href),
    }));
  for (const r of results)
    commands.push({
      kind: r.kind,
      label: r.label + " · " + r.detail,
      run: () => router.push(r.href),
    });
  for (const link of props.actionLinks)
    commands.push({
      label: link.label,
      kind: "Action",
      run: () => router.push(link.href),
    });
  if (board)
    commands.push({
      label: "New reminder",
      kind: "Action",
      run: () => create(true),
    });
  if (student && props.records) {
    for (const [label, url] of [
      ...Object.entries(landing).map(([domain, name]) => [name, "/" + domain]),
      ...Object.values(tabs).flat(),
      ...actions.filter(([name]) => name !== "Exam Form"),
      ["New Document Request", "/engagement?new=document"],
      ["Academic Calendar", "/calendar"],
      ["Unread Notices", "/engagement/notices"],
      ["All Notices", "/engagement/notices?filter=all"],
      ["Exam Timetable", "/exams?tab=timetable"],
      ["Weekly Timetable", "/academics?tab=schedule"],
      ["Upcoming Assignments", "/academics?tab=assessment"],
    ])
      if (
        !views.some((v) => v.href === url && v.label === label) &&
        permission(props.role, url.split("?")[0] as Route).allowed
      )
        commands.push({ label, kind: "Record", run: () => router.push(url) });
  }
  return (
    <WorkspaceContext.Provider
      value={{
        commands,
        open,
        close: () => setOpen(false),
        state,
        update: setState,
      }}
    >
      <Demo.Provider
        value={{
          records: props.records,
          requests,
          add: (r) => save((prev) => [r, ...prev]),
          read,
          mark: async (id) => {
            fail("");
            try {
              const res = await fetch("/api/notifications", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  id: props.records?.noticeKeys[id],
                  actor: session?.userId,
                  term: session?.activeTerm.id,
                }),
              });
              if (res.status === 401) return window.location.replace("/login");
              if (!res.ok) throw Error();
              update((prev) => (prev.includes(id) ? prev : [...prev, id]));
            } catch {
              fail("Could not mark notice as read. Try again.");
            }
          },
        }}
      >
        {!ready && (
          <div
            role="status"
            className="fixed z-50 top-2 left-1/2 -translate-x-1/2 rounded-lg bg-sys-panel px-4 py-2 shadow border text-sm"
          >
            Loading workspace controls…
          </div>
        )}
        <div
          aria-busy={!ready}
          data-student={student || undefined}
          data-staff-dashboard={staffDashboard || undefined}
          className="flex h-dvh overflow-hidden py-2 pr-2"
        >
          <a
            className="student-skip"
            href={student ? "#student-content" : "#staff-content"}
          >
            Skip to main content
          </a>
          <Sidebar
            links={props.links}
            collapsed={collapsed}
            search={search}
            flip={flip}
          />
          <main
            className={
              "workspace-panel relative flex-1 min-w-0 flex flex-col rounded-[8px] border bg-sys-panel overflow-hidden " +
              (collapsed ? "ml-2 max-md:[interactivity:inert]" : "max-md:ml-2")
            }
          >
            {readError && <p role="alert">{readError}</p>}
            {open && message && (
              <span className="sr-only" role="status">
                {message}
              </span>
            )}
            <TopChrome
              links={props.links}
              unread={
                updates.length +
                (props.records?.notices.length ?? 0) -
                read.length
              }
              create={board ? () => create(true) : undefined}
              role={props.role}
              flip={flip}
            />
            <div
              key={path}
              id={student ? "student-content" : "staff-content"}
              tabIndex={-1}
              className="overflow-auto flex-1"
            >
              {props.children}
            </div>
          </main>
        </div>
        {creating && session && (
          <NewIssue
            nextId={143 + state.created.length}
            session={session}
            close={() => create(false)}
            onCreate={(issue) => {
              setState((prev) => ({
                ...prev,
                created: [issue, ...prev.created],
              }));
              create(false);
              router.push("/?item=" + issue.id);
            }}
          />
        )}
        {open && !board && (
          <CommandMenu
            title={message || "Search pages, records and actions"}
            commands={commands}
            close={() => setOpen(false)}
          />
        )}
      </Demo.Provider>
    </WorkspaceContext.Provider>
  );
}
