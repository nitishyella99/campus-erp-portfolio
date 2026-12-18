import Link from "next/link";
import { routeContext } from "@/services/session.service";
import { studentRecords } from "@/services/student-records";
import { workspace } from "@/services/work";
import { canPrint } from "@/student/ledger";
import { money } from "@/student/data";
import { Grid, Empty } from "@/student/ui";
import { Suspense } from "react";
import { PageLoading } from "@/components/core/PageLoading";
export default function Documents(props: PageProps<"/documents">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <DocumentsPage {...props} />
    </Suspense>
  );
}
async function DocumentsPage({ searchParams }: PageProps<"/documents">) {
  const { session } = await routeContext("/documents");
  const data = studentRecords(session);
  const type = (await searchParams).type;
  const grade = workspace(session, "/exams").rows.find(
    (r) =>
      r.kind === "transcript" &&
      r.status !== "Rejected" &&
      r.status !== "Withdrawn",
  );
  const eligible = data.marksComplete || data.result.released === "allowed";
  const groups = [
    {
      type: "certificates",
      name: "Certificates",
      files: data.certificates.map((c) => [
        "Bonafide · " + c.template,
        c.issued.slice(0, 10),
        "/print/certificate/" + c.id,
      ]),
      action: data.requests.some(
        (r) =>
          r.kind === "document" && ["Pending", "Submitted"].includes(r.status),
      )
        ? "View active request"
        : "Office requests",
      href: "/engagement?tab=documents",
    },
    {
      type: "receipts",
      name: "Payment receipts",
      files: data.ledgers.flatMap((l) =>
        l.transactions
          .filter(canPrint)
          .map((t) => [
            l.label +
              " · " +
              money(t.amount) +
              " · " +
              (t.receiptId ?? t.reference ?? t.id),
            t.date,
            "/print/receipt/" + t.id,
          ]),
      ),
      action: "View ledger",
      href: "/finance",
    },
    {
      type: "ticket",
      name: "Hall ticket",
      files:
        data.ticket.released === "allowed"
          ? [
              [
                "Regular examination",
                data.ticket.issued.slice(0, 10),
                "/print/hall-ticket/" + data.ticketId,
              ],
            ]
          : [],
      action: "Check eligibility",
      href: "/exams?tab=timetable",
    },
    {
      type: "grades",
      name: data.demo ? "Grade sheets" : "Marks statements",
      files:
        eligible && grade?.status === "Completed"
          ? [
              [
                "Semester " + session.semester,
                grade.updated.slice(0, 10),
                "/print/transcript/" + grade.id,
              ],
            ]
          : [],
      action: grade
        ? "Track request"
        : eligible
          ? data.demo
            ? "Request grade sheet"
            : "Request marks statement"
          : "Check results",
      href: grade
        ? "/inbox?id=" + grade.id
        : eligible
          ? "/exams?tab=work&action=transcript"
          : "/exams/results",
    },
  ];
  const selected = groups.find((g) => g.type === type);
  const files = (selected ? [selected] : groups).flatMap((g) => g.files);
  return (
    <div className="p-5 space-y-5">
      <h2>Documents · Semester {session.semester}</h2>
      <nav aria-label="Document categories" className="flex flex-wrap gap-2">
        {[{ name: "All documents", type: "" }, ...groups].map((g) => (
          <Link
            key={g.name}
            aria-current={
              (selected?.type ?? "") === g.type ? "page" : undefined
            }
            className={
              "btn " +
              ((selected?.type ?? "") === g.type ? "bg-sys-active" : "")
            }
            href={g.type ? "/documents?type=" + g.type : "/documents"}
          >
            {g.name}
          </Link>
        ))}
      </nav>
      {files.length ? (
        <Grid
          heads={["Document", "Date", "Access"]}
          rows={files.map(([name, date, url]) => [
            name,
            date,
            <Link key={url} className="btn text-sys-accent" href={url}>
              Open for print
            </Link>,
          ])}
        />
      ) : (
        <Empty>
          No documents released in this category for the selected term.
        </Empty>
      )}
      <div className="flex gap-2 flex-wrap">
        {(selected ? [selected] : groups).map((g) => (
          <Link key={g.href} className="btn border" href={g.href}>
            {g.action}
          </Link>
        ))}
      </div>
    </div>
  );
}
