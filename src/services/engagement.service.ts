import {
  engagementFlow,
  policies,
  slaState,
} from "@/config/workflows/engagement.flow";
import type {
  CampusRequest,
  Notice,
  RequestCategory,
} from "@/types/engagement";
import type { StudentScope, TransitionInput } from "@/types/workflow";
import { transition } from "./blocker.service";

export class EngagementService {
  private requests = new Map<RequestCategory, CampusRequest>();
  constructor(private readonly scope: StudentScope) {
    for (const category of Object.keys(policies) as RequestCategory[]) {
      this.requests.set(category, {
        id: category + "-demo",
        state: "draft",
        data: { ...scope, category, subject: "Demo " + category, dueAt: null },
        blockers: [],
        audit: [],
      });
    }
  }
  async getRequests(now = new Date()) {
    return Array.from(this.requests.values(), (r) => ({
      ...structuredClone(r),
      sla: slaState(r, now),
    }));
  }
  async getNotices(): Promise<Notice[]> {
    return [
      {
        id: "notice-demo",
        termId: this.scope.termId,
        title: "Term schedule available",
        publishedAt: "2026-07-01T00:00:00Z",
      },
    ];
  }
  async dispatchRequest(
    category: RequestCategory,
    input: TransitionInput,
    now = new Date(),
  ): Promise<CampusRequest> {
    const request = this.requests.get(category);
    if (!request) throw Error("Unknown request");
    const next = transition(request, engagementFlow(category), input, now);
    if (next.state === "submitted")
      next.data = {
        ...next.data,
        dueAt: new Date(
          now.getTime() + policies[category].responseHours * 3600000,
        ).toISOString(),
      };
    this.requests.set(category, next);
    return structuredClone(next);
  }
}
