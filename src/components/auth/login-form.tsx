"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff, KeyRound, Mail, CheckCircle2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLogin } from "@/hooks/use-auth";
import { resetPassword, signInWithGoogle } from "@/lib/auth";
import { AppError, ErrorCode } from "@/lib/errors";
import { useAuthStore } from "@/stores/auth-store";
import { useRouter } from "next/navigation";
import Link from "next/link";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const { login, isLoading, error } = useLogin();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await login(email, password, rememberMe);
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setAuthError("");
    try {
      const result = await signInWithGoogle();

      if (result.isNewUser && result.googleEmail) {
        // Redirect to Student Signup Page for student profile completion
        router.push(
          `/signup?email=${encodeURIComponent(result.googleEmail)}&name=${encodeURIComponent(result.googleName || "")}&provider=google`
        );
        return;
      }

      const user = result.user;
      if (!user || !user.role) {
        throw new AppError(ErrorCode.AUTH_INVALID_CREDENTIALS, null, {
          reason: "Could not resolve user role from Google Login.",
        });
      }

      useAuthStore.getState().setUser(user);
      const maxAgeSeconds = 60 * 60 * 24 * 30; // 30 Days
      document.cookie = `user_role=${user.role}; path=/; max-age=${maxAgeSeconds}; SameSite=Strict`;
      document.cookie = `user_authenticated=true; path=/; max-age=${maxAgeSeconds}; SameSite=Strict`;

      if (user.role === "superadmin" || user.role === "admin") router.push("/admin");
      else if (user.role === "teacher") router.push("/teacher");
      else router.push("/student");
    } catch (err: unknown) {
      console.error("Google auth error:", err);
      const appErr = err as { userMessage?: string; message?: string; context?: { reason?: string } };
      const displayMsg = appErr?.context?.reason || appErr?.userMessage || appErr?.message || "Google sign-in popup was closed or blocked. Please allow popups and try again.";
      setAuthError(displayMsg);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail) return;
    setForgotLoading(true);
    setForgotError("");
    try {
      await resetPassword(forgotEmail);
      setForgotSuccess(true);
    } catch (err: any) {
      setForgotError(err?.message || "Failed to send password reset email. Check email address.");
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xl p-8 space-y-6">
      <div className="text-center space-y-1">
        <h2 className="text-xl font-bold text-slate-800">Welcome back</h2>
        <p className="text-sm text-slate-500">Sign in to start learning</p>
      </div>

      {(error || authError) && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-600 text-center">
          {error || authError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Input
            id="email"
            type="text"
            placeholder="Email Address or User ID (e.g. TCH-2026-X89K)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 py-3 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 font-medium"
            required
          />
        </div>

        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 py-3 pr-10 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-3.5 text-slate-400 hover:text-slate-600"
          >
            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer"
            />
            <span>Remember me for 30 days</span>
          </label>

          <button
            type="button"
            onClick={() => {
              setForgotEmail(email);
              setShowForgotModal(true);
              setForgotSuccess(false);
              setForgotError("");
            }}
            className="text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline shrink-0"
          >
            Forgot Password?
          </button>
        </div>

        <Button
          type="submit"
          className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm transition-colors shadow-md disabled:opacity-70"
          disabled={isLoading}
        >
          {isLoading ? (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full"
            />
          ) : (
            "Sign in with Email"
          )}
        </Button>
      </form>

      {/* Divider */}
      <div className="relative flex items-center justify-center">
        <div className="border-t border-slate-200 w-full" />
        <span className="bg-white px-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider absolute">OR</span>
      </div>

      {/* Google Authentication Button */}
      <Button
        type="button"
        variant="outline"
        onClick={handleGoogleSignIn}
        disabled={googleLoading}
        className="w-full h-12 border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-sm rounded-xl gap-3 shadow-xs"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.11 0-5.74-2.1-6.68-4.93H1.28v3.15C3.25 21.3 7.31 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.32 14.27c-.24-.72-.38-1.49-.38-2.27s.14-1.55.38-2.27V6.58H1.28C.46 8.21 0 10.05 0 12s.46 3.79 1.28 5.42l4.04-3.15z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.7 1.28 6.58l4.04 3.15c.94-2.83 3.57-4.98 6.68-4.98z"
          />
        </svg>
        {googleLoading ? "Signing in with Google..." : "Continue with Google"}
      </Button>

      <div className="text-center pt-2">
        <Link href="/signup" className="text-xs text-indigo-600 hover:text-indigo-800 font-bold hover:underline">
          Don&apos;t have an account? Register Now
        </Link>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-indigo-600" /> Reset Password
              </h3>
              <button
                onClick={() => setShowForgotModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 rounded-lg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {forgotSuccess ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-2">
                <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
                <p className="text-xs font-black text-emerald-900">Password Reset Email Sent!</p>
                <p className="text-[11px] text-emerald-700 font-medium">
                  We sent a reset link to <strong className="font-bold">{forgotEmail}</strong>. Please check your inbox to create a new password.
                </p>
                <Button onClick={() => setShowForgotModal(false)} className="mt-2 h-9 px-6 bg-emerald-600 text-white font-bold text-xs rounded-xl">
                  Done
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSendResetEmail} className="space-y-4">
                <p className="text-xs text-slate-600 font-medium">
                  Enter your registered email address below and we will send you an official password reset link.
                </p>

                {forgotError && (
                  <p className="text-xs font-bold text-rose-600 bg-rose-50 p-3 rounded-xl border border-rose-200 text-center">
                    {forgotError}
                  </p>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-extrabold text-slate-700 uppercase">Email Address</label>
                  <Input
                    type="email"
                    placeholder="name@school.com"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    required
                    className="h-10 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button type="button" variant="ghost" onClick={() => setShowForgotModal(false)} className="h-9 px-4 text-xs font-bold">
                    Cancel
                  </Button>
                  <Button type="submit" disabled={forgotLoading} className="h-9 px-6 bg-indigo-600 text-white font-bold text-xs rounded-xl">
                    {forgotLoading ? "Sending..." : "Send Reset Email"}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}