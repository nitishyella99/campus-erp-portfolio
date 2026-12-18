"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Exam } from "@/services/exam-archive";
import { shortDay } from "@/student/data";

import { MarksSheet } from "./MarksSheet";
type Props = { actor: string; term: string };
export function ExamArchive({ exams, ...session }: Props & { exams: Exam[] }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All courses");
  const selected = useSearchParams().get("exam");
  if (selected) {
    const exam = exams.find((e) => e.id === selected);
    return (
      <section className="max-w-5xl mx-auto space-y-5 p-4 md:p-6">
        <Link href="/operations/duties" className="btn border">
          All completed exams
        </Link>
        {!exam ? (
          <p>This exam is unavailable in the selected term.</p>
        ) : (
          <>
            <MarksSheet
              key={exam.id}
              sheet={exam}
              {...session}
              heading={
                <>
                  <h1 className="text-xl font-semibold">
                    {exam.name} · {exam.title}
                  </h1>
                  <p className="text-sys-secondary">
                    {exam.branch} · {exam.batch} · {exam.term} ·{" "}
                    {shortDay(exam.date)} · {exam.max} marks
                  </p>
                  {!!exam.roster.length && (
                    <p>
                      {exam.roster.filter((r) => r.score !== null).length} /{" "}
                      {exam.roster.length} graded
                    </p>
                  )}
                </>
              }
              tools={
                <>
                  {!!exam.questions.length && <a
                    className="btn border"
                    download={exam.batch + "-" + exam.title + ".txt"}
                    href={
                      "data:text/plain;charset=utf-8," +
                      encodeURIComponent(
                        [
                          exam.name + " · " + exam.title,
                          exam.date + " · " + exam.max + " marks",
                          "Answer all questions · " +
                            exam.max / exam.questions.length +
                            " marks each",
                          ...exam.questions.map((q, i) => i + 1 + ". " + q),
                        ].join("\n\n"),
                      )
                    }
                  >
                    Download paper
                  </a>}
                  {!!exam.roster.length && (
                    <Link
                      className="btn border"
                      href={
                        "/operations/advising?exam=" +
                        encodeURIComponent(exam.id) +
                        "#" +
                        exam.id
                      }
                    >
                      Class average & rankings
                    </Link>
                  )}
                </>
              }
            />
            {!!exam.questions.length && <article className="border rounded-xl p-5 space-y-3 bg-sys-panel">
              <h2>Question paper</h2>
              <p className="text-sys-secondary">
                Answer all questions · {exam.max / exam.questions.length} marks
                each
              </p>
              <ol className="list-decimal pl-5 space-y-3">
                {exam.questions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ol>
            </article>}
          </>
        )}
      </section>
    );
  }
  const groups = new Map<string, Exam[]>();
  for (const exam of exams) {
    if (filter === "My courses" && !exam.roster.length) continue;
    if (filter === "Needs marks" && !exam.roster.some((r) => r.score === null))
      continue;
    const key = [exam.branch, exam.batch, exam.term].join(" · ");
    if (
      !(exam.name + " " + key)
        .toLowerCase()
        .includes(search.trim().toLowerCase())
    )
      continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(exam);
  }
  return (
    <section className="p-4 md:p-6 space-y-5 max-w-6xl mx-auto">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Completed exams</h1>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link className="btn border" href="/exams">
            Exam timetable
          </Link>
          <Link className="btn border" href="/operations/duties?register=1">
            Exam duties
          </Link>
        </div>
      </header>
      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          aria-label="Search courses"
          placeholder="Search course or batch"
          className="field max-w-xs"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="btn border"
          aria-label="Filter exams"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {["All courses", "My courses", "Needs marks"].map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </div>
      {!groups.size && <p>No completed exams match these filters.</p>}
      {[...groups]
        .sort(
          ([, a], [, b]) =>
            Number(!!b[0].roster.length) - Number(!!a[0].roster.length) ||
            b[0].date.slice(0, 7).localeCompare(a[0].date.slice(0, 7)) ||
            a[0].name.localeCompare(b[0].name),
        )
        .map(([key, list]) => (
          <article
            key={key}
            className="rounded-xl border bg-sys-panel overflow-hidden"
          >
            <header className="px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-1 bg-sys-active">
              <h2 className="font-semibold">{list[0].name}</h2>
              <span className="text-sys-secondary text-xs">{key}</span>
              <span className="ml-auto text-xs">{list.length} exams</span>
            </header>
            {list.map((exam) => {
              const pending = exam.roster.filter(
                (r) => r.score === null,
              ).length;
              return (
                <Link
                  key={exam.id}
                  className="flex flex-wrap gap-3 items-center border-t p-4 hover:bg-sys-active"
                  href={
                    "/operations/duties?exam=" + encodeURIComponent(exam.id)
                  }
                >
                  <strong className="w-28 font-medium">{exam.title}</strong>
                  <span className="text-sys-secondary">
                    {shortDay(exam.date)} · {exam.max} marks
                  </span>
                  <span className="ml-auto text-sys-secondary">
                    {!exam.roster.length
                      ? "Paper only"
                      : pending
                        ? pending + " pending"
                        : "Graded"}
                  </span>
                  <span className="btn border text-sys-accent">
                    Open full view
                  </span>
                </Link>
              );
            })}
          </article>
        ))}
    </section>
  );
}
