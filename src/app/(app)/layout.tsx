import { moduleLinks } from "@/config/modules";
import { workspace } from "@/services/work";
import { areasFor, access } from "@/services/campus";
import { readRegister, readKeys } from "@/services/register";
import { actionLinks } from "@/services/work";
import { AppShell } from "@/components/shell/AppShell";
import { requireSession } from "@/services/session.service";
import { studentRecords } from "@/services/student-records";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="min-h-dvh bg-sys-canvas p-5 text-sm text-sys-muted">
          Loading your university workspace…
        </main>
      }
    >
      <AuthenticatedLayout>{children}</AuthenticatedLayout>
    </Suspense>
  );
}

async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();
  const log = readRegister(session.activeTerm.id);
  const links = moduleLinks(
    session.role,
    areasFor(session, log).filter(
      (area) =>
        session.role !== "faculty" ||
        (area === "Inventory"
          ? access(session, "inventory_officer", log)
          : area === "Facilities"
            ? access(session, "facilities_manager", log)
            : area === "Accreditation"
              ? access(session, "accreditation_officer", log)
              : true),
    ),
  );
  const seen = readKeys(session.userId, session.activeTerm.id);
  const updates = workspace(session, "/notifications")
    .rows.filter(
      (r) =>
        (!r.mine || r.revision > 1) &&
        (session.role !== "student" ||
          ![
            "feeNotice",
            "examNotice",
            "notice",
            "announcement",
            "campusNotice",
          ].includes(r.kind)),
    )
    .map((r) => r.id + "/" + r.revision)
    .filter((id) => !seen.includes(id));
  const records = session.role === "student" ? studentRecords(session) : null;
  return (
    <AppShell
      key={[
        session.userId,
        session.branch,
        session.semester,
        session.activeTerm.id,
      ].join("/")}
      role={session.role}
      links={links}
      updates={updates}
      actionLinks={actionLinks(session)}
      seen={seen}
      records={records}
    >
      {children}
    </AppShell>
  );
}
import { Suspense } from "react";
