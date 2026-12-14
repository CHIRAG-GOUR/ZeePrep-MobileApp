"use client";

import { useEffect } from "react";
import { logError } from "@/lib/errors";
import { reportCrash } from "@/lib/crash-report";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logError(error, "GlobalError");
    reportCrash(error, true);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-champagne p-6">
      <div className="glass-warm max-w-md w-full p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-accent-coral/10 flex items-center justify-center mx-auto mb-4">
          <svg
            className="w-8 h-8 text-accent-coral"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z"
            />
          </svg>
        </div>
        <h2 className="font-display text-xl font-semibold text-ink-deep mb-2">
          Something went wrong
        </h2>
        <p className="text-text-on-light-muted text-sm mb-6">
          We encountered an unexpected error. Please try again.
        </p>
        <div className="flex gap-3 justify-center">
          <button
            onClick={reset}
            className="px-6 py-2.5 rounded-full bg-ink-deep text-white font-medium text-sm hover:bg-ink-mid transition-colors"
          >
            Try Again
          </button>
          <button
            onClick={() => (window.location.href = "/")}
            className="px-6 py-2.5 rounded-full border border-ink-deep/20 text-ink-deep font-medium text-sm hover:bg-ink-deep/5 transition-colors"
          >
            Go Home
          </button>
        </div>
      </div>
    </div>
  );
}
