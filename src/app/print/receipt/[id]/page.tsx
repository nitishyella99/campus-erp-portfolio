import { officeLedger } from "@/services/office-ledger";
import { readRegister } from "@/services/register";
import { redirect } from "next/navigation";
import { studentRecords } from "@/services/student-records";
import { routeContext } from "@/services/session.service";
import { canPrint } from "@/student/ledger";
import { money } from "@/student/data";
import Link from "next/link";
import Print from "../../Print";
export default async function Page({
  params,
}: PageProps<"/print/receipt/[id]">) {
  const { role, session } = await routeContext("/print/receipt/[id]");
  if (
    role === "office" &&
    session.branch === "cashier" &&
    process.env.CAMPUS_XYZ_PASSWORDS === "true"
  ) {
    const { id } = await params;
    const log = readRegister(session.activeTerm.id);
    const payment = log.find((e) => e.kind === "payment" && e.id === id);
    if (!payment) redirect("/");
    const record = officeLedger(log, payment.batch).payments.find(
      (p) => p.id === id,
    );
    if (!record?.receipt) redirect("/");
    return (
      <main className="mx-auto max-w-xl mt-10 p-8 space-y-4 tabular-nums">
        <h2>Payment receipt</h2>
        <strong>DUPLICATE</strong>
        <p>Receipt {record.receipt}</p>
        <p>Student {record.student}</p>
        <p>
          {session.activeTerm.name} · {payment.batch} · {record.date}
        </p>
        <p>
          {record.mode} · {record.reference}
        </p>
        <p>Settled · {money(Math.round(Number(record.amount) * 100))}</p>
        <Print />
      </main>
    );
  }
  if (role !== "student") redirect("/");
  const { ledgers } = studentRecords(session);
  const { id } = await params;
  const ledger = ledgers.find((l) => l.transactions.some((tx) => tx.id === id)),
    tx = ledger?.transactions.find((r) => r.id === id);
  if (!tx) redirect("/");
  return (
    <main className="mx-auto max-w-xl bg-sys-panel mt-10 p-8 space-y-4 tabular-nums">
      <h2>Payment receipt</h2>
      {role === "student" && tx && canPrint(tx) ? (
        <>
          {tx.receiptId && <p>Receipt {tx.receiptId}</p>}
          <p>
            {session.displayName} · {session.userId}
          </p>
          {tx.invoiceId && <p>Invoice {tx.invoiceId}</p>}
          {tx.reference && <p>Payment reference {tx.reference}</p>}
          <p>
            {session.demo && "Demo · "}
            {ledger?.label} · {tx.date} · {session.activeTerm.name}
          </p>
          <p>
            {tx.channel} · Settled · {money(tx.amount)}
          </p>
          <Print />
        </>
      ) : (
        <p>Receipt unavailable</p>
      )}
      <Link
        className="btn print:hidden"
        href={
          ledger?.label === "Hostel accommodation"
            ? "/finance?tab=hostel"
            : "/finance"
        }
      >
        Back to finance
      </Link>
    </main>
  );
}
