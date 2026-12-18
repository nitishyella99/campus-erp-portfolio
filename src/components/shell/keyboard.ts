import { useEffect } from "react";
export function useKeyboard(
  handle: (key: string) => void,
  scope: "all" | "shell" | "board" = "all",
) {
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.altKey ||
        document.querySelector("dialog.commands[open]")
      )
        return;
      const el = e.target,
        key = e.key.toLowerCase();
      if (!(el instanceof Element)) return;
      if ((e.ctrlKey || e.metaKey) && key === "k" && scope !== "board") {
        e.preventDefault();
        handle("command");
        return;
      }
      if (document.querySelector("dialog[open], [popover]:popover-open")) return;
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        el.closest(
          "[role=menu],input,textarea,select,option,[contenteditable],[role=textbox],[role=combobox],[data-matrix-grid]",
        )
      )
        return;
      if (
        (scope === "shell" && key !== "[") ||
        (scope === "board" && key === "[")
      )
        return;
      if (key === "enter" && el.closest("button,a,summary")) return;
      if (["j", "k", "enter", "s", "p", "[", "escape"].includes(key)) {
        e.preventDefault();
        handle(key);
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [handle, scope]);
}
