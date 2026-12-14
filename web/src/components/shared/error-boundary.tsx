"use client";

import { reportCrash } from "@/lib/crash-report";
import { Component, type ReactNode } from "react";
import { logError } from "@/lib/errors";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Global error boundary that catches unhandled React errors.
 * Shows a user-friendly error page instead of a blank screen.
 * Logs errors in development, suppresses in production.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    logError(error, `ErrorBoundary: ${errorInfo.componentStack}`);
    reportCrash(error, true, errorInfo.componentStack || "");
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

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
                  d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
                />
              </svg>
            </div>
            <h2 className="font-display text-xl font-semibold text-ink-deep mb-2">
              Something went wrong
            </h2>
            <p className="text-text-on-light-muted text-sm mb-6">
              We encountered an unexpected error. Please try again or contact
              support if the issue persists.
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={this.handleReset}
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
            {process.env.NODE_ENV === "development" && this.state.error && (
              <details className="mt-6 text-left">
                <summary className="text-xs text-text-on-light-muted cursor-pointer">
                  Error details (dev only)
                </summary>
                <pre className="mt-2 p-3 bg-ink-deep/5 rounded-lg text-xs text-ink-deep overflow-auto max-h-40">
                  {this.state.error.message}
                  {"\n"}
                  {this.state.error.stack}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}