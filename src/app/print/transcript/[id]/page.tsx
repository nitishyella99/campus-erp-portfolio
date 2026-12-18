import { routeContext } from "@/services/session.service";
import { studentRecords } from "@/services/student-records";
import { workspace } from "@/services/work";
import { redirect } from "next/navigation";
import Print from "../../Print";
export default async function Sheet({
  params,
}: PageProps<"/print/transcript/[id]">) {
  const { session } = await routeContext("/print/transcript/[id]");
  if (session.role !== "student") redirect("/");
  const { id } = await params;
  const row = workspace(session, "/exams").rows.find(
    (r) => r.id === id && r.kind === "transcript" && r.status === "Completed",
  );
  const {
    result,
    courses,
    marksComplete,
    termMarks,
    academicHistory,
    scheme,
  } = studentRecords(session);
  if (row && academicHistory?.current && academicHistory.cgpa)
    return (
      <main className="max-w-3xl mx-auto p-8 space-y-6">
        <h1>Transcript of verified terms</h1>
        <p>
          {session.displayName} · {session.userId} · {session.branch}
        </p>
        {academicHistory.history.map((t) => (
          <section key={t.id}>
            <h2>
              {t.name} · SGPA {t.sgpa} · Credits earned {t.earned}
            </h2>
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Credits</th>
                  <th>Grade</th>
                  <th>Points</th>
                </tr>
              </thead>
              <tbody>
                {t.grades.map((g) => (
                  <tr key={g.batch}>
                    <td>
                      {g.code} · {g.course}
                    </td>
                    <td>{g.credits}</td>
                    <td>{g.grade}</td>
                    <td>{g.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>Approved scale {t.policy}</p>
          </section>
        ))}
        <p>
          CGPA {academicHistory.cgpa} · Released {row.updated.slice(0, 10)} ·{" "}
          {id}
        </p>
        <Print label="Print transcript" />
      </main>
    );
  if (row && marksComplete)
    return (
      <main className="max-w-3xl p-8 mx-auto space-y-6 bg-sys-panel">
        <h1>Statement of marks · Semester {session.semester}</h1>
        <p>
          {session.displayName} · {session.userId} · {session.branch} ·{" "}
          {session.activeTerm.name}
        </p>
        <table className="w-full text-left">
          <thead>
            <tr>
              <th>Course</th>
              <th>Internal / {scheme.internal}</th>
              <th>End term / {scheme.final}</th>
            </tr>
          </thead>
          <tbody>
            {termMarks.map((m) => (
              <tr key={m.batch}>
                <td>
                  {m.code} · {m.course}
                </td>
                <td>{m.internal}</td>
                <td>{m.endTerm}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Released {row.updated.slice(0, 10)} · {id}
        </p>
        <Print label="Print statement" />
      </main>
    );
  if (!row || result.released !== "allowed") redirect("/");
  return (
    <main className="max-w-3xl p-8 mx-auto space-y-6 bg-sys-panel">
      <h1>Term grade sheet · Semester {session.semester}</h1>
      <p>
        {session.displayName} · {session.userId} · {session.branch} ·{" "}
        {session.activeTerm.name}
      </p>
      <table className="w-full text-left">
        <thead>
          <tr>
            <th>Course</th>
            <th>Credits</th>
            <th>Grade</th>
          </tr>
        </thead>
        <tbody>
          {courses.map((c, i) => (
            <tr key={c.subjectBatchId}>
              <td>{c.subjectName}</td>
              <td>{c.credits}</td>
              <td>{result.grades[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        SGPA {result.sgpa} · CGPA {result.cgpa} · Credits earned{" "}
        {result.creditsEarned}
      </p>
      <p>
        {session.demo && "Demo copy · "}
        {row.updated.slice(0, 10)} · {id}
      </p>
      <Print label="Print grade sheet" />
    </main>
  );
}
