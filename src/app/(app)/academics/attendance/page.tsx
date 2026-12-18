import { Suspense } from "react";
import { PageLoading } from "@/components/core/PageLoading";
import { RolePage } from "@/components/shell/RolePage";
import Academics from "@/student/Academics";
export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <RolePage route="/academics/attendance">
        <Academics />
      </RolePage>
    </Suspense>
  );
}
