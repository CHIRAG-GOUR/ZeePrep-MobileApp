import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export default function UnauthorizedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-champagne p-6">
      <div className="glass-warm max-w-md w-full p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-accent-coral/10 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-8 h-8 text-accent-coral" />
        </div>
        <h1 className="font-display text-2xl font-semibold text-ink-deep mb-2">
          Access Denied
        </h1>
        <p className="text-text-on-light-muted text-sm mb-6">
          You don&apos;t have permission to access this page. Please contact
          your administrator if you believe this is a mistake.
        </p>
        <div className="flex gap-3 justify-center">
          <Link
            href="/"
            className="inline-flex px-6 py-2.5 rounded-full bg-ink-deep text-white font-medium text-sm hover:bg-ink-mid transition-colors"
          >
            Go to Dashboard
          </Link>
          <Link
            href="/login"
            className="inline-flex px-6 py-2.5 rounded-full border border-ink-deep/20 text-ink-deep font-medium text-sm hover:bg-ink-deep/5 transition-colors"
          >
            Log In
          </Link>
        </div>
      </div>
    </div>
  );
}
