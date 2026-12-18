"use client";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <section className="m-6 rounded-lg border p-4 space-y-3" role="alert">
      <h2>Unable to load this page</h2>
      <p className="text-sm text-sys-secondary">
        Try again to reload the records for this view.
      </p>
      <button className="btn" onClick={retry}>
        Try again
      </button>
    </section>
  );
}
