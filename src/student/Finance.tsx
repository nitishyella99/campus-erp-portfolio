"use client";
import { useSubmission } from "@/components/shell/Operations";
import { Ledger } from "./FeeOverview";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { money } from "./data";
import { canPrint, duesLabels, paymentSchedule } from "./ledger";
import { useRecords, Panel, Grid, Heading, Pill } from "./ui";
export default function Finance() {
  const { dues, ledgers, observedOn } = useRecords();
  const params = useSearchParams(),
    tab = params.get("tab");
  return (
    <Panel index={-1} domain="finance">
      <Ledger>
        <div className="divide-y border rounded-lg overflow-hidden">
          <NoDues status={dues} />
          {[
            "Academic tuition",
            "Hostel accommodation",
            ...ledgers
              .filter((l) => /^(Library|Transport)/.test(l.label))
              .map((l) => l.label),
          ].map((name, index) => {
            const ledger = ledgers.find((l) => l.label === name);
            return (
              <details
                key={name}
                open={
                  index === 1
                    ? tab === "hostel"
                    : tab === "academic" || params.has("pay")
                }
              >
                <summary className="cursor-pointer px-4 py-4 hover:bg-sys-hover font-medium">
                  {index > 1 ? name : index ? "Hostel fees" : "Academic fees"}{" "}
                  <span className="float-right text-sys-accent">
                    {ledger
                      ? money(ledger.Pending) + " outstanding"
                      : "Not assessed"}
                  </span>
                  {ledger && ledger.Pending > 0 && (
                    <span className="block clear-both pt-2 text-xs text-sys-secondary">
                      {paymentSchedule([ledger], observedOn)}
                    </span>
                  )}
                </summary>
                <div className="p-4 space-y-4">
                  <FeeLedger
                    name={name}
                    index={index}
                    pay={params.get("pay") === "1"}
                  />
                </div>
              </details>
            );
          })}
        </div>
      </Ledger>
    </Panel>
  );
}
function NoDues({ status }: { status: keyof typeof duesLabels }) {
  const { clearanceSteps } = useRecords();
  const { send, busy, error } = useSubmission();
  return (
    <div className="bg-sys-surface px-4 py-3">
      <Heading title="No dues status">
        <Pill label={duesLabels[status]} />
      </Heading>
      {clearanceSteps ? (
        <div className="space-y-3">
          <ol className="flex flex-wrap gap-4">
            {clearanceSteps.map((step) => (
              <li key={step.action}>
                {step.done ? "✓ " : "○ "}
                {step.action}
              </li>
            ))}
          </ol>
          {status === "not_initiated" && (
            <button
              className="btn primary"
              disabled={busy}
              onClick={() =>
                void send(
                  { kind: "noDues", value: "Student clearance request" },
                  "/finance?tab=dues",
                )
              }
            >
              Start no-dues review
            </button>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      ) : (
        status === "not_initiated" && (
          <p className="mt-2 text-sys-secondary">
            The office has not started your no dues review.
          </p>
        )
      )}
    </div>
  );
}
function FeeLedger({
  name,
  index,
  pay,
}: {
  name: string;
  index: number;
  pay: boolean;
}) {
  const { ledgers, termName, sandboxPayments } = useRecords();
  const { send, busy, error } = useSubmission();
  const l = ledgers.find((x) => x.label === name);
  if (!l)
    return (
      <p role="status">
        No {index ? "hostel" : "academic"} fees assessed for {termName}.
      </p>
    );
  const attempt = l.transactions.find((tx) => tx.status === "Pending");
  return (
    <>
      <Heading title={l.label + " · " + termName}>
        <Pill label={l.clearance} />
      </Heading>
      {(attempt || pay || l.Pending > 0) && (
        <section className="border rounded-lg p-4 space-y-2">
          <h3>Outstanding balance · {money(l.Pending)}</h3>
          {attempt && (
            <p>
              Payment pending · {attempt.id} · {money(attempt.amount)} ·{" "}
              {attempt.date}{" "}
              <Link
                className="btn text-sys-accent"
                href={"/finance?reference=" + encodeURIComponent(attempt.id)}
              >
                View attempt
              </Link>
            </p>
          )}
          {sandboxPayments && !attempt && l.Pending > 0 ? (
            <>
              <p>Test checkout only. No money will be transferred.</p>
              <button
                className="btn primary"
                disabled={busy}
                onClick={() =>
                  void send({
                    kind: "sandboxPayment",
                    ledger: l.label,
                    paise: l.Pending,
                  })
                }
              >
                Simulate payment of {money(l.Pending)}
              </button>
              {error && <p role="alert">{error}</p>}
            </>
          ) : (
            <p className="text-sys-secondary">
              Online payments are unavailable.{" "}
              {attempt
                ? "Wait for Accounts to confirm the existing attempt."
                : "Ask Accounts for offline payment instructions. Keep your payment reference until a receipt is issued."}
            </p>
          )}
          <Link
            className="btn text-sys-accent"
            href="/engagement?tab=support&category=Finance&source=Fee%20ledger"
          >
            Contact Accounts
          </Link>
        </section>
      )}
      {!!l.refunds && (
        <p>Approved refunds reserved for payout · {money(l.refunds)}</p>
      )}
      {l.concessionAmount != null && (
        <p>
          Recorded concession · {money(l.concessionAmount)}. The payable total
          is shown in the ledger.
        </p>
      )}
      <Grid
        numeric
        heads={[
          "Particulars",
          "Student payable",
          "Student paid",
          "Pending",
          "Excess",
          "Concession",
        ]}
        rows={[
          [
            l.label,
            ...[
              l.StudentPayable,
              l.StudentPaid,
              l.Pending,
              l.Excess,
              l.concessionAmount,
            ].map(money),
          ],
        ]}
      />
      {index === 1 && (
        <p className="text-sys-secondary">
          Hostel excess stays on this ledger.{" "}
          {l.Excess > 0 && (
            <Link
              className="text-sys-accent"
              href={
                "/engagement?tab=support&category=Finance&source=" +
                encodeURIComponent("Hostel refund enquiry · " + money(l.Excess))
              }
            >
              Ask about a refund
            </Link>
          )}
        </p>
      )}
      <section>
        <h3>Installment schedule</h3>
        <Grid
          numeric
          heads={["Installment", "Due date", "Amount"]}
          rows={Array.from({ length: l.dates.length }, (_, i) => i + 1).flatMap(
            (n) => {
              const amount = l.installments[`installmentAmt${n}`];
              return amount === undefined
                ? []
                : [[n, l.dates[n - 1] ?? "Unknown", money(amount)]];
            },
          )}
        />
      </section>
      {["Online", "Offline"]
        .filter((channel) =>
          l.transactions.some((tx) => tx.channel === channel),
        )
        .map((channel) => (
          <section key={channel}>
            <h3>{channel} transactions</h3>
            <Grid
              heads={["Date", "Amount", "Settlement", "Invoice", "Receipt"]}
              rows={l.transactions
                .filter((tx) => tx.channel === channel)
                .map((tx) => [
                  tx.date,
                  money(tx.amount),
                  <Pill key="status" label={tx.status} />,
                  tx.invoiceId ?? tx.invoice,
                  canPrint(tx) ? (
                    <Link
                      className="underline"
                      href={"/print/receipt/" + tx.id}
                    >
                      View receipt
                    </Link>
                  ) : (
                    "Unavailable"
                  ),
                ])}
            />
          </section>
        ))}
    </>
  );
}
