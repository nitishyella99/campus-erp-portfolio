import { classResults } from "@/lib/grading";
import Link from "next/link";
import type { Exam } from "@/services/exam-archive";
import { shortDay } from "@/student/data";

export function ExamAdvising({
  exams,
  selected,
}: {
  exams: Exam[];
  selected?: string;
}) {
  const courses = new Map<string, Exam[]>();
  for (const exam of exams
    .filter((e) => e.roster.length)
    .sort(
      (a, b) => a.name.localeCompare(b.name) || b.date.localeCompare(a.date),
    )) {
    const key = [exam.name, exam.batch, exam.term].join(" · ");
    if (!courses.has(key)) courses.set(key, []);
    courses.get(key)!.push(exam);
  }
  return (
    <section className="max-w-6xl mx-auto p-4 md:p-6 space-y-5 tabular-nums">
      <header className="flex flex-wrap items-center gap-3 justify-between">
        <div className="space-y-1">
          <h1 className="font-semibold text-xl">Class averages</h1>
          <p className="text-sys-secondary">
            Averages include published scores only. Open an exam to see students
            ranked by marks.
          </p>
        </div>
        <Link className="btn border" href="/operations/advising?register=1">
          Academic advising
        </Link>
      </header>
      {!courses.size && <p>No completed exams for your assigned courses.</p>}
      {[...courses].map(([key, list]) => (
        <article
          key={key}
          className="border rounded-xl bg-sys-panel overflow-hidden"
        >
          <h2 className="bg-sys-active px-4 py-3">{key}</h2>
          {list.map((exam) => {
            const { students, count, average } = classResults(exam.roster);
            return (
              <details
                key={exam.id}
                open={selected === exam.id}
                className="border-t"
                id={exam.id}
              >
                <summary className="cursor-pointer p-4 hover:bg-sys-active">
                  <span className="inline-flex w-[94%] gap-3 items-center flex-wrap">
                    <strong className="w-28">{exam.title}</strong>
                    <span className="text-sys-secondary">
                      {shortDay(exam.date)} · {count} of {exam.roster.length}{" "}
                      graded
                    </span>
                    <span className="ml-auto text-sys-accent font-semibold">
                      {average
                        ? "Average " + average + " / " + exam.max
                        : "Awaiting marks"}
                    </span>
                  </span>
                </summary>
                <div className="px-4 pb-4 space-y-3">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left whitespace-nowrap">
                      <thead className="bg-sys-surface text-xs text-sys-secondary">
                        <tr>
                          <th>Rank</th>
                          <th>Student</th>
                          <th>Student ID</th>
                          <th>Marks / {exam.max}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {students.map((r) => {
                          return (
                            <tr className="border-b" key={r.student}>
                              <td>{r.score === null ? "—" : r.rank}</td>
                              <td>{r.name}</td>
                              <td>{r.student}</td>
                              <td>{r.score ?? "Pending"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <Link
                    href={
                      "/operations/duties?exam=" + encodeURIComponent(exam.id)
                    }
                    className="btn border text-sys-accent"
                  >
                    View paper & marks
                  </Link>
                </div>
              </details>
            );
          })}
        </article>
      ))}
    </section>
  );
}
