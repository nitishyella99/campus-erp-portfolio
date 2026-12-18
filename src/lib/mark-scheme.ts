// Maximum internal and end-term marks for a term. Shared by server and client.
export type MarkScheme = { internal: number; final: number };
export const defaultScheme: MarkScheme = { internal: 20, final: 60 };

export function parseScheme(value?: string): MarkScheme | undefined {
  const match = value?.match(/^\s*(\d{1,3})\s*\/\s*(\d{1,3})\s*$/);
  if (!match) return;
  const internal = Number(match[1]),
    final = Number(match[2]);
  if (internal < 1 || final < 1) return;
  return { internal, final };
}

export function schemeOf(
  log: readonly { kind: string; status: string; value: string }[],
): MarkScheme {
  return (
    parseScheme(
      log.findLast((e) => e.kind === "markScheme" && e.status === "Completed")
        ?.value,
    ) ?? defaultScheme
  );
}

// Whole marks from 0 to the maximum, or Absent.
export function validScore(value: string, max: number) {
  return value === "Absent" || (/^\d{1,3}$/.test(value) && Number(value) <= max);
}
