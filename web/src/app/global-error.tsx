"use client";

import { useEffect } from "react";
import { reportCrash } from "@/lib/crash-report";

// Last-resort screen when the root layout itself fails (it replaces <html>, so no app styles).
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportCrash(error, true), [error]);
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <main style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 20 }}>Something went wrong</h1>
          <p style={{ color: "#475569" }}>Please try again. Your saved work is not affected.</p>
          <button onClick={reset} style={{ marginTop: 12, padding: "10px 20px", borderRadius: 10, border: "1px solid #CBD5E1", cursor: "pointer" }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
