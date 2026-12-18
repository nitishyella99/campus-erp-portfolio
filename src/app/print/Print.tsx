"use client";
export default function Print({ label = "Print receipt" }: { label?: string }) {
  return (
    <button className="btn border print:hidden" onClick={() => window.print()}>
      {label}
    </button>
  );
}
