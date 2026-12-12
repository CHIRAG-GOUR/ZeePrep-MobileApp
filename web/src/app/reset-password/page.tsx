"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { KeyRound, CheckCircle2, AlertCircle, Eye, EyeOff, ArrowRight, ShieldCheck, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ZeePrepLogo } from "@/components/shared/zeeprep-logo";
import { verifyResetCode, completePasswordReset } from "@/lib/auth";
import Link from "next/link";

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oobCode = searchParams.get("oobCode") || searchParams.get("apiKey") || "";

  const [email, setEmail] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [verifying, setVerifying] = useState(true);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isCompleted, setIsCompleted] = useState(false);

  // Verify Reset Code on mount
  useEffect(() => {
    async function verify() {
      if (!oobCode) {
        setVerifyError("Missing or invalid password reset link. Please request a new link.");
        setVerifying(false);
        return;
      }

      try {
        const verifiedEmail = await verifyResetCode(oobCode);
        setEmail(verifiedEmail);
      } catch (err: any) {
        console.error("[ResetPassword] Verification error:", err);
        setVerifyError(
          err?.userMessage || err?.message || "This password reset link is invalid, expired, or has already been used."
        );
      } finally {
        setVerifying(false);
      }
    }

    verify();
  }, [oobCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (newPassword.length < 8) {
      setSubmitError("Password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setSubmitError("Passwords do not match. Please re-enter.");
      return;
    }

    setSubmitting(true);

    try {
      await completePasswordReset(oobCode, newPassword);
      setIsCompleted(true);
      setTimeout(() => {
        router.push("/login");
      }, 4000);
    } catch (err: any) {
      console.error("[ResetPassword] Completion error:", err);
      setSubmitError(
        err?.userMessage || err?.message || "Failed to update password. Link may have expired."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 1. Loading Verification State
  if (verifying) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center space-y-4 shadow-xl border border-slate-200">
          <ZeePrepLogo size="md" />
          <p className="text-xs font-bold text-slate-500">Verifying Password Reset Security Code...</p>
        </div>
      </div>
    );
  }

  // 2. Invalid / Expired Code Error State
  if (verifyError) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center space-y-4 shadow-xl border border-slate-200">
          <div className="h-16 w-16 rounded-3xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-black text-slate-900">Reset Link Expired or Invalid</h2>
          <p className="text-xs text-slate-500 font-medium leading-relaxed">{verifyError}</p>
          <div className="pt-2">
            <Link href="/login">
              <Button className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs">
                Return to Login & Request New Reset Link
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 3. Success State (Spotify-style)
  if (isCompleted) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-3xl p-8 max-w-md w-full text-center space-y-5 shadow-2xl border border-slate-200"
        >
          <div className="h-16 w-16 rounded-3xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl font-black text-slate-900">Password Changed!</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Your password for <strong>{email}</strong> has been updated successfully.
            </p>
          </div>
          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-xs font-bold text-emerald-800">
            ✓ Redirecting you to Teacher / Portal Login in 4 seconds...
          </div>
          <Link href="/login">
            <Button className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm shadow-md gap-2">
              Log In Now <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </motion.div>
      </div>
    );
  }

  // 4. Set New Password Form (Spotify Flow)
  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-3xl p-8 max-w-md w-full space-y-6 shadow-2xl border border-slate-200"
      >
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-2">
            <ZeePrepLogo size="md" />
          </div>
          <span className="inline-flex items-center gap-1 px-3 py-1 bg-indigo-50 text-indigo-700 text-[10px] font-extrabold uppercase tracking-wider rounded-full border border-indigo-100">
            <ShieldCheck className="h-3.5 w-3.5" /> Secure Password Change
          </span>
          <h2 className="text-2xl font-black text-slate-900">Set New Password</h2>
          <p className="text-xs text-slate-500 font-medium">
            Resetting password for account: <strong className="text-slate-800 font-mono">{email}</strong>
          </p>
        </div>

        {submitError && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-700 text-center leading-relaxed">
            {submitError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[11px] font-extrabold text-slate-700 uppercase">Set New Password</label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                aria-label="At least 8 characters" placeholder="At least 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-11 bg-canvas border-slate-200 rounded-xl text-sm pr-10 font-medium"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-extrabold text-slate-700 uppercase">Confirm New Password</label>
            <Input
              type="password"
              aria-label="Re-enter your new password" placeholder="Re-enter your new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-11 bg-canvas border-slate-200 rounded-xl text-sm font-medium"
              required
            />
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-extrabold text-sm shadow-md transition-all mt-2"
          >
            {submitting ? (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full"
              />
            ) : (
              "Save New Password & Log In"
            )}
          </Button>
        </form>
      </motion.div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas flex items-center justify-center text-xs font-bold text-slate-500">Loading Password Reset...</div>}>
      <ResetPasswordContent />
    </Suspense>
  );
}
