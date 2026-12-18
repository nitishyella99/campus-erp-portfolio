export function classResults(
  roster: { student: string; name: string; score: number | null }[],
) {
  const sorted = [...roster].sort(
    (a, b) => (b.score ?? -1) - (a.score ?? -1) || a.name.localeCompare(b.name),
  );
  let count = 0,
    total = 0,
    rank = 0;
  const students = sorted.map((row, i) => {
    if (row.score === null) return { ...row, rank: null };
    if (row.score !== sorted[i - 1]?.score) rank = i + 1;
    count++;
    total += row.score;
    return { ...row, rank };
  });
  return {
    students,
    count,
    average: count ? (total / count).toFixed(2) : null,
  };
}

export function validMark(value: string, max: number) {
  return /^\d+$/.test(value) && Number(value) <= max;
}

export function parseMarksCsv(
  text: string,
  eligible: Set<string>,
  max: number,
) {
  const lines = text.trim().split(/\r?\n/);
  if (/^student_id,marks$/i.test(lines[0])) lines.shift();
  if (!lines.length) throw Error("No marks");
  const values: Record<string, string> = {};
  for (const line of lines) {
    const [id, score, extra] = line.split(",").map((s) => s.trim());
    if (
      extra !== undefined ||
      !eligible.has(id) ||
      id in values ||
      !validMark(score, max)
    )
      throw Error("Invalid mark or student");
    values[id] = score;
  }
  return values;
}
