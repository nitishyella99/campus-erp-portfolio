import { Grid, useRecords } from "./ui";
export function Results({
  batch,
  summary = false,
}: {
  batch?: string;
  summary?: boolean;
}) {
  const {
    courses,
    result: record,
    published,
    conducted,
    assignmentScores,
    demo,
    termMarks,
    academicHistory,
    scheme,
  } = useRecords();
  const released = published.filter((x) => !batch || x.batch === batch);
  const scores = conducted.filter(
    (e) => e.score !== null && (!batch || e.batch === batch),
  );
  if (summary && academicHistory?.current)
    return (
      <>
        <p>
          SGPA {academicHistory.current.sgpa} · CGPA{" "}
          {academicHistory.cgpa ?? "Prior grades incomplete"} · Credits earned{" "}
          {academicHistory.current.earned} · Backlogs {academicHistory.backlogs}
        </p>
        <Grid
          numeric
          heads={[
            "Course",
            "Credits",
            "Internal / " + scheme.internal,
            "Final / " + scheme.final,
            "Grade",
            "Points",
          ]}
          rows={academicHistory.current.grades.map((g) => [
            g.code + " · " + g.course,
            g.credits,
            g.internal,
            g.final,
            g.grade,
            g.points,
          ])}
        />
        <p>
          Approved scale {academicHistory.current.policy} · CGPA covers verified
          terms in the register.
        </p>
      </>
    );
  if (summary && !demo)
    return (
      <Grid
        numeric
        heads={[
          "Course",
          "Internal / " + scheme.internal,
          "End term / " + scheme.final,
        ]}
        rows={termMarks.map((m) => [
          m.code + " · " + m.course,
          m.internal ?? "Not published",
          m.endTerm ?? "Not published",
        ])}
        empty="No courses enrolled this term."
      />
    );
  if (!summary || record.released !== "allowed")
    return (
      <Grid
        heads={["Course", "Assessment", "Marks"]}
        rows={[
          ...scores.map((e) => [e.name, e.title, e.score + " / " + e.max]),
          ...released.map((x) => [
            x.name,
            "Internal",
            x.score === "Absent" ? x.score : x.score + " / " + scheme.internal,
          ]),
          ...assignmentScores
            .filter((x) => !batch || x.batch === batch)
            .map((x) => [x.name, x.title, x.score + " / " + x.max]),
        ]}
        numeric
        empty="No marks published yet"
      />
    );
  const internal = released.length ? (
    <Grid
      heads={["Published internal marks", "Score / " + scheme.internal]}
      rows={released.map((x) => [x.name, x.score])}
      numeric
    />
  ) : null;
  return (
    <>
      {internal}
      {summary && (
        <p className="text-base tabular-nums">
          SGPA <strong>{record.sgpa}</strong>　 CGPA{" "}
          <strong>{record.cgpa}</strong>
        </p>
      )}
      <Grid
        numeric
        heads={[
          "Course",
          "Mid Term / 20",
          "Mid Term II / 20",
          "End Term / " + scheme.final,
        ]}
        rows={courses.flatMap((c, i) =>
          !batch || c.subjectBatchId === batch
            ? [[c.subjectName, ...record.marks[i]]]
            : [],
        )}
      />
    </>
  );
}
