"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ChevronRight,
  CircleHelp,
  LogOut,
  Settings,
  ShieldCheck,
  UserRound,
  CalendarDays,
  Monitor,
  Keyboard,
  MessagesSquare,
} from "lucide-react";

import { useSession, ThemeToggle } from "@/context/SessionContext";
import { useState, type ReactNode } from "react";

const pages = [
  ["profile", "My Profile", UserRound],
  ["preferences", "Preferences", Settings],
  ["security", "Account & security", ShieldCheck],
  ["help", "Help & support", CircleHelp],
] as const;

function Row({
  icon: Icon,
  title,
  detail,
  children,
}: {
  icon: typeof Settings;
  title: string;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-4 py-5 border-b">
      <Icon size={17} className="text-sys-secondary" />
      <div className="flex-1 min-w-40">
        <strong>{title}</strong>
        <p className="mt-1 text-sys-secondary">{detail}</p>
      </div>
      {children}
    </div>
  );
}

export function Account() {
  const { session: s, logout, busy, error, switchTerm } = useSession();
  const section = useSearchParams().get("section");
  const [id, title, Icon] = pages.find(([key]) => key === section) ?? pages[0];
  if (!s) return null;
  const academicTerms = s.terms?.length ? s.terms : [s.activeTerm];
  const student = s.role === "student";
  const role = s.role === "office" ? s.department : s.role.replaceAll("_", " ");
  const profile = [
    ["Account ID", s.userId],
    ["Role", role],
    [
      s.role === "office" ? "Campus" : "Department",
      s.role === "office" ? "HYD" : s.department,
    ],
    ...(student ? [["Semester", String(s.semester)]] : []),
    ["Academic term", s.activeTerm.name],
  ];
  return (
    <div className="max-w-[760px] mx-auto px-5 sm:px-10 py-8 sm:py-12">
      <div className="flex items-center gap-2 text-xs text-sys-secondary mb-3">
        <Icon size={15} /> Account
      </div>
      <h2 className="text-2xl font-semibold tracking-tight mb-6">{title}</h2>
      {id === "profile" && (
        <>
          <div className="flex items-center gap-4 pb-6 border-b">
            <span className="grid place-items-center rounded-full bg-sys-accent-tint text-sys-accent size-14 shrink-0 text-lg font-semibold">
              {s.displayName
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0])
                .join("")}
            </span>
            <div>
              <p className="font-medium text-base">{s.displayName}</p>
              <p className="mt-1 text-sys-secondary">
                {s.userId} ·{" "}
                {s.role === "office" ? s.department : s.branch}
                {student && " · Semester " + s.semester}
              </p>
            </div>
          </div>
          <dl className="py-3">
            {profile.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[40%_1fr] py-3">
                <dt className="text-sys-secondary">{label}</dt>
                <dd className="font-medium capitalize">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="border-t pt-3">
            {pages.slice(1).map(([key, label, Glyph]) => (
              <Link
                className="flex items-center gap-3 py-3 px-2 -mx-2 rounded-md hover:bg-sys-hover"
                key={key}
                href={"/account?section=" + key}
              >
                <Glyph className="text-sys-secondary" size={16} />
                {label}
                <ChevronRight className="ml-auto text-sys-muted" size={14} />
              </Link>
            ))}
          </div>
        </>
      )}
      {id === "preferences" && (
        <div className="border-t">
          <Row
            icon={Monitor}
            title="Appearance"
            detail="Switch between light and dark on this device."
          >
            <ThemeToggle />
          </Row>
          <Row
            icon={CalendarDays}
            title="Academic term"
            detail="Choose which semester’s records to show across Campus ERP."
          >
            <select
              className="border rounded-md px-3 py-2 bg-sys-panel"
              aria-label="Active term"
              disabled={busy || academicTerms.length < 2}
              value={s.activeTerm.id}
              onChange={(e) =>
                switchTerm(academicTerms[e.target.selectedIndex])
              }
            >
              {academicTerms.map((t) => (
                <option value={t.id} key={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Row>
        </div>
      )}
      {id === "security" && (
        <div className="border-t">
          <Row
            icon={UserRound}
            title="Signed in as"
            detail={s.displayName + " · " + s.userId}
          />
          {s.demo && (
            <Row
              icon={ShieldCheck}
              title="Shared demo account"
              detail="Use synthetic information only. Anyone with access to this demo can select a role."
            />
          )}
          <Row
            icon={LogOut}
            title="End this session"
            detail="Sign out before switching accounts or leaving a shared device."
          >
            <button className="btn border" disabled={busy} onClick={logout}>
              Sign out
            </button>
          </Row>
        </div>
      )}
      {id === "help" && (
        <div className="border-t">
          <Row
            icon={Keyboard}
            title="Keyboard shortcuts"
            detail="Use these shortcuts outside text fields."
          />
          {[
            ["Search campus", "Ctrl / ⌘ + K"],
            ["Next or previous record", "J / K"],
            ["Toggle sidebar", "["],
            ["Close a dialog", "Esc"],
          ].map(([label, keys]) => (
            <div
              key={label}
              className="flex items-center justify-between py-3 border-b"
            >
              {label}
              <kbd>{keys}</kbd>
            </div>
          ))}
          <Row
            icon={CalendarDays}
            title="Looking for another semester?"
            detail="Change the academic term in Preferences."
          >
            <Link
              className="btn text-sys-accent"
              href="/account?section=preferences"
            >
              Preferences <ChevronRight size={14} />
            </Link>
          </Row>
          {(student || s.role === "faculty") && (
            <Row
              icon={MessagesSquare}
              title="Contact support"
              detail="Send a question or follow up on an existing request."
            >
              <Link
                className="btn text-sys-accent"
                href={
                  student ? "/engagement?tab=support" : "/operations/support"
                }
              >
                Open support <ChevronRight size={14} />
              </Link>
            </Row>
          )}
        </div>
      )}
      {error && (
        <p className="mt-4" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
