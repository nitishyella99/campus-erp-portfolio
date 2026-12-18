import { RolePage } from "@/components/shell/RolePage";
import { workspace } from "@/services/work";
import Home from "@/student/Home";
import { redirect } from "next/navigation";
import { requireSession } from "@/services/session.service";
import { Suspense } from "react";
import { PageLoading } from "@/components/core/PageLoading";
export default function Page(props: PageProps<"/">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <OverviewPage {...props} />
    </Suspense>
  );
}
async function OverviewPage({ searchParams }: PageProps<"/">) {
  const user = await requireSession();
  const restricted = (await searchParams).restricted === "1";
  if (
    !restricted &&
    user.role === "student" &&
    Object.keys(await searchParams).length
  )
    redirect("/");
  return (
    <>
      {restricted && (
        <p role="alert" className="m-4 rounded-lg border p-3">
          Your current role cannot open that page. Choose a service from your
          menu or contact the administrator.
        </p>
      )}
      <RolePage route="/">
        {user.role === "student" && (
          <Home
            pendingRequests={
              workspace(user, "/inbox").rows.filter(
                (row) => row.request && row.status === "Pending",
              ).length
            }
          />
        )}
      </RolePage>
    </>
  );
}
