import Link from "next/link";

type Metric = { label: string; detail: string; href: string; hint?: string };
export function SummaryStrip({ metrics }: { metrics: Metric[] }) {
  return (
    <div
      className={
        metrics.length === 4
          ? "grid gap-3 grid-cols-2 lg:grid-cols-4"
          : "grid gap-3 sm:grid-cols-3"
      }
    >
      {metrics.map((m) => (
        <Link
          key={m.label}
          data-row={m.label}
          href={m.href}
          className="min-w-0 border rounded-lg px-4 py-3 hover:bg-sys-hover focus-visible:outline-2"
        >
          <span className="block text-xs text-sys-secondary">{m.label}</span>
          <span className="block sm:mt-1 text-base sm:text-lg font-medium tabular-nums text-sys-primary">
            {m.detail}
          </span>
          {m.hint && (
            <span className="block mt-1 text-xs text-sys-secondary">
              {m.hint}
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}
