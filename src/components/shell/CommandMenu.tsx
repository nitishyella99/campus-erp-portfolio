"use client";
import { useLayoutEffect, useRef } from "react";
import { Command as Menu } from "cmdk";
import { ArrowRight, Search, SlidersHorizontal } from "lucide-react";
import {
  PriorityGlyph,
  StatusGlyph,
  type Priority,
  type Status,
} from "@/glyphs";
import * as Icon from "@/components/icons";
const symbols: [RegExp, typeof Icon.Home][] = [
  [/overview|dashboard/i, Icon.Home],
  [/notif|notice|announcement/i, Icon.Bell],
  [/schedule|calendar|timetable|holiday/i, Icon.Calendar],
  [/inbox/i, Icon.Inbox],
  [/attendance|percent/i, Icon.Percent],
  [/assignment|assessment|coursework|submission/i, Icon.Clipboard],
  [/academic|course|subject/i, Icon.Academics],
  [/exam|quiz|marks|result|grade/i, Icon.Exams],
  [/financ|payment|fee|ledger|receipt|waiver/i, Icon.Finance],
  [/career|placement|recruit/i, Icon.Briefcase],
  [/document|certificate|form|transcript/i, Icon.FileText],
  [/support|help|request|engagement/i, Icon.Conversation],
  [/preference|setting|admin/i, Icon.Display],
  [/security|permission/i, Icon.Lock],
  [/profile|account|student|faculty/i, Icon.Person],
  [/campus|hostel|department|facility/i, Icon.CampusBuilding],
  [/report|activity|analytics/i, Icon.Report],
  [/action|new|apply/i, Icon.Compose],
];
function CommandIcon({ label, kind }: { label: string; kind: string }) {
  const Symbol =
    symbols.find(([pattern]) =>
      pattern.test(kind + " " + label.split(" · ")[0]),
    )?.[1] ?? Icon.Notes;
  return <Symbol size={14} className="text-sys-secondary" />;
}
export type Command = { label: string; kind: string; run: () => void };
export function CommandMenu({
  commands,
  title,
  close,
}: {
  commands: Command[];
  title: string;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    const trigger = document.activeElement;
    el.showModal();
    el.querySelector("input")?.focus();
    return () => {
      el.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      className="commands"
      ref={dialog}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <Menu loop label={title} className="p-1.5 flex flex-col h-full">
        <div className="flex items-center gap-3 h-11 border-b px-3 shrink-0 text-sys-muted">
          <Search size={16} />
          <Menu.Input
            className="flex-1 outline-none text-sys-primary min-w-0"
            placeholder={title}
            aria-label={title}
          />
          <kbd>Esc</kbd>
        </div>
        <Menu.List className="overflow-auto pt-1">
          <Menu.Empty className="p-5 text-sys-secondary">
            No matching commands
          </Menu.Empty>
          {commands.map(({ label, kind, run }, i) => (
            <Menu.Item
              key={i}
              value={
                (kind === "Status" || kind === "Priority" ? "Change " : "") +
                kind +
                " " +
                label
              }
              onSelect={() => {
                close();
                run();
              }}
              className="flex items-center gap-3 h-9 px-3 cursor-pointer rounded-md data-[selected=true]:bg-sys-active"
            >
              {kind === "Status" ? (
                <StatusGlyph value={label as Status} />
              ) : kind === "Priority" ? (
                <PriorityGlyph value={label as Priority} />
              ) : kind === "Filter" ? (
                <SlidersHorizontal size={14} />
              ) : (
                <CommandIcon label={label} kind={kind} />
              )}
              <span className="text-xs w-16 shrink-0 text-sys-muted">
                {kind}
              </span>
              <span className="truncate flex-1">{label}</span>
              <ArrowRight size={13} className="text-sys-muted" />
            </Menu.Item>
          ))}
        </Menu.List>
      </Menu>
    </dialog>
  );
}
