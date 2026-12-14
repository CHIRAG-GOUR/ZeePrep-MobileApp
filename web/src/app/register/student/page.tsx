"use client";

import { SchoolSelect } from "@/components/auth/school-select";
import { useState, Suspense } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { GraduationCap, CheckCircle2, ArrowRight, Eye, EyeOff, BookOpen, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ZeePrepLogo } from "@/components/shared/zeeprep-logo";
import {
  registerStudentEmailPassword,
  registerStudentGoogle,
  isRecognizedSchoolDomain,
  RECOGNIZED_SCHOOL_DOMAINS,
} from "@/lib/student-auth";
import { auth } from "@/lib/firebase";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import Link from "next/link";
import { useAuthStore } from "@/stores/auth-store";

function StudentRegisterContent() {
  const router = useRouter();
  const setUser = useAuthStore((state) => state.setUser);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [board, setBoard] = useState("CBSE");
  const [school, setSchool] = useState({ id: "", name: "" });
  const [grade, setGrade] = useState("10");
  const [section, setSection] = useState("A");
  const [stream, setStream] = useState("Science");
  const [phone, setPhone] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState("");

  const cleanEmail = email.toLowerCase().trim();
  const isSchoolDomain = isRecognizedSchoolDomain(cleanEmail);

  // Handle Student Email + Password Registration
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!name.trim()) {
      setFormError("Please enter your full name.");
      return;
    }
    if (!cleanEmail) {
      setFormError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setFormError("Password must be at least 6 characters long.");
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
      const studentUser = await registerStudentEmailPassword({
        schoolId: school.id,
        schoolName: school.name,
        name,
        email: cleanEmail,
        password,
        board,
        grade,
        section,
        stream: Number(grade) >= 11 ? stream : "",
        phone,
      });

      setUser(studentUser);
      const maxAgeSeconds = 60 * 60 * 24 * 30; // 30 Days
      document.cookie = `user_role=student; path=/; max-age=${maxAgeSeconds}; SameSite=Strict`;
      document.cookie = `user_authenticated=true; path=/; max-age=${maxAgeSeconds}; SameSite=Strict`;

      router.push("/student");
    } catch (err: any) {
      console.error("[StudentRegister] Error:", err);
      setFormError(err?.userMessage || err?.message || "Failed to create student account.");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Student Google Sign-In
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
        const studentUser = await registerStudentGoogle({
          schoolId: school.id,
          schoolName: school.name,
          board,
          grade,
          section,
          stream: Number(grade) >= 11 ? stream : "",
          phone,
        });

        setUser(studentUser);
        const maxAgeSeconds = 60 * 60 * 24 * 30;
        document.cookie = `user_role=student; path=/; max-age=${maxAgeSeconds}; SameSite=Strict`;
        document.cookie = `user_authenticated=true; path=/; max-age=${maxAgeSeconds}; SameSite=Strict`;

        router.push("/student");
      }
    } catch (err: any) {
      console.error("[StudentGoogleRegister] Error:", err);
      setFormError(err?.userMessage || err?.message || "Google student sign-in failed.");
    } finally {
      setIsLoading(false);
    }
  };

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
          <span className="inline-block px-3 py-1 bg-purple-50 text-purple-700 text-[10px] font-extrabold uppercase tracking-wider rounded-full border border-purple-100">
            Dedicated Student Portal
          </span>
          <h2 className="text-2xl font-black text-slate-900">Student Registration</h2>
          <p className="text-xs text-slate-500 font-medium">
            Create your student account to access interactive assessments, question banks, and learning resources.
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

        {/* Configurable Recognized School Domains Helper */}
        <div className="p-3 bg-canvas border border-slate-200 rounded-2xl text-xs space-y-1 text-slate-600">
          <p className="font-extrabold text-slate-800 flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-purple-600" /> Recognized Institutional School Domains:
          </p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {RECOGNIZED_SCHOOL_DOMAINS.map((d) => (
              <span key={d} className="px-2 py-0.5 bg-white border border-slate-200 text-purple-700 rounded-md font-mono text-[11px] font-bold">
                @{d}
              </span>
            ))}
          </div>
          <p className="text-[10px] text-slate-500 font-medium pt-1">
            Personal emails (Gmail, Yahoo, etc.) are also welcomed as Independent Student Prep accounts.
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
                aria-label="Aarav Sharma" placeholder="Aarav Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 bg-canvas border-slate-200 rounded-xl text-sm font-medium"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-slate-700 uppercase">Email Address</label>
              <Input
                type="email"
                aria-label="student@ccischool.org" placeholder="student@ccischool.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 bg-canvas border-slate-200 rounded-xl text-sm font-medium"
                required
              />
            </div>
          </div>

          {cleanEmail && (
            <p className={`text-[10px] font-bold ${isSchoolDomain ? "text-purple-600" : "text-slate-600"}`}>
              {isSchoolDomain
                ? "✓ Recognized Institutional School Email"
                : "ℹ Registered as Independent Student Prep Account"}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="schoolId" className="text-[11px] font-extrabold text-slate-700 uppercase">School</label>
              <SchoolSelect value={school.id} onChange={setSchool} className="w-full h-11 bg-canvas border border-slate-200 rounded-xl text-xs font-bold px-3 text-slate-800" />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-slate-700 uppercase">Education Board</label>
              <select
                value={board}
                onChange={(e) => setBoard(e.target.value)}
                className="w-full h-11 bg-canvas border border-slate-200 rounded-xl text-xs font-bold px-3 text-slate-800"
              >
                <option value="CBSE">CBSE Board</option>
                <option value="ICSE">ICSE Board</option>
                <option value="State Board">State Board</option>
                <option value="IB">IB International</option>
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
            <label className="text-[11px] font-extrabold text-slate-700 uppercase">Password</label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                aria-label="At least 6 characters" placeholder="At least 6 characters"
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
            className="w-full h-12 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-extrabold text-sm shadow-md transition-all mt-2"
          >
            {isLoading ? (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full"
              />
            ) : (
              "Create Student Account"
            )}
          </Button>
        </form>

        <div className="text-center pt-2 border-t border-slate-100">
          <Link href="/login" className="text-xs text-slate-600 hover:text-purple-600 font-bold">
            Already registered? <span className="text-purple-600 underline">Student Login</span>
          </Link>
        </div>
      </motion.div>
    </div>
  );
}

export default function RegisterStudentPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas flex items-center justify-center text-xs font-bold text-slate-500">Loading Student Registration...</div>}>
      <StudentRegisterContent />
    </Suspense>
  );
}
