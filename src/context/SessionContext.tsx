"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { sessionKey, type Session } from "@/config/personas";
import type { UserRole } from "@/types/roles";
import type { Term } from "@/types/academics";
import { Moon, Sun } from "@/components/icons";
interface SessionActions {
  session: Session | null;
  busy: boolean;
  error: string;
  loginAsRole: (role: UserRole, userId: string) => Promise<void>;
  loginWithCredentials: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  switchWorkspace: (view: "teaching" | "department") => Promise<void>;
  switchTerm: (term: Term) => Promise<void>;
}
const Context = createContext<SessionActions | null>(null);
export function useSession() {
  const value = useContext(Context);
  if (!value) throw Error("SessionProvider required");
  return value;
}
function mirror(session: Session | null) {
  try {
    if (session) localStorage.setItem(sessionKey, JSON.stringify([session.userId, session.role, session.activeTerm.id]));
    else localStorage.removeItem(sessionKey);
  } catch {
    /* Cookie remains authoritative when storage is disabled. */
  }
}
export function SessionProvider({
  initial,
  children,
}: {
  initial: Session | null;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    mirror(initial);
    function sync(e: StorageEvent) {
      if (e.key === sessionKey) {
        document.body.hidden = true;
        window.location.replace(e.newValue ? "/" : "/login");
      }
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) {
        document.body.hidden = true;
        window.location.reload();
      }
    }
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", restore);
    };
  }, [initial]);
  async function update(data: Record<string, string>, destination: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        if (res.status === 401 && data.action === "term") {
          window.location.replace("/login");
          return;
        }
        setError(
          data.action === "credentials"
            ? "Check your sign-in details."
            : "Session update failed. Try again.",
        );
        setBusy(false);
        return;
      }
      const next = await res.json();
      document.body.hidden = true;
      mirror(next);
      window.location.replace(destination);
    } catch {
      setBusy(false);
      setError("Could not reach Campus ERP. Try again.");
    }
  }
  return (
    <Context.Provider
      value={{
        session: initial,
        busy,
        error,
        loginAsRole: (role, userId) =>
          update({ action: "role", role, userId }, "/"),
        loginWithCredentials: (identifier, password) =>
          update({ action: "credentials", identifier, password }, "/"),
        logout: () => update({ action: "logout" }, "/login"),
        switchWorkspace: (view) => update({ action: "workspace", view }, "/"),
        switchTerm: (term) => {
          const url = new URL(window.location.href);
          url.searchParams.delete("term");
          for (const key of [
            "course",
            "id",
            "action",
            "target",
            "notice",
            "item",
          ])
            url.searchParams.delete(key);
          return update(
            { action: "term", term: term.id },
            url.pathname + url.search,
          );
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function ThemeToggle() {
  return (
    <button
      className="btn text-sys-secondary"
      aria-label="Toggle theme"
      title="Toggle theme"
      onClick={() => {
        const dark = document.documentElement.classList.toggle("dark");
        try {
          localStorage.setItem("campus_theme", dark ? "dark" : "light");
        } catch {}
      }}
    >
      <Moon className="theme-moon" />
      <Sun className="theme-sun" />
    </button>
  );
}
