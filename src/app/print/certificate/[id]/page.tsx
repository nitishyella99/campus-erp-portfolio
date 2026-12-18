import { directory } from "@/services/accounts";
import { readRegister } from "@/services/register";
import { persona, routeContext } from "@/services/session.service";
import { studentRecords } from "@/services/student-records";
import { redirect } from "next/navigation";
import Link from "next/link";
import Print from "../../Print";
export default async function Page({
  params,
}: PageProps<"/print/certificate/[id]">) {
  const { session: viewer } = await routeContext("/print/certificate/[id]");
  const { id } = await params;
  let session = viewer;
  if (
    viewer.role === "office" &&
    viewer.branch === "registrar" &&
    process.env.CAMPUS_XYZ_PASSWORDS === "true"
  ) {
    const log = readRegister(viewer.activeTerm.id);
    const cert = log.find(
      (e) =>
        e.kind === "certificate" && e.id === id && e.status === "Completed",
    );
    const source =
      cert && log.find((e) => e.kind === "document" && e.id === cert.target);
    const owner =
      source &&
      directory(log).find(
        (a) => a.userId === source.owner && a.role === "student",
      );
    if (!owner) redirect("/");
    session = persona(owner, viewer.activeTerm);
  }
  if (session.role !== "student") redirect("/");
  const certificate = studentRecords(session).certificates.find(
    (c) => c.id === id,
  );
  if (!certificate) redirect("/");
  return (
    <main className="p-8 max-w-xl mx-auto space-y-5 bg-sys-panel mt-10">
      <h1>Bonafide certificate</h1>
      <p>
        {session.demo && "Demo · "}
        {certificate.template}
      </p>
      <p>
        {session.displayName} ({session.userId}) is enrolled in {session.branch}
        , semester {session.semester}, for {session.activeTerm.name}.
      </p>
      <p>Issued {certificate.issued.slice(0, 10)}</p>
      <p className="break-all">Reference · {certificate.id}</p>
      <p>{session.demo && "Demo copy only. "}No digital signature.</p>
      <Print label="Print certificate" />
      <Link
        className="btn print:hidden"
        href={
          viewer.role === "office"
            ? "/campus?area=Registrar"
            : "/engagement?tab=documents"
        }
      >
        Back to documents
      </Link>
    </main>
  );
}
