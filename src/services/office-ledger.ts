import type { Entry } from "./register";

// Credits reduce the latest instalments first. Keep the original assessments
// and the linked adjustment in the register for audit.
export function periodLocked(log: Entry[], date: string) {
  return log.some(
    (e) =>
      e.kind === "periodLock" &&
      e.status === "Completed" &&
      e.fields!.start <= date &&
      e.fields!.end >= date,
  );
}
export function netCharges(log: Entry[]) {
  const credits = new Map<string, number>();
  const key = (e: Entry) => JSON.stringify([e.term, e.owner, e.batch]);
  for (const e of log) {
    if (
      e.kind === "charge" &&
      e.status === "Completed" &&
      e.fields?.direction === "Credit"
    )
      credits.set(
        key(e),
        (credits.get(key(e)) ?? 0) + Math.round(Number(e.value) * 100),
      );
  }
  if (!credits.size) return log;
  const reductions = new Map<string, number>();
  for (const e of log
    .filter(
      (e) =>
        e.kind === "charge" &&
        e.status === "Completed" &&
        e.fields?.direction !== "Credit",
    )
    .sort((a, b) => b.date.localeCompare(a.date))) {
    const credit = credits.get(key(e)) ?? 0;
    if (!credit) continue;
    const amount = Math.round(Number(e.value) * 100);
    reductions.set(e.id, Math.max(0, amount - credit));
    credits.set(key(e), Math.max(0, credit - amount));
  }
  return log
    .filter((e) => e.kind !== "charge" || e.fields?.direction !== "Credit")
    .map((e) =>
      reductions.has(e.id)
        ? { ...e, value: String(reductions.get(e.id)! / 100) }
        : e,
    );
}

// Academic office roles only. Index the term once, even for a whole cohort.
export function officeLedger(log: Entry[], category = "Academic") {
  const matches = new Set<string>(),
    receipts = new Map<string, string>();
  const accounts = new Map<
    string,
    {
      student: string;
      assessed: number;
      paid: number;
      pending: number;
      charges: { date: string; amount: number }[];
    }
  >();
  const completed = netCharges(log).filter((e) => e.status === "Completed");
  const paise = (value: string) => Math.round(Number(value) * 100);
  for (const e of completed) {
    if (e.kind === "reconcile") matches.add(e.batch);
    if (e.kind === "receipt")
      receipts.set(e.batch, e.fields?.receiptId ?? e.value);
    if (e.kind !== "charge" || e.batch !== category) continue;
    const a = accounts.get(e.owner) ?? {
      student: e.owner,
      assessed: 0,
      paid: 0,
      pending: 0,
      charges: [],
    };
    a.charges.push({ date: e.date, amount: paise(e.value) });
    a.assessed += paise(e.value);
    accounts.set(e.owner, a);
  }
  const payments = completed
    .filter((e) => e.kind === "payment" && e.batch === category)
    .map((e) => {
      const failed = e.fields?.attemptStatus === "failed",
        matched = matches.has(e.id);
      const account = accounts.get(e.owner);
      if (account && !failed)
        account[matched ? "paid" : "pending"] += paise(e.value);
      return {
        id: e.id,
        recordedBy: e.history[0].actor,
        matchedBy: completed.find(
          (x) => x.kind === "reconcile" && x.batch === e.id,
        )?.history[0].actor,
        issuedBy: completed.find(
          (x) => x.kind === "receipt" && x.batch === e.id,
        )?.history[0].actor,
        mode: e.fields?.mode ?? e.fields?.channel ?? "Offline",
        counter:e.fields?.counter,
        instrument: e.fields?.instrument,
        cancelled: e.fields?.cancelled === "true",
        student: e.owner,
        amount: e.value,
        date: e.date,
        reference: e.fields?.reference ?? "",
        failure: failed ? e.fields?.failureReason : undefined,
        status: failed
          ? "Failed"
          : !matched
            ? "Pending"
            : receipts.has(e.id)
              ? "Receipted"
              : "Matched",
        receipt: matched && !failed ? receipts.get(e.id) : undefined,
      };
    });
  for (const e of completed)
    if (
      e.kind === "refund" &&
      e.fields?.reserved === "true" &&
      e.batch.startsWith(category + " ")
    ) {
      const account = accounts.get(e.owner);
      if (account) account.paid -= paise(e.fields.amount);
    }
  return {
    payments,
    balances: Array.from(accounts.values(), (a) => {
      // Apply settled money to oldest installments first, as in xyz-finance.
      let credit = a.paid;
      const installments = a.charges
        .sort((a, b) => a.date.localeCompare(b.date))
        .flatMap(({ date, amount }) => {
          const applied = Math.min(amount, credit);
          credit -= applied;
          return amount > applied
            ? [{ date, amount: (amount - applied) / 100 }]
            : [];
        });
      return {
        student: a.student,
        installments,
        assessed: a.assessed / 100,
        paid: a.paid / 100,
        pending: a.pending / 100,
      };
    }),
  };
}
