"use client";
import { useLayoutEffect, useRef } from "react";
import { X } from "@/components/icons";
export interface InspectorDrawerProps {
  title: string;
  wide?: boolean;
  children?: React.ReactNode;
  close?: () => void;
}
export function InspectorDrawer({
  title,
  children,
  wide,
  close,
}: InspectorDrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const trigger = document.activeElement;
    el.showModal();
    el.focus();
    return () => {
      el.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      style={wide ? { width: "min(1100px, calc(100vw - 16px))" } : undefined}
      className="inspector ml-auto my-auto mr-2 w-[380px] max-w-[calc(100vw-16px)] h-[calc(100dvh-16px)] max-h-none rounded-r-lg border-l bg-sys-panel text-sys-primary"
      aria-label={title}
      ref={ref}
      onCancel={close}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === ref.current) {
          e.preventDefault();
          close?.();
        }
      }}
      tabIndex={-1}
      onClick={(e) => {
        if (e.target === ref.current) close?.();
      }}
    >
      <div className="p-5 min-h-full break-words">
        <div className="flex items-center justify-between border-b pb-3 mb-4">
          <h2>{title}</h2>
          <button className="btn" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
