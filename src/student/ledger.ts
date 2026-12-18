import { dayKey, money, shortDay } from "./data";

type Transaction = {
  id: string;
  reference?: string;
  invoiceId?: string;
  receiptId?: string;
  channel: "Online" | "Offline";
  date: string;
  amount: number;
  status: "Pending" | "Settled" | "Failed" | "Reversed";
  invoice: "Unknown" | "Unavailable" | "Generated";
  receipt: boolean;
};
export type Ledger = {
  label: string;
  clearance: "Clear" | "Pending" | "Unknown";
  StudentPayable: number;
  StudentPaid: number;
  Pending: number;
  Excess: number;
  refunds?: number;
  concessionAmount: number | null;
  installments: Partial<Record<`installmentAmt${number}`, number>>;
  dates: string[];
  transactions: Transaction[];
};
export function canPrint(tx: Transaction) {
  return tx.status === "Settled" && tx.receipt === true;
}
// Compare payments to cumulative charges separately for each ledger.
export function paymentSchedule(ledgers: Ledger[], today: string) {
  let due = 0;
  const future = new Map<number, number>();
  for (const ledger of ledgers) {
    if (ledger.Pending <= 0) continue;
    const charges = ledger.dates.map((date, i) => ({
      day: dayKey(date),
      amount: ledger.installments[`installmentAmt${i + 1}`] ?? NaN,
    }));
    if (
      charges.some((c) => !Number.isFinite(c.day)) ||
      charges.reduce((sum, c) => sum + c.amount, 0) !== ledger.StudentPayable
    )
      return "Confirm the installment schedule with Accounts";
    let paid = ledger.StudentPaid;
    for (const { day, amount } of charges.sort((a, b) => a.day - b.day)) {
      const remaining = Math.max(0, amount - paid);
      paid = Math.max(0, paid - amount);
      if (!remaining) continue;
      if (day <= dayKey(today)) due += remaining;
      else future.set(day, (future.get(day) ?? 0) + remaining);
    }
  }
  const next = Math.min(...future.keys());
  return [
    "Due now " + money(due),
    Number.isFinite(next) &&
      money(future.get(next)!) +
        " due " +
        shortDay(new Date(next).toISOString()),
  ]
    .filter(Boolean)
    .join(" · ");
}

export const duesLabels = {
  not_initiated: "Not initiated",
  pending: "Pending",
  approved: "Approved",
  unknown: "Unknown",
};
