import { TeachingSwitch } from "./TeachingSwitch";
﻿import Link from "next/link";
import { useState, useEffect } from "react";
import { activeLink, type Item } from "@/config/modules";
import { usePathname, useSearchParams } from "next/navigation";
import {
  FileCheck2,
  FileBadge,
  Megaphone,
  ClipboardCheck,
  NotebookPen,
  GraduationCap,
  ShieldCheck,
  CircleHelp,
  CalendarDays,
  LayoutDashboard,
  Folder,
  Building2,
  BriefcaseBusiness,
  FileText,
  Inbox,
  Bell,
  Users,
  User,
  ChevronRight,
  ChartColumn,
  Settings,
  BookOpen,
  ClipboardList,
  Wallet,
  MessagesSquare,
  Files,
  Search,
  X,
} from "lucide-react";
import { SidebarToggle } from "@/components/icons";
import { Brand } from "@/components/core/Brand";
import { useSession } from "@/context/SessionContext";

export interface SidebarProps {
  links: readonly Item[];
  collapsed: boolean;
  search: () => void;
  flip: () => void;
}
const icons: Record<string, typeof Files> = {
  "/": LayoutDashboard,
  planning: CalendarDays,
  eligibility: ClipboardCheck,
  operations: Users,
  moderation: FileCheck2,
  publication: Megaphone,
  revaluation: MessagesSquare,
  certificates: FileBadge,
  workload: BriefcaseBusiness,
  courses: BookOpen,
  attendance: ClipboardCheck,
  assignments: NotebookPen,
  duties: GraduationCap,
  campus: Building2,
  preferences: Settings,
  security: ShieldCheck,
  help: CircleHelp,
  career: BriefcaseBusiness,
  documents: FileText,
  support: MessagesSquare,
  activity: ChartColumn,
  "/inbox": Inbox,
  "/calendar": CalendarDays,
  "/students": Users,
  "/notifications": Bell,
  "/account": User,
  "/reports": ChartColumn,
  "/administration": Settings,
  "/academics": BookOpen,
  "/exams": ClipboardList,
  "/finance": Wallet,
  "/engagement": MessagesSquare,
};
export function Sidebar({ links, collapsed, search, flip }: SidebarProps) {
  const path = usePathname(),
    { session, error } = useSession();
  const params = useSearchParams();
  const { parent: active, child } = activeLink(links, path, params);

  const key = "campus-sections/" + session?.userId;
  const [expanded, set] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
        if (saved && typeof saved === "object") set(saved);
      } catch {}
    });
    return () => cancelAnimationFrame(frame);
  }, [key]);
  const current = child?.[1];
  useEffect(() => {
    if (!current || !active) return;
    const frame = requestAnimationFrame(() =>
      set((prev) => ({ ...prev, [active.href]: true })),
    );
    return () => cancelAnimationFrame(frame);
  }, [current, active]);
  function render(link: SidebarProps["links"][number]) {
    const Icon = icons[link.icon ?? link.href] ?? Folder;
    const children = link.children ?? [];
    const open = expanded[link.href] ?? active === link;
    return (
      <div key={link.href}>
        <div className="flex items-center">
          <Link
            className={
              "side-entry min-w-0 " +
              (active === link && child
                ? "bg-sys-accent-tint text-sys-accent"
                : "")
            }
            aria-label={link.label}
            title={link.label}
            href={link.href}
            onClick={dismiss}
            aria-current={active === link && !child ? "page" : undefined}
          >
            <Icon size={14} />
            <span className="truncate" title={link.label}>
              {link.label}
            </span>
          </Link>
          {!!children.length && (
            <button
              className="btn"
              aria-label={"Toggle " + link.label}
              aria-expanded={open}
              onClick={() => {
                const next = { ...expanded, [link.href]: !open };
                set(next);
                try {
                  localStorage.setItem(key, JSON.stringify(next));
                } catch {}
              }}
            >
              <ChevronRight size={13} className={open ? "rotate-90" : ""} />
            </button>
          )}
        </div>
        {open &&
          children.map(([name, url]) => (
            <Link
              key={url}
              href={url}
              onClick={dismiss}
              className="side-entry text-xs"
              aria-current={child?.[1] === url ? "page" : undefined}
            >
              <span title={name} className="ml-5 truncate">
                {name}
              </span>
            </Link>
          ))}
      </div>
    );
  }
  function dismiss() {
    if (window.innerWidth < 768) flip();
  }
  const faculty = session?.role === "faculty";
  const split = links.findIndex((l) => l.label === "Leave & Workload");
  return (
    <>
      <div
        className={
          collapsed
            ? "hidden md:block w-[60px] shrink-0"
            : "hidden md:block w-[264px] shrink-0"
        }
      />
      <nav
        aria-label="Campus"
        onKeyDown={(e) => {
          if (e.key === "Escape") dismiss();
        }}
        className={
          "fixed inset-y-0 left-0 z-[96] w-[264px] px-3 py-4 bg-sys-canvas overflow-auto flex flex-col " +
          (collapsed
            ? "compact-sidebar max-md:shadow-sm"
            : "max-md:-translate-x-full max-md:[interactivity:inert]")
        }
      >
        <div className="sidebar-brand flex items-center mb-5 px-2">
          <Brand />
          <button
            className="btn hidden md:flex ml-auto"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-keyshortcuts="["
            aria-expanded={!collapsed}
            onClick={flip}
          >
            <SidebarToggle size={16} />
          </button>
          <button
            className="md:hidden btn ml-auto"
            aria-label="Close sidebar"
            onClick={flip}
          >
            <X size={14} />
          </button>
        </div>
        <button
          className="side-entry mb-3"
          aria-label="Search campus"
          aria-keyshortcuts="Control+k Meta+k"
          title="Search campus"
          onClick={() => {
            dismiss();
            search();
          }}
        >
          <Search size={14} />
          <span>Search campus</span>
          <kbd className="ml-auto">Ctrl K</kbd>
        </button>
        <TeachingSwitch sidebar />
        {(faculty
          ? ["Workspace", "Teaching", "Administration", "Account"]
          : ["Workspace", "Modules", "Account"]
        ).map((group) => (
          <div
            key={group}
            className={
              "sidebar-group " + (group === "Account" ? "mt-auto pt-4" : "mb-4")
            }
          >
            {group !== "Workspace" && (
              <h2 className="px-2 text-xs uppercase text-sys-muted mb-1">
                {group}
              </h2>
            )}
            {links
              .filter((l, i) =>
                group === "Workspace"
                  ? l.workspace
                  : group === "Account"
                    ? l.href.startsWith("/account")
                    : !l.workspace &&
                      !l.href.startsWith("/account") &&
                      (!faculty ||
                        (group === "Teaching" ? i < split : i >= split)),
              )
              .map(render)}
          </div>
        ))}
        {error && <p role="alert">{error}</p>}
      </nav>
    </>
  );
}
