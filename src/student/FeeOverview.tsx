"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronRight, ReceiptText } from "lucide-react";
import { InspectorDrawer } from "@/components/core/InspectorDrawer";
import { useRecords, Pill, Heading, DetailLines } from "./ui";
import { canPrint } from "./ledger";
import { money, dayKey } from "./data";
export function Ledger({ children }: { children: React.ReactNode }) {
  const { ledgers, termName } = useRecords();
  const reference = useSearchParams().get("reference");
  const [filter, set] = useState("All"),
    [id, open] = useState(reference ?? "");
  if (!ledgers.length)
    return (
      <div className="p-5 space-y-4">
        <Heading title="Fee ledger" />
        {children}
        <p role="status">No fees assessed for {termName}.</p>
      </div>
    );
  const all = ledgers
    .flatMap((l) =>
      l.transactions.map((tx) => ({
        tx,
        l,
        i: l.label === "Hostel accommodation" ? 1 : 0,
        due:
          tx.status === "Pending" && l.Pending > 0 ? l.dates.at(-1) : undefined,
      })),
    )
    .sort((a, b) => dayKey(b.due ?? b.tx.date) - dayKey(a.due ?? a.tx.date));
  const rows = all.filter((r) => filter === "All" || r.l.label === filter);
  const selectedLedgers = ledgers.filter(
    (ledger) => filter === "All" || ledger.label === filter,
  );
  const choice = all.find((r) => r.tx.id === id);
  return (
    <div className="py-6 px-4 md:px-6 space-y-5">
      <Heading title="Fee ledger">
        <select
          aria-label="Fee type"
          className="btn border bg-sys-panel"
          value={filter}
          onChange={(e) => set(e.target.value)}
        >
          <option>All</option>
          {ledgers.map((l) => (
            <option value={l.label} key={l.label}>
              {l.label}
            </option>
          ))}
        </select>
      </Heading>
      <dl
        className="grid sm:grid-cols-3 rounded-xl bg-sys-surface border divide-y sm:divide-y-0 sm:divide-x"
        aria-live="polite"
      >
        {(
          [
            ["Payable", "StudentPayable"],
            ["Paid", "StudentPaid"],
            ["Outstanding", "Pending"],
          ] as const
        ).map(([label, key]) => (
          <div
            key={key}
            className="flex sm:block items-center justify-between py-3 px-4"
          >
            <dt className="text-sys-secondary text-xs">{label}</dt>
            <dd className="sm:mt-1 text-base sm:text-lg font-semibold tabular-nums">
              {money(
                selectedLedgers.reduce((sum, ledger) => sum + ledger[key], 0),
              )}
            </dd>
          </div>
        ))}
      </dl>
      {children}
      <h3 className="font-semibold">Transactions</h3>
      {!rows.length ? (
        <p role="status">No transactions for this selection.</p>
      ) : (
        <div className="overflow-auto record-grid fee-records">
          <table aria-label="Fee transactions" className="w-full text-left">
            <thead className="text-xs text-sys-secondary bg-sys-surface">
              <tr>
                <th>Receipt / Invoice ID</th>
                <th>Fee term / Description</th>
                <th>Due / Paid date</th>
                <th className="text-right">Amount</th>
                <th>Status</th>
                <th className="text-right">Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ tx, l, due }) => (
                <tr
                  key={tx.id}
                  onClick={() => open(tx.id)}
                  className="cursor-pointer"
                >
                  <td className="font-mono text-xs text-sys-secondary">
                    <span className="record-label" aria-hidden>
                      Reference
                    </span>
                    {tx.receiptId ?? tx.reference ?? tx.id}
                  </td>
                  <td className="py-2">
                    <span className="record-label" aria-hidden>
                      Fee
                    </span>
                    <div className="font-medium">{l.label}</div>
                    <div className="text-xs text-sys-muted">
                      {termName} · {tx.channel}
                    </div>
                  </td>
                  <td className="text-sys-secondary">
                    <span className="record-label" aria-hidden>
                      Due / paid
                    </span>
                    {due ? "Due " + due : tx.date}
                  </td>
                  <td className="text-right font-medium">
                    <span className="record-label" aria-hidden>
                      Amount
                    </span>
                    {money(tx.amount)}
                  </td>
                  <td>
                    <span className="record-label" aria-hidden>
                      Status
                    </span>
                    <Pill
                      label={
                        due
                          ? "Payment pending"
                          : tx.status === "Settled"
                            ? "Paid"
                            : tx.status
                      }
                    />
                  </td>
                  <td>
                    <button
                      className="btn ml-auto text-sys-secondary"
                      data-row={tx.id}
                      aria-label={
                        (canPrint(tx) ? "Receipt" : "Details") + " for " + tx.id
                      }
                    >
                      <ReceiptText size={14} />
                      {canPrint(tx) ? "Receipt" : "Details"}
                      <ChevronRight size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sys-muted text-xs">
        Transaction references are shown until an invoice or receipt is issued.
      </p>
      {choice && (
        <InspectorDrawer
          title={
            canPrint(choice.tx) ? "Payment receipt" : "Transaction details"
          }
          close={() => open("")}
        >
          <DetailLines
            items={[
              ["Reference", choice.tx.id],
              ["Description", choice.l.label],
              ["Term", termName],
              ["Channel", choice.tx.channel],
              ["Transaction date", choice.tx.date],
              ["Amount", money(choice.tx.amount)],
              ["Settlement", choice.tx.status],
              ["Balance due", money(choice.l.Pending)],
              ["Payment reference", choice.tx.reference ?? choice.tx.id],
              ["Invoice", choice.tx.invoiceId ?? choice.tx.invoice],
              [
                "Receipt",
                canPrint(choice.tx)
                  ? (choice.tx.receiptId ?? "Available")
                  : "Unavailable",
              ],
            ]}
          />
          <Link
            className="btn text-sys-accent"
            href={
              "/engagement?tab=support&category=Finance&source=Payment&reference=" +
              encodeURIComponent(choice.tx.id)
            }
          >
            Ask about this payment
          </Link>
          {canPrint(choice.tx) && (
            <Link
              className="btn primary"
              href={"/print/receipt/" + choice.tx.id}
            >
              View printable receipt
            </Link>
          )}
          <Link
            className="btn ml-1"
            href={choice.i ? "/finance?tab=hostel" : "/finance?tab=academic"}
          >
            Fee breakdown
          </Link>
        </InspectorDrawer>
      )}
    </div>
  );
}
