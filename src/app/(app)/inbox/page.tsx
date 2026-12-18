import { snapshot } from "@/student/data";
import { routeContext } from "@/services/session.service";
import { Inbox } from "@/components/shell/WorkspaceViews";

import { workspace } from "@/services/work";
import { Suspense } from "react";
import { PageLoading } from "@/components/core/PageLoading";

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <InboxPage />
    </Suspense>
  );
}
async function InboxPage() {
  const { session } = await routeContext("/inbox");
  const now = new Date(
    snapshot(session.activeTerm.id === "term-spring" ? 1 : 0),
  );
  now.setUTCDate(now.getUTCDate() - ((now.getUTCDay() + 6) % 7));
  return (
    <Inbox
      week={now.toISOString().slice(0, 10)}
      rows={workspace(session, "/inbox").rows}
    />
  );
}
