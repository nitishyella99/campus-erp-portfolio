export function Brand() {
  if (process.env.NEXT_PUBLIC_CAMPUS_BRAND === "XYZ")
    return (
      <span
        className="inline-block rounded-lg px-2 py-1 font-semibold text-white"
        style={{ backgroundColor: "navy" }}
      >
        XYZ
      </span>
    );
  return (
    <span className="inline-flex items-center gap-2.5 text-[15px] tracking-tight font-semibold">
      <span className="grid place-items-center size-7 rounded-lg bg-sys-accent text-sys-panel">
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          aria-hidden="true"
          fill="currentColor"
        >
          <path d="M1 5 8 1l7 4-7 4zM1 7l6 3.5V15l-6-3.5zM9 10.5l6-3.5v4.5L9 15z" />
        </svg>
      </span>
      <span className="brand-name">Campus ERP</span>
    </span>
  );
}
