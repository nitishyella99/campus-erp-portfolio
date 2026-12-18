import {
  balance,
  clearance,
  installmentState,
  settlementAction,
  waiverFlow,
} from "@/config/workflows/finance.flow";
import type {
  FeeHead,
  LedgerEntry,
  WaiverRequest,
  ClearanceStatus,
} from "@/types/finance";
import type { StudentScope, TransitionInput } from "@/types/workflow";
import { transition } from "./blocker.service";

function installment(
  scope: StudentScope,
  head: FeeHead,
  dueOn: string,
): LedgerEntry {
  return {
    id: "entry-" + head.id,
    state: "due",
    data: {
      ...scope,
      head,
      installment: 1,
      dueOn,
      paidPaise: 0,
      waivedPaise: 0,
    },
    blockers: [],
    audit: [],
  };
}
export class FinanceService {
  private entries: LedgerEntry[];
  private waiver: WaiverRequest;
  constructor(readonly scope: StudentScope) {
    const first = installment(
      scope,
      {
        id: "tuition",
        kind: "tuition",
        currency: "INR",
        amountPaise: 12_500_000,
      },
      "2026-11-15",
    );
    this.entries = [first];
    this.waiver = {
      id: "waiver-demo",
      state: "draft",
      data: { ...scope, entryId: first.id, amountPaise: 50_000 },
      blockers: [],
      audit: [],
    };
  }
  async getLedger(): Promise<LedgerEntry[]> {
    return structuredClone(this.entries);
  }
  async getWaiver(): Promise<WaiverRequest> {
    return structuredClone(this.waiver);
  }
  async getClearance(): Promise<ClearanceStatus> {
    return clearance(this.scope, this.entries);
  }
  // Internal idempotent posting from condonation approval.
  postFee(head: FeeHead, dueOn: string) {
    if (!Number.isSafeInteger(head.amountPaise) || head.amountPaise <= 0)
      throw Error("Invalid fee");
    if (!this.entries.some((e) => e.data.head.id === head.id))
      this.entries.push(installment(this.scope, { ...head }, dueOn));
  }
  private adjust(
    id: string,
    amount: number,
    waiver: boolean,
    input: TransitionInput,
    now: Date,
  ) {
    const index = this.entries.findIndex((e) => e.id === id);
    const entry = this.entries[index];
    if (!entry) throw Error("Unknown installment");
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > balance(entry))
      throw Error("Invalid amount in paise");
    const field = waiver ? "waivedPaise" : "paidPaise";
    const updated = {
      ...entry,
      data: { ...entry.data, [field]: entry.data[field] + amount },
    };
    const action = settlementAction(installmentState(updated), waiver);
    this.entries[index] = transition(
      updated,
      [action],
      { ...input, action: action.id },
      now,
    );
  }
  async pay(
    id: string,
    amountPaise: number,
    input: Omit<TransitionInput, "action">,
    now = new Date(),
  ) {
    this.adjust(id, amountPaise, false, { ...input, action: "pay" }, now);
    return this.getClearance();
  }
  async dispatchWaiver(input: TransitionInput, now = new Date()) {
    const next = transition(this.waiver, waiverFlow, input, now);
    if (next.state === "approved")
      this.adjust(next.data.entryId, next.data.amountPaise, true, input, now);
    this.waiver = next;
    return this.getWaiver();
  }
}
