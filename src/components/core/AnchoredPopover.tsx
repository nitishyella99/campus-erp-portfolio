"use client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check } from "@/components/icons";
export function AnchoredPopover<T extends string>({
  label,
  value,
  options,
  onChange,
  children,
  icon,
  className = "btn",
  slot,
  onOpen,
}: {
  label: string;
  value: string;
  options: readonly T[];
  onChange: (v: T) => void;
  children: ReactNode;
  icon?: (v: T) => ReactNode;
  className?: string;
  slot?: string;
  onOpen?: () => void;
}) {
  const [open, set] = useState(false),
    anchor = useRef<HTMLButtonElement>(null),
    menu = useRef<HTMLDivElement>(null);
  function close() {
    set(false);
    const row = anchor.current?.closest<HTMLElement>("[data-row]");
    (row ?? anchor.current)?.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    if (!open) return;
    const el = menu.current!,
      button = anchor.current!;
    function place() {
      const box = button.getBoundingClientRect(),
        row = button.closest("[data-row]")?.getBoundingClientRect() ?? box;
      const above =
        row.bottom + el.offsetHeight > innerHeight - 6 &&
        row.top > el.offsetHeight;
      el.style.left =
        Math.max(6, Math.min(innerWidth - el.offsetWidth - 6, box.left)) + "px";
      el.style.top =
        Math.max(
          6,
          Math.min(
            innerHeight - 6 - el.offsetHeight,
            above ? row.top - el.offsetHeight : row.bottom,
          ),
        ) + "px";
      el.style.transformOrigin = above ? "bottom left" : "top left";
    }
    place();
    (
      el.querySelector<HTMLButtonElement>("[aria-checked=true]") ??
      el.querySelector("button")
    )?.focus({ preventScroll: true });
    function outside(e: Event) {
      if (!el.contains(e.target as Node) && !button.contains(e.target as Node))
        set(false);
    }
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("focusin", outside);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("focusin", outside);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);
  return (
    <>
      <button
        type="button"
        ref={anchor}
        className={className}
        data-slot={slot}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          if (!open) onOpen?.();
          set(!open);
        }}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div
            className="issue-picker fixed z-[600] p-1 rounded-lg border bg-sys-popover text-sys-primary w-52 max-h-[80dvh] overflow-auto"
            role="menu"
            aria-label={label}
            ref={menu}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                e.preventDefault();
                close();
              }
              if (["ArrowDown", "ArrowUp"].includes(e.key)) {
                e.preventDefault();
                const buttons = Array.from(
                  menu.current!.querySelectorAll("button"),
                );
                buttons[
                  (buttons.indexOf(e.target as HTMLButtonElement) +
                    (e.key === "ArrowDown" ? 1 : -1) +
                    buttons.length) %
                    buttons.length
                ].focus();
              }
            }}
          >
            {options.map((o) => (
              <button
                role="menuitemradio"
                key={o}
                aria-checked={o === value}
                className="w-full justify-start h-8 px-2 gap-2 rounded-md hover:bg-sys-hover focus-visible:bg-sys-active focus-visible:outline-none"
                onClick={() => {
                  close();
                  onChange(o);
                }}
              >
                {icon?.(o)}
                {o}
                {o === value && <Check className="ml-auto" />}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
