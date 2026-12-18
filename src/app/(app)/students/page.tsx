import { routeContext } from "@/services/session.service";
import { Directory } from "@/components/shell/WorkspaceViews";
import Link from "next/link";
import { overview } from "@/services/overview";
import { Suspense } from "react";
import { PageLoading } from "@/components/core/PageLoading";

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <StudentsPage />
    </Suspense>
  );
}

async function StudentsPage() {
  const { session } = await routeContext("/students");
  return (
    <>
      {session.role === "faculty" && (
        <Link
          className="btn border text-sys-accent mx-5 mt-5"
          href="/operations/advising"
        >
          Class averages & rankings
        </Link>
      )}
      <Directory profiles={overview(session).profiles} />
    </>
  );
}
