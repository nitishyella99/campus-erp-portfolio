import { RolePage } from "@/components/shell/RolePage";
import Academics from "@/student/Academics";
import { Suspense } from "react";
import { PageLoading } from "@/components/core/PageLoading";
export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <RolePage route="/academics">
        <Academics />
      </RolePage>
    </Suspense>
  );
}
