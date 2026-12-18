import { routeContext } from "@/services/session.service";
import { campusData } from "@/services/campus";
import { readRegister } from "@/services/register";
import { Campus } from "@/components/shell/Campus";
import { Suspense } from "react";
import { PageLoading } from "@/components/core/PageLoading";
export default function Page() {
  return <Suspense fallback={<PageLoading />}><CampusPage /></Suspense>;
}
async function CampusPage() {
  const { session } = await routeContext("/campus");
  return (
    <Campus data={campusData(session, readRegister(session.activeTerm.id))} />
  );
}
