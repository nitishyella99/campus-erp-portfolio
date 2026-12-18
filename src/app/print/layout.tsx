import { Suspense, type ReactNode } from "react";
import { io } from "next/cache";

async function DocumentScope({ children }: { children: ReactNode }) {
  await io();
  return (
    <>
      <header className="mx-auto max-w-3xl px-8 pt-6 text-center font-semibold">
        Campus ERP · DEMO ONLY
      </header>

      {children}
    </>
  );
}

export default function PrintLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <DocumentScope>{children}</DocumentScope>
    </Suspense>
  );
}
