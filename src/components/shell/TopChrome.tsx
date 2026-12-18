import type { UserRole } from "@/types/roles";
import { activeLink, type Item } from "@/config/modules";
import { routeTitles, type Route } from "@/config/navigation";
import { SidebarToggle } from "@/components/icons";
import Link from "next/link";
import { useRef } from "react";

import { Bell, Plus, UserRound, LogOut, ArrowRight } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useSession, ThemeToggle } from "@/context/SessionContext";

export interface TopChromeProps {
  role: UserRole;
  links: readonly Item[];
  unread: number;
}

function ProfilePreview() {
  const { session } = useSession();
  const panel = useRef<HTMLDivElement>(null);
  if (!session) return null;
  const { displayName, userId, branch, semester, role, activeTerm } = session;
  const [year, month] = activeTerm.startsOn.split("-").map(Number);
  const start = month >= 7 ? year : year - 1;
  const details = [
    ...(year?[["Academic year", start + " – " + (start + 1)]]:[]),
    ["Term", activeTerm.name],
    ...(role === "student"
      ? [
          ["Branch", branch],
          ["Semester", String(semester)],
        ]
      : [["Department", session.department]]),
  ];
  return (
    <>
      <button
        className="btn"
        aria-label="My profile"
        title="My profile"
        popoverTarget="profile-preview"
      >
        <UserRound size={14} />
      </button>
      <div
        ref={panel}
        id="profile-preview"
        popover="auto"
        role="region"
        aria-label="Profile summary"
        className="fixed inset-auto top-[50px] right-4 m-0 w-[320px] max-w-[calc(100vw-32px)] max-h-[calc(100dvh-66px)] overflow-auto rounded-xl border bg-sys-popover text-sys-primary shadow-lg"
      >
        <div className="flex items-center gap-3 p-4 border-b">
          <span className="grid place-items-center size-10 shrink-0 rounded-full bg-sys-accent-tint text-sys-accent">
            <UserRound size={20} />
          </span>
          <div className="min-w-0 break-words">
            <p className="font-semibold">{displayName}</p>
            <p className="mt-1 text-xs text-sys-secondary capitalize">
              {userId} · {role.replaceAll("_", " ")}
            </p>
          </div>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 p-4 tabular-nums">
          {details.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-sys-secondary">{label}</dt>
              <dd className="text-right font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <Link
          href="/account"
          className="flex items-center justify-between border-t px-4 py-3 font-medium text-sys-accent hover:bg-sys-hover"
          onClick={() => panel.current?.hidePopover()}
        >
          View full profile <ArrowRight size={15} />
        </Link>
      </div>
    </>
  );
}

export function TopChrome({
  role,
  links,
  unread,
  flip,
  create,
}: TopChromeProps & {
  flip: () => void;
  create?: () => void;
}) {
  const { session, busy, logout } = useSession(),
    path = usePathname();
  const q = useSearchParams();
  const { parent, child } = activeLink(links, path, q);
  const title =
    child?.[0] ?? parent?.label ?? routeTitles[path as Route] ?? "Campus ERP";
  return (
    <header className="sticky top-0 z-20 bg-sys-surface flex h-[42px] shrink-0 border-b items-center gap-1 sm:gap-2 pl-2 pr-2 sm:pr-3 text-sys-secondary">
      <button
        className="btn md:hidden"
        aria-label="Toggle sidebar"
        onClick={flip}
      >
        <SidebarToggle size={16} />
      </button>
      <h1 className="sr-only">{title}</h1>
      <Link
        href="/account?section=preferences"
        title="Change academic term"
        className="btn text-xs truncate"
      >
        {session?.activeTerm.name}
      </Link>
      <span className="flex-1" />
      {role === "student" && path !== "/account" && (
        <Link
          className="btn hidden lg:flex text-xs"
          href={
            "/engagement?tab=support&category=" +
            (path.startsWith("/finance")
              ? "Finance"
              : path.startsWith("/exams")
                ? "Examination"
                : path.startsWith("/engagement")
                  ? "Leave"
                  : "Attendance") +
            "&source=" +
            encodeURIComponent(title)
          }
        >
          Help
        </Link>
      )}
      {role === "student" && path === "/inbox" && (
        <Link
          aria-label="New request"
          className="btn primary hidden sm:flex"
          href="/engagement?tab=support"
        >
          <Plus size={14} />
          <span className="hidden lg:inline">New request</span>
        </Link>
      )}{" "}
      {create && (
        <button
          className="btn primary text-xs"
          aria-label="New reminder"
          onClick={create}
        >
          <Plus size={14} />
          <span className="hidden md:inline">New reminder · temporary</span>
        </button>
      )}
      <ThemeToggle />
      <Link
        href="/notifications"
        className="btn"
        aria-label={"Notifications · " + unread + " unread"}
      >
        <Bell size={14} />
        {unread > 0 && (
          <span className="text-xs text-sys-accent" aria-live="polite">
            {unread}
          </span>
        )}
      </Link>
      <span className="h-4 border-l mx-1" />
      {session && <ProfilePreview key={path + q.toString()} />}
      <button
        className="btn"
        aria-label="Sign out"
        title="Sign out"
        disabled={busy}
        onClick={() => void logout()}
      >
        <LogOut size={14} />
      </button>
    </header>
  );
}
