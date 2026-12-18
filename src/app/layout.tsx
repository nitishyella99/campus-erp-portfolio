import { Suspense } from "react";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
import { getSession } from "@/services/session.service";
import { SessionProvider } from "@/context/SessionContext";
export const metadata = { title: process.env.NEXT_PUBLIC_CAMPUS_BRAND || "Campus ERP" };
async function SessionRoot({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider initial={await getSession()}>{children}</SessionProvider>
  );
}
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.classList.toggle('dark',localStorage.getItem('campus_theme')==='dark')}catch{}",
          }}
        />
      </head>
      <body className="tabular-nums">
        <Suspense fallback={<p className="p-4 text-sys-muted">Loading…</p>}>
          <SessionRoot>{children}</SessionRoot>
        </Suspense>
      </body>
    </html>
  );
}
