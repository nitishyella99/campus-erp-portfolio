import { redirect } from "next/navigation";
import { studentRecords } from "@/services/student-records";
import { routeContext } from "@/services/session.service";

import Print from "../../Print";
import Link from "next/link";
export default async function Page({
  params,
}: PageProps<"/print/hall-ticket/[id]">) {
  const { role, session } = await routeContext("/print/hall-ticket/[id]");
  if (role !== "student") redirect("/");
  const { ticket, ticketId, examDates, schedules } = studentRecords(session);
  if ((await params).id !== ticketId) redirect("/");
  return (
    <main className="mx-auto max-w-xl bg-sys-panel mt-10 p-8 space-y-4">
      <h2>Hall ticket</h2>
      {role === "student" && ticket?.released === "allowed" ? (
        <>
          <p>
            {session.displayName} · {session.userId} · {session.branch}
          </p>
          <p>
            {session.activeTerm.name} · Regular · {ticketId}
          </p>
          {schedules
            .flatMap((s) => s.record.subjects.Regular ?? [])
            .map((i) => (
              <p key={i}>{examDates[i].join(" · ")}</p>
            ))}
          <p>
            Released {ticket.issued.slice(0, 10)}
            {session.demo && " · Campus ERP demo"}
          </p>
          <Print label="Print hall ticket" />
        </>
      ) : (
        <p>Not yet released</p>
      )}
      <Link className="btn" href="/exams?tab=timetable">
        Back to timetable
      </Link>
    </main>
  );
}
