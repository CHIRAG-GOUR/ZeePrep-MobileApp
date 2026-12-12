"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff, KeyRound, Mail, CheckCircle2, X, UserCheck, GraduationCap, ShieldCheck } from "lucide-react";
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
  const [loginRoleTab, setLoginRoleTab] = useState<"teacher" | "student">("teacher");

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
        // Redirect to Student Registration for profile setup
        router.push("/register/student");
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
    <div className="bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8 space-y-5 sm:space-y-6">
      {/* Role Selection Tabs */}
      <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1.5 rounded-2xl">
        <button
          type="button"
          onClick={() => setLoginRoleTab("teacher")}
          className={`py-2.5 px-4 text-xs font-black rounded-xl transition-all flex items-center justify-center gap-2 ${
            loginRoleTab === "teacher"
              ? "bg-white text-indigo-700 shadow-sm border border-slate-200"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <UserCheck className="h-4 w-4 text-indigo-600" />
          <span>Teacher Login</span>
        </button>
        <button
          type="button"
          onClick={() => setLoginRoleTab("student")}
          className={`py-2.5 px-4 text-xs font-black rounded-xl transition-all flex items-center justify-center gap-2 ${
            loginRoleTab === "student"
              ? "bg-white text-purple-700 shadow-sm border border-slate-200"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <GraduationCap className="h-4 w-4 text-purple-600" />
          <span>Student Login</span>
        </button>
      </div>

      <div className="text-center space-y-1">
        <h2 className="text-2xl font-black text-slate-900">
          {loginRoleTab === "teacher" ? "Teacher Portal Login" : "Student Portal Login"}
        </h2>
        <p className="text-xs text-slate-500 font-medium">
          {loginRoleTab === "teacher"
            ? "Sign in with your email or Login ID (e.g. ZP-TCH-7K4M92)"
            : "Sign in with your email, Login ID, or Google account"}
        </p>
      </div>

      {(error || authError) && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-700 text-center space-y-2">
          <p>{error || authError}</p>
          {email && (
            <button
              type="button"
              onClick={() => {
                setForgotEmail(email);
                setShowForgotModal(true);
                setForgotSuccess(false);
                setForgotError("");
              }}
              className="inline-block bg-rose-100 hover:bg-rose-200 text-rose-800 px-3 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors border border-rose-300"
            >
              🔑 Click here to send Password Reset email to {email}
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="text-[11px] font-extrabold text-slate-700 uppercase">Login ID or Email</label>
          <Input
            id="email"
            type="text"
            placeholder={loginRoleTab === "teacher" ? "teacher@school.com or ZP-TCH-7K4M92" : "student@school.com or ZP-STU-5PQ814"}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-canvas border border-slate-200 text-slate-900 rounded-xl px-4 py-3 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 font-medium mt-1"
            required
          />
        </div>

        <div className="relative">
          <label className="text-[11px] font-extrabold text-slate-700 uppercase">Password</label>
          <div className="relative mt-1">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-canvas border border-slate-200 text-slate-900 rounded-xl px-4 py-3 pr-10 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 font-medium"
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
          className={`w-full h-12 text-white rounded-xl font-extrabold text-sm transition-colors shadow-md disabled:opacity-70 ${
            loginRoleTab === "teacher" ? "bg-indigo-600 hover:bg-indigo-700" : "bg-purple-600 hover:bg-purple-700"
          }`}
          disabled={isLoading}
        >
          {isLoading ? (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full mx-auto"
            />
          ) : (
            `Log In as ${loginRoleTab === "teacher" ? "Teacher" : "Student"}`
          )}
        </Button>
      </form>

      {/* Google Sign In for Students */}
      {loginRoleTab === "student" && (
        <>
          <div className="relative flex items-center justify-center my-2">
            <div className="border-t border-slate-200 w-full" />
            <span className="bg-white px-3 text-[10px] font-extrabold uppercase text-slate-400 absolute">
              Or Sign In With
            </span>
          </div>

          <Button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading}
            variant="outline"
            className="w-full h-12 bg-white hover:bg-canvas border border-slate-200 text-slate-700 font-extrabold text-xs rounded-xl shadow-xs gap-3"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            Continue with Google
          </Button>
        </>
      )}

      {/* Footer Registration Links */}
      <div className="pt-4 border-t border-slate-100 text-center space-y-2">
        {loginRoleTab === "teacher" ? (
          <div className="p-3 bg-indigo-50/60 rounded-2xl border border-indigo-100 space-y-1.5">
            <p className="text-xs font-bold text-slate-700">New teacher? Create your account</p>
            <Link href="/register/teacher" className="inline-block w-full">
              <Button variant="outline" className="w-full h-10 border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-extrabold text-xs rounded-xl">
                Create Teacher Account
              </Button>
            </Link>
          </div>
        ) : (
          <div className="p-3 bg-purple-50/60 rounded-2xl border border-purple-100 space-y-1.5">
            <p className="text-xs font-bold text-slate-700">New student? Create your account</p>
            <Link href="/register/student" className="inline-block w-full">
              <Button variant="outline" className="w-full h-10 border-purple-200 text-purple-700 hover:bg-purple-100 font-extrabold text-xs rounded-xl">
                Create Student Account
              </Button>
            </Link>
          </div>
        )}
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-indigo-600" /> Reset Your Password
              </h3>
              <button onClick={() => setShowForgotModal(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-full">
                <X className="h-4 w-4" />
              </button>
            </div>

            {!forgotSuccess ? (
              <form onSubmit={handleSendResetEmail} className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  Enter your registered account email. We will send a secure link to reset your password.
                </p>

                {forgotError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-700">
                    {forgotError}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-extrabold uppercase text-slate-700">Email Address</label>
                  <Input
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    required
                    aria-label="user@school.com" placeholder="user@school.com"
                    className="h-11 text-xs rounded-xl bg-canvas border-slate-200"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <Button type="button" variant="ghost" onClick={() => setShowForgotModal(false)} className="h-10 text-xs font-bold">
                    Cancel
                  </Button>
                  <Button type="submit" disabled={forgotLoading} className="h-10 px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl">
                    {forgotLoading ? "Sending..." : "Send Reset Email"}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="space-y-4 text-center py-2">
                <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-200">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h4 className="font-black text-base text-slate-900">Reset Email Sent!</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  We sent a password reset email to <strong>{forgotEmail}</strong>. Please check your inbox (and spam folder) and follow the link to reset your password.
                </p>
                <Button onClick={() => setShowForgotModal(false)} className="w-full h-10 bg-slate-900 text-white font-bold text-xs rounded-xl mt-2">
                  Done
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}