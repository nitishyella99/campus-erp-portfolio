import { Suspense } from "react";
import { PageLoading } from "@/components/core/PageLoading";
import { RolePage } from "@/components/shell/RolePage";
import Exams from "@/student/Exams";
export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <RolePage route="/exams/results">
        <Exams />
      </RolePage>
    </Suspense>
  );
}
