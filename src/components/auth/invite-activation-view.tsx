"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { validateInvitationToken, acceptInvitation } from "@/lib/invitations";
import type { Invitation } from "@/types";
import { createUserWithEmailAndPassword, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { setDocument, COLLECTIONS } from "@/lib/firestore";
import { useAuthStore } from "@/stores/auth-store";
import { Timestamp } from "firebase/firestore";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Shield, CheckCircle2, AlertCircle, Sparkles, Building2, User, KeyRound, ArrowRight } from "lucide-react";

export function InviteActivationView() {
  const params = useParams();
  const router = useRouter();
  const token = params?.token as string;

  const [loading, setLoading] = useState(true);
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [errorReason, setErrorReason] = useState<string | null>(null);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const setUser = useAuthStore((state) => state.setUser);

  useEffect(() => {
    async function checkToken() {
      if (!token) {
        setErrorReason("Missing invitation token.");
        setLoading(false);
        return;
      }
      const res = await validateInvitationToken(token);
      if (!res.valid || !res.invitation) {
        setErrorReason(res.reason || "Invalid invitation token.");
      } else {
        setInvitation(res.invitation);
      }
      setLoading(false);
    }
    checkToken();
  }, [token]);

  const handleCreatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invitation) return;

    if (password.length < 6) {
      setSubmitError("Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setSubmitError("Passwords do not match. Please verify.");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      // 1. Create Firebase Auth User
      const credential = await createUserWithEmailAndPassword(auth, invitation.email, password);
      const uid = credential.user.uid;

      // 2. Create User Profile in Firestore
      const userProfile = {
        uid,
        name: invitation.name,
        email: invitation.email,
        role: invitation.role,
        status: "active" as const,
        schoolName: invitation.schoolName,
        phone: invitation.phone || "",
        grade: invitation.grade || "6",
        classIds: invitation.assignedClasses || [`class-${invitation.grade || "6"}`],
        stream: invitation.stream || "",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        lastLoginAt: Timestamp.now(),
      };

      await setDocument(COLLECTIONS.USERS, uid, userProfile);

      // 3. Mark Invitation as Accepted & Used
      await acceptInvitation(token, uid);

      // 4. Update Auth Store & Set Role Cookie
      setUser(userProfile as any);
      if (typeof document !== "undefined") {
        document.cookie = `user_role=${invitation.role}; path=/; max-age=86400`;
        document.cookie = `user_authenticated=true; path=/; max-age=86400`;
      }

      // 5. Redirect based on role
      if (invitation.role === "admin" || invitation.role === "superadmin") {
        router.push("/admin");
      } else if (invitation.role === "teacher") {
        router.push("/teacher");
      } else {
        router.push("/student");
      }
    } catch (err: any) {
      console.error("[InviteActivation] Error creating account:", err);
      setSubmitError(err?.message || "Failed to create account. Please try again.");
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!invitation) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const googleProvider = new GoogleAuthProvider();
      googleProvider.setCustomParameters({ prompt: "select_account" });
      const credential = await signInWithPopup(auth, googleProvider);

      const uid = credential.user.uid;
      const googleEmail = credential.user.email?.toLowerCase().trim();

      if (googleEmail !== invitation.email.toLowerCase().trim()) {
        setSubmitError(`Please sign in with the invited email address: ${invitation.email}`);
        setSubmitting(false);
        return;
      }

      // Create / Update User Profile in Firestore
      const userProfile = {
        uid,
        name: invitation.name || credential.user.displayName || "User",
        email: invitation.email,
        role: invitation.role,
        status: "active" as const,
        schoolName: invitation.schoolName,
        phone: invitation.phone || "",
        grade: invitation.grade || "6",
        classIds: invitation.assignedClasses || [`class-${invitation.grade || "6"}`],
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        lastLoginAt: Timestamp.now(),
      };

      await setDocument(COLLECTIONS.USERS, uid, userProfile);
      await acceptInvitation(token, uid);

      setUser(userProfile as any);
      if (typeof document !== "undefined") {
        document.cookie = `user_role=${invitation.role}; path=/; max-age=86400`;
        document.cookie = `user_authenticated=true; path=/; max-age=86400`;
      }

      if (invitation.role === "admin" || invitation.role === "superadmin") {
        router.push("/admin");
      } else if (invitation.role === "teacher") {
        router.push("/teacher");
      } else {
        router.push("/student");
      }
    } catch (err: any) {
      console.error("[InviteActivation] Google Auth error:", err);
      setSubmitError(err?.message || "Google Sign-In failed. Please try password setup instead.");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="text-center space-y-4">
          <Loader2 className="h-10 w-10 animate-spin text-indigo-400 mx-auto" />
          <p className="text-sm font-bold text-slate-300">Validating secure invitation token...</p>
        </div>
      </div>
    );
  }

  if (errorReason) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <Card className="max-w-md w-full bg-slate-900 border-slate-800 rounded-3xl p-8 text-center space-y-6 shadow-2xl">
          <div className="h-16 w-16 bg-rose-500/10 border border-rose-500/20 rounded-2xl flex items-center justify-center mx-auto text-rose-500">
            <AlertCircle className="h-8 w-8" />
          </div>
          <div>
            <h2 className="text-xl font-black text-white font-display">Invitation Link Expired or Invalid</h2>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">{errorReason}</p>
          </div>
          <div className="pt-2">
            <Button onClick={() => router.push("/login")} className="w-full h-11 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs">
              Go to Login Page
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 sm:p-6">
      <Card className="max-w-lg w-full bg-slate-900 border-slate-800 rounded-3xl p-8 space-y-6 shadow-2xl relative overflow-hidden">
        {/* Header Branding */}
        <div className="text-center space-y-2">
          <Badge className="bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 font-black text-[10px] uppercase tracking-wider px-3 py-1">
            {invitation?.schoolName || "Cambridge Court School"}
          </Badge>
          <h1 className="text-2xl font-black text-white font-display tracking-tight flex items-center justify-center gap-2">
            <Sparkles className="h-6 w-6 text-amber-400" /> Accept ZeePrep Invitation
          </h1>
          <p className="text-xs text-slate-400 font-medium">
            You have been invited to join as an official <span className="text-indigo-400 font-bold uppercase">{invitation?.role}</span>.
          </p>
        </div>

        {/* Pre-filled Account Card */}
        <div className="p-4 bg-slate-800/60 border border-slate-700/60 rounded-2xl space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-300">
            <span className="font-bold text-slate-400">Full Name:</span>
            <span className="font-black text-white">{invitation?.name}</span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span className="font-bold text-slate-400">Invited Email:</span>
            <span className="font-black text-indigo-300">{invitation?.email}</span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span className="font-bold text-slate-400">Assigned Role:</span>
            <Badge className="bg-indigo-600 text-white font-black text-[10px] uppercase">{invitation?.role}</Badge>
          </div>
        </div>

        {submitError && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" /> {submitError}
          </div>
        )}

        {/* Activation Form */}
        <form onSubmit={handleCreatePassword} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <KeyRound className="h-4 w-4 text-indigo-400" /> Create Your Password
            </label>
            <Input
              type="password"
              required
              placeholder="Enter new password (min. 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 rounded-2xl bg-slate-800 border-slate-700 text-white text-xs px-4"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300">Confirm Password</label>
            <Input
              type="password"
              required
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-11 rounded-2xl bg-slate-800 border-slate-700 text-white text-xs px-4"
            />
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs shadow-lg shadow-indigo-600/30 gap-2"
          >
            {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <>Activate Account & Login <ArrowRight className="h-4 w-4" /></>}
          </Button>
        </form>

        {/* Divider */}
        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-800"></div></div>
          <div className="relative flex justify-center text-[10px] uppercase font-black"><span className="bg-slate-900 px-3 text-slate-500">Or continue with</span></div>
        </div>

        {/* Google Sign-In Option */}
        <Button
          onClick={handleGoogleSignIn}
          disabled={submitting}
          variant="outline"
          className="w-full h-11 rounded-2xl border-slate-700 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs gap-2"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
          </svg>
          Sign in with Google ({invitation?.email})
        </Button>
      </Card>
    </div>
  );
}
