"use client";

import { BookOpen, Building2 } from "lucide-react";
import { useSession } from "@/context/SessionContext";

export function TeachingSwitch({ sidebar = false }: { sidebar?: boolean }) {
  const { session, switchWorkspace, busy, error } = useSession();
  if (!session || (session.role !== "hod" && !session.teachingAsHod))
    return null;
  const teaching = session.teachingAsHod;
  const Icon = teaching ? Building2 : BookOpen;
  const label = teaching ? "Department overview" : "My teaching";
  return (
    <>
      <button
        type="button"
        className={
          sidebar
            ? "side-entry mb-2 text-sys-accent"
            : "btn border text-sys-accent"
        }
        aria-label={label}
        title={label}
        disabled={busy}
        onClick={() => switchWorkspace(teaching ? "department" : "teaching")}
      >
        <Icon size={16} aria-hidden />
        <span>{label}</span>
      </button>
      {!sidebar && error && <p role="alert">{error}</p>}
    </>
  );
}
