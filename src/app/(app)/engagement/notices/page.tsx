import { Suspense } from "react";
import { PageLoading } from "@/components/core/PageLoading";
import { RolePage } from "@/components/shell/RolePage";
import Engagement from "@/student/Engagement";
export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <RolePage route="/engagement/notices">
        <Engagement />
      </RolePage>
    </Suspense>
  );
}
