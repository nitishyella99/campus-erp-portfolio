import { routeContext } from "@/services/session.service";
import { Account } from "@/components/shell/Account";
import { Suspense } from "react";
import { PageLoading } from "@/components/core/PageLoading";

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <AccountPage />
    </Suspense>
  );
}
async function AccountPage() {
  await routeContext("/account");
  return <Account />;
}
