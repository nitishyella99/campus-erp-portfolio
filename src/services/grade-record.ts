import { schemeOf } from "@/lib/mark-scheme";
import type { Entry } from "./register";
import { readRegister } from "./register";
import type { Session } from "./session.service";

// A scale becomes authoritative only after the dean approves it for this term.
// The live register stores internal and final marks on the term mark scheme (default /20 and /60).
export function scaleBands(value: string) {
  const bands = value.split(",").map((part) => {
    const fields = part.trim().split("/");
    if (
      fields.length !== 3 ||
      !/^([0-9]{1,2}|100)$/.test(fields[0]) ||
      !/^[A-Z][A-Z+-]?$/.test(fields[1]) ||
      !/^(10|[1-9])$/.test(fields[2])
    )
      return null;
    return {
      minimum: Number(fields[0]),
      grade: fields[1],
      points: Number(fields[2]),
    };
  });
  if (
    !bands.length ||
    bands.some(
      (b, i) =>
        !b ||
        b.grade === "F" ||
        !b.minimum ||
        (i > 0 &&
          (b.minimum >= bands[i - 1]!.minimum ||
            b.points >= bands[i - 1]!.points)),
    ) ||
    new Set(bands.map((b) => b?.grade)).size !== bands.length
  )
    return;
  return bands.filter((b) => b !== null);
}
export function semesterGrades(log: Entry[], student: string) {
  const policy = log.find(
    (e) => e.kind === "gradingScale" && e.status === "Completed",
  );
  const scale = policy && scaleBands(policy.fields!.bands);
  const scheme = schemeOf(log);
  if (!scale) return;
  const rows = log.filter(
    (e) => e.owner === student && e.status === "Completed",
  );
  const courses = rows.filter((e) => e.kind === "enrol" && e.offer);
  if (!courses.length) return;
  const grades = [];
  for (const e of courses) {
    const internal = rows.findLast(
      (x) => x.kind === "marks" && x.batch === e.batch,
    )?.value;
    const exam = rows.findLast(
      (x) => x.kind === "schedule" && x.batch === e.batch,
    );
    const final = rows.findLast(
      (x) =>
        x.kind === "examMark" && x.batch === e.batch && x.date === exam?.date,
    )?.value;
    const credits = Number(e.offer!.credits);
    if (
      internal == null ||
      !exam ||
      final == null ||
      !(credits > 0) ||
      Number(final) > scheme.final ||
      Number(internal) > scheme.internal
    )
      return;
    const percent =
      ((Number(internal) + Number(final)) * 100) /
      (scheme.internal + scheme.final);
    const band =
      Number(final) >= Number(policy.fields!.minimumFinal) &&
      scale.find((b) => percent >= b.minimum);
    grades.push({
      course: e.offer!.name,
      code: e.offer!.code,
      batch: e.batch,
      credits,
      internal,
      final,
      grade: band ? band.grade : "F",
      points: band ? band.points : 0,
    });
  }
  const credits = grades.reduce((sum, g) => sum + g.credits, 0);
  const earned = grades.reduce((sum, g) => sum + (g.points ? g.credits : 0), 0);
  const weighted = grades.reduce((sum, g) => sum + g.points * g.credits, 0);
  return {
    grades,
    credits,
    earned,
    weighted,
    sgpa: (weighted / credits).toFixed(2),
    policy: policy!.fields!.code,
  };
}
export function academicHistory(s: Session, log: Entry[]) {
  if (process.env.CAMPUS_XYZ_PASSWORDS !== "true") return;
  const history = [];
  let credits = 0,
    weighted = 0,
    complete = true;
  const failed = new Set<string>();
  for (const term of [...(s.terms ?? [s.activeTerm])].sort((a, b) =>
    a.startsOn.localeCompare(b.startsOn),
  )) {
    if (term.startsOn > s.activeTerm.startsOn) continue;
    const entries = term.id === s.activeTerm.id ? log : readRegister(term.id);
    if (!entries.some((e) => e.kind === "enrol" && e.owner === s.userId))
      continue;
    const result = semesterGrades(entries, s.userId);
    if (!result) {
      if (term.id !== s.activeTerm.id) complete = false;
      continue;
    }
    for (const g of result.grades) {
      if (g.points === 0) failed.add(g.code);
      else failed.delete(g.code);
    }
    credits += result.credits;
    weighted += result.weighted;
    history.push({ ...result, id: term.id, name: term.name });
  }
  const current = history.find((t) => t.id === s.activeTerm.id);
  return {
    current,
    history,
    backlogs: failed.size,
    cgpa: credits && complete ? (weighted / credits).toFixed(2) : undefined,
  };
}
