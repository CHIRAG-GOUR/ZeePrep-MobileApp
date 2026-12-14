"use client";

import { SchoolSelect } from "@/components/auth/school-select";
import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ShieldCheck, Mail, CheckCircle2, AlertCircle, ArrowRight, Eye, EyeOff, BookOpen, Clock, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ZeePrepLogo } from "@/components/shared/zeeprep-logo";
import {
  isTrustedTeacherDomain,
  registerTeacherEmailPassword,
  registerTeacherGoogle,
  TRUSTED_TEACHER_DOMAINS,
} from "@/lib/teacher-auth";
import { auth } from "@/lib/firebase";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import Link from "next/link";
import { useAuthStore } from "@/stores/auth-store";

function TeacherRegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setUser = useAuthStore((state) => state.setUser);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [subject, setSubject] = useState("Mathematics");
  const [grade, setGrade] = useState("10");
  const [section, setSection] = useState("A");
  const [stream, setStream] = useState("Science");
  const [board, setBoard] = useState("CBSE");
  const [school, setSchool] = useState({ id: "", name: "" });

  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [registrationResult, setRegistrationResult] = useState<{
    requiresApproval: boolean;
    email: string;
  } | null>(null);

  // Google Registration Academic Details Modal State
  const [showGoogleAcademicModal, setShowGoogleAcademicModal] = useState(false);

  const cleanEmail = email.toLowerCase().trim();
  const isTrustedDomain = isTrustedTeacherDomain(cleanEmail);

  // Handle Email + Password Registration
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!name.trim()) {
      setFormError("Please enter your full name.");
      return;
    }
    if (!cleanEmail) {
      setFormError("Please enter a valid work email address.");
      return;
    }
    if (password.length < 8) {
      setFormError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    if (!school.id) {
      setFormError("Please choose your school.");
      return;
    }
    setIsLoading(true);

    try {
      const res = await registerTeacherEmailPassword({
        schoolId: school.id,
        schoolName: school.name,
        name,
        email: cleanEmail,
        password,
        subject,
        grade,
        section,
        stream: Number(grade) >= 11 ? stream : "",
        board,
      });

      setUser(res.user);
      setRegistrationResult({
        requiresApproval: res.requiresApproval,
        email: cleanEmail,
      });
    } catch (err: any) {
      console.error("[TeacherRegister] Error:", err);
      setFormError(err?.userMessage || err?.message || "Failed to submit teacher registration.");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Google Sign-In Registration
  const handleGoogleSignIn = async () => {
    setFormError("");
    if (!school.id) {
      setFormError("Please choose your school.");
      return;
    }
    setIsLoading(true);

    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);

      if (result.user && result.user.email) {
        const googleEmail = result.user.email.toLowerCase().trim();
        // Check domain
        const isTrusted = isTrustedTeacherDomain(googleEmail);

        // Call registerTeacherGoogle with default academic settings
        const res = await registerTeacherGoogle({
          schoolId: school.id,
          schoolName: school.name,
          subject,
          grade,
          section,
          stream: Number(grade) >= 11 ? stream : "",
          board,
        });

        setUser(res.user);
        setRegistrationResult({
          requiresApproval: res.requiresApproval,
          email: googleEmail,
        });
      }
    } catch (err: any) {
      console.error("[TeacherGoogleRegister] Error:", err);
      setFormError(err?.userMessage || err?.message || "Google sign-in registration failed.");
    } finally {
      setIsLoading(false);
    }
  };

  // Registration Result Screens
  if (registrationResult) {
    if (registrationResult.requiresApproval) {
      return (
        <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-8 max-w-md w-full text-center space-y-5 shadow-2xl border border-slate-200"
          >
            <div className="h-16 w-16 rounded-3xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
              <Clock className="h-9 w-9" />
            </div>
            <div className="space-y-1">
              <span className="px-3 py-1 bg-amber-100 text-amber-800 text-[10px] font-black uppercase rounded-full border border-amber-200">
                Status: Pending Super Admin Approval
              </span>
              <h2 className="text-xl font-black text-slate-900 pt-2">Registration Submitted Successfully</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Your Teacher account request for <strong>{registrationResult.email}</strong> is awaiting Super Admin approval.
              </p>
            </div>
            <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-2xl text-left space-y-1 text-xs text-amber-950">
              <p className="font-extrabold text-amber-900 flex items-center gap-1.5">
                <UserCheck className="h-4 w-4" /> Super Admin Portal Approval Required
              </p>
              <p className="text-[11px] text-amber-700 font-medium leading-relaxed">
                Super Admins have been notified. Once your request is approved in the Super Admin portal, your Teacher Portal access will be activated.
              </p>
            </div>
            <Link href="/login">
              <Button className="w-full h-12 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-sm shadow-md">
                Return to Teacher Login
              </Button>
            </Link>
          </motion.div>
        </div>
      );
    } else {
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
              <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase rounded-full border border-emerald-200">
                Status: Verify your email to activate
              </span>
              <h2 className="text-2xl font-black text-slate-900 pt-2">Teacher Account Created!</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Registered under trusted domain: <strong>{registrationResult.email}</strong>.
              </p>
            </div>
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-left space-y-1 text-xs text-emerald-900">
              <p className="font-extrabold flex items-center gap-1.5 text-emerald-800">
                <Mail className="h-4 w-4" /> Email Verification Sent
              </p>
              <p className="text-[11px] text-emerald-700 font-medium">
                Please check your inbox to verify your work email address before logging in.
              </p>
            </div>
            <Link href="/login">
              <Button className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm shadow-md gap-2">
                Proceed to Teacher Login <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </motion.div>
        </div>
      );
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-3xl p-8 max-w-lg w-full space-y-6 shadow-2xl border border-slate-200"
      >
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-2">
            <ZeePrepLogo size="md" />
          </div>
          <span className="inline-block px-3 py-1 bg-indigo-50 text-indigo-700 text-[10px] font-extrabold uppercase tracking-wider rounded-full border border-indigo-100">
            Dedicated Faculty Portal
          </span>
          <h2 className="text-2xl font-black text-slate-900">Teacher Registration</h2>
          <p className="text-xs text-slate-500 font-medium">
            Register your faculty account with institutional details and academic specialization.
          </p>
        </div>

        {/* Google Sign-In Option */}
        <Button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={isLoading}
          variant="outline"
          className="w-full h-11 bg-white hover:bg-canvas border-slate-200 text-slate-700 font-extrabold text-xs rounded-xl shadow-xs gap-3"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24">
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

        <div className="relative flex items-center justify-center">
          <div className="border-t border-slate-200 w-full" />
          <span className="bg-white px-3 text-[10px] font-extrabold uppercase text-slate-400 absolute">
            Or Register with Email
          </span>
        </div>

        {/* Domain Helper Banner */}
        <div className="p-3 bg-canvas border border-slate-200 rounded-2xl text-xs space-y-1 text-slate-600">
          <p className="font-extrabold text-slate-800 flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600" /> Trusted Institutional Domains (Instant Activation):
          </p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {TRUSTED_TEACHER_DOMAINS.map((d) => (
              <span key={d} className="px-2 py-0.5 bg-white border border-slate-200 text-indigo-700 rounded-md font-mono text-[11px] font-bold">
                @{d}
              </span>
            ))}
          </div>
          <p className="text-[10px] text-slate-500 font-medium pt-1">
            Non-trusted domains require Super Admin portal approval before access is granted.
          </p>
        </div>

        {formError && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-700 text-center leading-relaxed">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-slate-700 uppercase">Full Name</label>
              <Input
                type="text"
                aria-label="Dr. Ramesh Sharma" placeholder="Dr. Ramesh Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 bg-canvas border-slate-200 rounded-xl text-sm font-medium"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-slate-700 uppercase">Work Email</label>
              <Input
                type="email"
                aria-label="teacher@school.com" placeholder="teacher@school.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 bg-canvas border-slate-200 rounded-xl text-sm font-medium"
                required
              />
            </div>
          </div>

          {cleanEmail && (
            <p className={`text-[10px] font-bold ${isTrustedDomain ? "text-emerald-600" : "text-amber-600"}`}>
              {isTrustedDomain
                ? "✓ Trusted Domain — Instant Account Activation"
                : "⚡ Non-trusted domain — Requires Super Admin Approval"}
            </p>
          )}

          {/* Academic Permissions Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="schoolId" className="text-[11px] font-extrabold text-slate-700 uppercase">School</label>
              <SchoolSelect value={school.id} onChange={setSchool} className="w-full h-11 bg-canvas border border-slate-200 rounded-xl text-xs font-bold px-3 text-slate-800" />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-slate-700 uppercase">Primary Subject</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full h-11 bg-canvas border border-slate-200 rounded-xl text-xs font-bold px-3 text-slate-800"
              >
                <option value="Mathematics">Mathematics</option>
                <option value="Physics">Physics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="Biology">Biology</option>
                <option value="Science">Science</option>
                <option value="English">English</option>
                <option value="Social Studies">Social Studies</option>
                <option value="Computer Science">Computer Science</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-slate-700 uppercase">Class / Grade</label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full h-11 bg-canvas border border-slate-200 rounded-xl text-xs font-bold px-3 text-slate-800"
              >
                <option value="6">Class 6</option>
                <option value="7">Class 7</option>
                <option value="8">Class 8</option>
                <option value="9">Class 9</option>
                <option value="10">Class 10</option>
                <option value="11">Class 11</option>
                <option value="12">Class 12</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-slate-700 uppercase">Section</label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full h-11 bg-canvas border border-slate-200 rounded-xl text-xs font-bold px-3 text-slate-800"
              >
                <option value="A">Section A</option>
                <option value="B">Section B</option>
                <option value="C">Section C</option>
                <option value="D">Section D</option>
                <option value="E">Section E</option>
              </select>
            </div>

            {Number(grade) >= 11 && (
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-700 uppercase">Stream</label>
                <select
                  value={stream}
                  onChange={(e) => setStream(e.target.value)}
                  className="w-full h-11 bg-canvas border border-slate-200 rounded-xl text-xs font-bold px-3 text-slate-800"
                >
                  <option value="Science">Science (PCM/PCB)</option>
                  <option value="Commerce">Commerce</option>
                  <option value="Arts">Arts / Humanities</option>
                </select>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-extrabold text-slate-700 uppercase">Create Password</label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                aria-label="At least 8 characters" placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
            <label className="text-[11px] font-extrabold text-slate-700 uppercase">Confirm Password</label>
            <Input
              type="password"
              aria-label="Confirm your password" placeholder="Confirm your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-11 bg-canvas border-slate-200 rounded-xl text-sm font-medium"
              required
            />
          </div>

          <Button
            type="submit"
            disabled={isLoading}
            className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-extrabold text-sm shadow-md transition-all mt-2"
          >
            {isLoading ? (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full"
              />
            ) : (
              "Submit Teacher Registration"
            )}
          </Button>
        </form>

        <div className="text-center pt-2 border-t border-slate-100">
          <Link href="/login" className="text-xs text-slate-600 hover:text-indigo-600 font-bold">
            Already registered? <span className="text-indigo-600 underline">Teacher Login</span>
          </Link>
        </div>
      </motion.div>
    </div>
  );
}

export default function RegisterTeacherPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas flex items-center justify-center text-xs font-bold text-slate-500">Loading Teacher Registration...</div>}>
      <TeacherRegisterContent />
    </Suspense>
  );
}
