import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-champagne p-6">
      <div className="glass-warm max-w-md w-full p-8 text-center">
        <div className="font-mono text-6xl font-bold text-ink-deep/20 mb-4">
          404
        </div>
        <h1 className="font-display text-2xl font-semibold text-ink-deep mb-2">
          Page Not Found
        </h1>
        <p className="text-text-on-light-muted text-sm mb-6">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <Link
          href="/"
          className="inline-flex px-6 py-2.5 rounded-full bg-ink-deep text-white font-medium text-sm hover:bg-ink-mid transition-colors"
        >
          Go to Home
        </Link>
      </div>
    </div>
  );
}
