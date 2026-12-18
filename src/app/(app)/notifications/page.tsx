import { routeContext } from "@/services/session.service";
import { Inbox } from "@/components/shell/WorkspaceViews";

import { workspace } from "@/services/work";
import { readKeys } from "@/services/register";
import { Suspense } from "react";
import { PageLoading } from "@/components/core/PageLoading";
export default function Page() {
  return <Suspense fallback={<PageLoading />}><NotificationsPage /></Suspense>;
}
async function NotificationsPage() {
  const { session } = await routeContext("/notifications");
  return (
    <Inbox
      notifications
      seen={readKeys(session.userId, session.activeTerm.id)}
      rows={workspace(session, "/notifications").rows}
    />
  );
}
