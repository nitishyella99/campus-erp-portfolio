import { Suspense } from "react";
import { PageLoading } from "@/components/core/PageLoading";
import { RolePage } from "@/components/shell/RolePage";
import Finance from "@/student/Finance";
export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <RolePage route="/finance">
        <Finance />
      </RolePage>
    </Suspense>
  );
}
