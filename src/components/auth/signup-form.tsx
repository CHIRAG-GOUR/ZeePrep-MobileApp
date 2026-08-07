"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Eye, EyeOff, CheckCircle2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSignup } from "@/hooks/use-auth";
import { signInWithGoogle, signUpStudentGoogle } from "@/lib/auth";
import { useAuthStore } from "@/stores/auth-store";
import Link from "next/link";

const AVATARS = [
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Felix",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Luna",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Oliver",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Mia",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Leo"
];

function SignUpFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const queryEmail = searchParams ? searchParams.get("email") || "" : "";
  const queryName = searchParams ? searchParams.get("name") || "" : "";
  const queryProvider = searchParams ? searchParams.get("provider") || "" : "";

  const [isGoogleMode, setIsGoogleMode] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [formError, setFormError] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    schoolName: "CCWS",
    grade: "10",
    stream: "",
    avatarUrl: AVATARS[0]
  });
  const [showPassword, setShowPassword] = useState(false);
  const { signup, isLoading, error } = useSignup();

  useEffect(() => {
    if (queryEmail) {
      setFormData((prev) => ({
        ...prev,
        email: queryEmail,
        name: queryName || prev.name,
      }));
    }
    if (queryProvider === "google") {
      setIsGoogleMode(true);
    }
  }, [queryEmail, queryName, queryProvider]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    try {
      if (isGoogleMode) {
        // Complete Student Profile for Google Auth User (Role is strictly locked to "student")
        const newStudent = await signUpStudentGoogle({
          name: formData.name,
          phone: formData.phone,
          schoolName: formData.schoolName || "Cambridge Court World School",
          grade: formData.grade || "10",
          stream: formData.stream,
          avatarUrl: formData.avatarUrl,
        });

        useAuthStore.getState().setUser(newStudent);
        const maxAge30Days = 60 * 60 * 24 * 30;
        document.cookie = `user_role=student; path=/; max-age=${maxAge30Days}; SameSite=Strict`;
        document.cookie = `user_authenticated=true; path=/; max-age=${maxAge30Days}; SameSite=Strict`;
        router.push("/student");
      } else {
        // Standard Email Student Signup
        await signup(formData.email, formData.password, {
          name: formData.name,
          phone: formData.phone,
          schoolName: formData.schoolName,
          grade: formData.grade,
          stream: formData.stream,
          avatarUrl: formData.avatarUrl
        });
      }
    } catch (err: unknown) {
      const errObj = err as { message?: string; userMessage?: string };
      setFormError(errObj.userMessage || errObj.message || "Failed to complete student registration.");
    }
  };

  const handleGoogleRegisterClick = async () => {
    setGoogleLoading(true);
    setFormError("");
    try {
      const result = await signInWithGoogle();

      if (result.isNewUser && result.googleEmail) {
        setIsGoogleMode(true);
        setFormData((prev) => ({
          ...prev,
          email: result.googleEmail || prev.email,
          name: result.googleName || prev.name,
        }));
      } else if (result.user) {
        useAuthStore.getState().setUser(result.user);
        const maxAge30Days = 60 * 60 * 24 * 30;
        document.cookie = `user_role=${result.user.role}; path=/; max-age=${maxAge30Days}; SameSite=Strict`;
        document.cookie = `user_authenticated=true; path=/; max-age=${maxAge30Days}; SameSite=Strict`;

        if (result.user.role === "superadmin" || result.user.role === "admin") router.push("/admin");
        else if (result.user.role === "teacher") router.push("/teacher");
        else router.push("/student");
      }
    } catch (err: unknown) {
      const errObj = err as { message?: string; userMessage?: string };
      setFormError(errObj.userMessage || errObj.message || "Google sign-in popup was closed or blocked.");
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xl p-8 space-y-6">
      <div className="text-center space-y-1">
        <h2 className="text-xl font-bold text-slate-800">Create Student Account</h2>
        <p className="text-sm text-slate-500">Register as a Student to access class assessments & study materials</p>
      </div>

      {isGoogleMode && (
        <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-xl text-xs font-bold text-indigo-900 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-indigo-600 shrink-0" />
          <div>
            <p>Google Identity Verified: <span className="underline">{formData.email}</span></p>
            <p className="text-[11px] font-normal text-indigo-700">Complete your grade & school details below to finish setup.</p>
          </div>
        </div>
      )}

      {(error || formError) && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-600 text-center">
          {error || formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Avatar Selection */}
        <div className="space-y-2 mb-4">
          <Label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Select Student Avatar</Label>
          <div className="flex justify-between gap-2">
            {AVATARS.map((url, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, avatarUrl: url }))}
                className={`h-12 w-12 rounded-full overflow-hidden border-2 transition-all ${formData.avatarUrl === url ? "border-[#8a1c24] scale-110 shadow-md" : "border-transparent opacity-70 hover:opacity-100 bg-gray-50"}`}
              >
                <img src={url} alt={`Avatar ${idx}`} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label className="text-xs font-bold text-slate-600 mb-1 block">Student Name *</Label>
            <Input id="name" name="name" type="text" placeholder="Full Name" value={formData.name} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 py-3 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-[#8a1c24]" required />
          </div>
          <div>
            <Label className="text-xs font-bold text-slate-600 mb-1 block">Phone Number *</Label>
            <Input id="phone" name="phone" type="tel" placeholder="Phone Number" value={formData.phone} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 py-3 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-[#8a1c24]" required />
          </div>
        </div>

        <div>
          <Label className="text-xs font-bold text-slate-600 mb-1 block">Email Address *</Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="Email address"
            value={formData.email}
            onChange={handleChange}
            readOnly={isGoogleMode}
            className={`w-full border border-slate-200 rounded-xl px-4 py-3 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-[#8a1c24] ${isGoogleMode ? "bg-slate-100 text-slate-600 font-mono cursor-not-allowed" : "bg-slate-50 text-slate-900"}`}
            required
          />
        </div>

        {!isGoogleMode && (
          <div className="relative">
            <Label className="text-xs font-bold text-slate-600 mb-1 block">Password *</Label>
            <Input id="password" name="password" type={showPassword ? "text" : "password"} placeholder="Set Password" value={formData.password} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 py-3 pr-10 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-[#8a1c24]" required />
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-8 text-slate-400 hover:text-slate-600">
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label className="text-xs font-bold text-slate-600 mb-1 block">School *</Label>
            <select id="schoolName" name="schoolName" value={formData.schoolName} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-[#8a1c24]" required>
              <option value="CCIS">CCIS (Cambridge Court Int. School)</option>
              <option value="CCHS">CCHS (Cambridge Court High School)</option>
              <option value="CCWS">CCWS (Cambridge Court World School)</option>
            </select>
          </div>
          <div>
            <Label className="text-xs font-bold text-slate-600 mb-1 block">Grade / Class *</Label>
            <select id="grade" name="grade" value={formData.grade} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-[#8a1c24]" required>
              <option value="6">Grade 6</option>
              <option value="7">Grade 7</option>
              <option value="8">Grade 8</option>
              <option value="9">Grade 9</option>
              <option value="10">Grade 10</option>
              <option value="11">Grade 11</option>
              <option value="12">Grade 12</option>
            </select>
          </div>
        </div>

        {(formData.grade === "11" || formData.grade === "12") && (
          <div>
            <Label className="text-xs font-bold text-slate-600 mb-1 block">Stream *</Label>
            <select id="stream" name="stream" value={formData.stream} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 text-slate-900 rounded-xl px-4 h-12 text-sm focus:outline-none focus:ring-2 focus:ring-[#8a1c24]" required>
              <option value="" disabled>Select Stream</option>
              <option value="PCM">PCM (Physics, Chemistry, Math)</option>
              <option value="PCB">PCB (Physics, Chemistry, Biology)</option>
              <option value="Commerce">Commerce</option>
              <option value="Humanities">Humanities</option>
            </select>
          </div>
        )}

        <Button type="submit" className="w-full h-12 bg-[#8a1c24] hover:bg-[#6b151b] text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-colors disabled:opacity-70 mt-2" disabled={isLoading}>
          {isLoading ? (
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }} className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full" />
          ) : isGoogleMode ? (
            "Complete Student Profile & Sign Up"
          ) : (
            "Register Student Account"
          )}
        </Button>

        {!isGoogleMode && (
          <>
            <div className="relative my-4 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <span className="relative bg-white px-3 text-xs text-slate-400 font-bold uppercase">Or Register With</span>
            </div>

            <button
              type="button"
              onClick={handleGoogleRegisterClick}
              disabled={googleLoading}
              className="w-full h-12 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-700 transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-60"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              {googleLoading ? "Connecting Google..." : "Continue with Google"}
            </button>
          </>
        )}

        <div className="text-center pt-2">
          <Link href="/login" className="text-sm text-[#8a1c24] hover:text-[#6b151b] font-medium hover:underline focus:outline-none">
            Already have an account? Sign in
          </Link>
        </div>
      </form>
    </div>
  );
}

export function SignUpForm() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm font-bold text-slate-500">Loading signup...</div>}>
      <SignUpFormContent />
    </Suspense>
  );
}
