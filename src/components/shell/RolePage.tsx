import { ManagementDashboard } from "./ManagementDashboard";
import { FacultyReports } from "./FacultyReports";
import { FacultyToday } from "@/components/shell/Faculty";
import { serviceReport } from "@/services/campus";
import { readRegister } from "@/services/register";
import { ServiceReport } from "./ServiceReport";
import Link from "next/link";
import { overview } from "@/services/overview";
import { snapshot } from "@/student/data";
import { routeContext } from "@/services/session.service";
import type { Route } from "@/config/navigation";
import { workspace } from "@/services/work";
import { OperationsTable } from "./OperationsTable";
import { Operations } from "./Operations";
export async function RolePage({
  route,
  children,
}: {
  route: Route;
  children?: React.ReactNode;
}) {
  const { session, title, view } = await routeContext(route);
  const student = session.role === "student",
    home = route === "/";
  if (home && session.role === "faculty")
    return <FacultyToday session={session} title={title} />;
  if (home && (session.role === "hod" || session.role === "system_admin"))
    return <ManagementDashboard session={session} title={title} />;
  if (student && route.split("/").length > 2)
    return <section data-view={view}>{children}</section>;
  const data = workspace(session, route);
  const scope = session.department + " · " + session.activeTerm.name;
  if (
    !student &&
    route === "/exams/marks" &&
    session.role !== "exam_controller"
  ) {
    const { profiles } = overview(session);
    const body = profiles.flatMap((p) =>
      p.lines
        .filter((l) => l.kind === "Progress")
        .map((l) => [p.id, l.label, ...l.fields!]),
    );
    return (
      <OperationsTable
        managementRole={
          session.role === "hod" || session.role === "system_admin"
            ? session.role
            : undefined
        }
        scope={scope}
        section="marks"
        title="Internal marks"
        forms={data.forms}
        rows={data.rows}
        profiles={profiles}
        tables={[
          {
            name: "Marks progress",
            kind: "Progress",
            heads: [
              "Student",
              "Course",
              "Stage",
              "Internal / " +
                (data.forms.find((f) => f.kind === "marks")?.max ?? 20),
              "Submitted by",
              "Verification time",
            ],
            body,
            tags: body.map((r) => [r[2]]),
          },
        ]}
      />
    );
  }
  if (route === "/settings")
    return (
      <OperationsTable
        managementRole={
          session.role === "hod" || session.role === "system_admin"
            ? session.role
            : undefined
        }
        scope={scope}
        section="announcements"
        title="Announcements"
        forms={data.forms.filter((f) => f.kind === "settings")}
        rows={data.rows.filter((r) => r.kind === "settings")}
        profiles={[]}
        tables={[
          {
            name: "Institution notices",
            heads: ["Notice", "Audience", "Published"],
            body: data.rows
              .filter((r) => r.kind === "settings")
              .map((r) => [r.value, "Institution", r.updated]),
          },
        ]}
      />
    );
  if (route === "/administration")
    return (
      <>
        <OperationsTable
          managementRole={
            session.role === "hod" || session.role === "system_admin"
              ? session.role
              : undefined
          }
          scope={scope}
          section="users"
          title="Account directory"
          forms={data.forms}
          rows={data.rows}
          profiles={[]}
          tables={[
            {
              name: "Accounts",
              heads: ["Account and role", "Department", "Access"],
              body: data.info,
              details: data.accountDetails,
              tags: data.info.map((r) => [r[2]]),
            },
          ]}
        />
      </>
    );
  const report = route === "/reports" ? overview(session) : null;
  const metrics =
    route === "/reports"
      ? serviceReport(session, readRegister(session.activeTerm.id))
      : [];
  const totals = report
    ? report.stats.map((m) => ({
        area: session.role === "system_admin" ? "Institution" : "Academics",
        measure: m.label,
        total: m.detail,
        href: m.href,
        context: m.hint,
      }))
    : [];
  const activity = (
    <>
      {(metrics.length > 0 || totals.length > 0) && (
        <ServiceReport
          metrics={[...totals, ...metrics]}
          scope={
            scope +
            " · " +
            snapshot(session.activeTerm.id === "term-spring" ? 1 : 0)
          }
        />
      )}
      <Operations data={data} home={home} student={student}>
        {student ? children : null}
      </Operations>
    </>
  );
  if (report && session.role === "faculty")
    return (
      <section data-view={view}>
        <FacultyReports
          key={session.activeTerm.id}
          rows={report.performance}
          scope={scope}
          reference={report.reference}
        />
        <details className="max-w-6xl mx-auto px-4 sm:px-6 pb-6">
          <summary className="cursor-pointer py-3 border-t text-sys-accent">
            Activity report &amp; export
          </summary>
          {activity}
        </details>
      </section>
    );
  return (
    <section data-view={view}>
      {session.role === "faculty" && route === "/exams" && (
        <Link
          className="btn border m-4 text-sys-accent"
          href="/operations/duties"
        >
          Completed exams · Question papers & marks
        </Link>
      )}
      {activity}
    </section>
  );
}
