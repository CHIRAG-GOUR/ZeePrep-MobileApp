"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { KeyRound, Eye, EyeOff, CheckCircle2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/stores/auth-store";
import { changePassword } from "@/lib/auth";
import { setDocument, COLLECTIONS } from "@/lib/firestore";
import { useRouter } from "next/navigation";
import { ROLE_DASHBOARD } from "@/lib/constants";
import { ZeePrepLogo } from "@/components/shared/zeeprep-logo";

export default function ChangePasswordPage() {
  const router = useRouter();
  const { user, setUser } = useAuthStore();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const passwordStrength = (() => {
    if (!newPassword) return 0;
    let score = 0;
    if (newPassword.length >= 8) score++;
    if (/[A-Z]/.test(newPassword)) score++;
    if (/[a-z]/.test(newPassword)) score++;
    if (/[0-9]/.test(newPassword)) score++;
    if (/[^A-Za-z0-9]/.test(newPassword)) score++;
    return score;
  })();

  const strengthLabel = ["", "Weak", "Fair", "Good", "Strong", "Excellent"][passwordStrength];
  const strengthColor = ["", "bg-rose-500", "bg-amber-500", "bg-yellow-500", "bg-emerald-500", "bg-emerald-600"][passwordStrength];

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (passwordStrength < 3) {
      setError("Password is too weak. Use uppercase, lowercase, numbers, and special characters.");
      return;
    }

    setIsLoading(true);
    try {
      await changePassword(currentPassword, newPassword);
      setSuccess(true);

      // Update the user object in store
      if (user) {
        const updatedUser = { ...user, mustChangePassword: false };
        setUser(updatedUser);
      }

      // Redirect after a brief delay
      setTimeout(() => {
        const redirectPath = ROLE_DASHBOARD[user?.role || "student"] || "/student";
        router.push(redirectPath);
      }, 2000);
    } catch (err: any) {
      const msg = err?.userMessage || err?.message || "Failed to change password. Please check your current password.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-3xl p-8 max-w-md w-full text-center space-y-4 shadow-xl border border-slate-200"
        >
          <CheckCircle2 className="h-16 w-16 text-emerald-500 mx-auto" />
          <h2 className="text-xl font-black text-slate-900">Password Changed!</h2>
          <p className="text-sm text-slate-600">
            Your password has been updated successfully. Redirecting to your dashboard...
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-3xl p-8 max-w-md w-full space-y-6 shadow-xl border border-slate-200"
      >
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-4">
            <ZeePrepLogo size="md" />
          </div>
          <div className="h-14 w-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
            <ShieldCheck className="h-7 w-7 text-amber-600" />
          </div>
          <h2 className="text-xl font-black text-slate-900">Change Your Password</h2>
          <p className="text-xs text-slate-500 font-medium">
            For your security, please create a new password before continuing.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-600 text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[11px] font-extrabold text-slate-700 uppercase">Current / Initial Password</label>
            <div className="relative">
              <Input
                type={showCurrent ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                aria-label="Enter your current password" placeholder="Enter your current password"
                className="h-11 bg-canvas border-slate-200 rounded-xl text-sm pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowCurrent(!showCurrent)}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-extrabold text-slate-700 uppercase">New Password</label>
            <div className="relative">
              <Input
                type={showNew ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                aria-label="Create a strong new password" placeholder="Create a strong new password"
                className="h-11 bg-canvas border-slate-200 rounded-xl text-sm pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {newPassword && (
              <div className="flex items-center gap-2 mt-1">
                <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${strengthColor}`}
                    style={{ width: `${(passwordStrength / 5) * 100}%` }}
                  />
                </div>
                <span className="text-[10px] font-bold text-slate-500">{strengthLabel}</span>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-extrabold text-slate-700 uppercase">Confirm New Password</label>
            <Input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              aria-label="Confirm your new password" placeholder="Confirm your new password"
              className="h-11 bg-canvas border-slate-200 rounded-xl text-sm"
              required
            />
            {confirmPassword && newPassword !== confirmPassword && (
              <p className="text-[10px] font-bold text-rose-500 mt-1">Passwords do not match</p>
            )}
          </div>

          <Button
            type="submit"
            disabled={isLoading || passwordStrength < 3 || newPassword !== confirmPassword}
            className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm shadow-md"
          >
            {isLoading ? (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full"
              />
            ) : (
              "Update Password & Continue"
            )}
          </Button>
        </form>
      </motion.div>
    </div>
  );
}
