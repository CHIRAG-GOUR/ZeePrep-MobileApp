"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { AnimatedExamIllustration } from "@/components/auth/animated-exam-illustration";
import { ZeePrepLogo } from "@/components/shared/zeeprep-logo";
import { useAuthStore } from "@/stores/auth-store";
import { ROLE_DASHBOARD } from "@/lib/constants";

export default function LoginPage() {
  const [isHoveringForm, setIsHoveringForm] = useState(false);
  const { user, isAuthenticated } = useAuthStore();
  const router = useRouter();

  // Auto-redirect if user already has an active authenticated session
  useEffect(() => {
    if (isAuthenticated && user?.role) {
      const dest = ROLE_DASHBOARD[user.role] || "/admin";
      router.push(dest);
    }
  }, [isAuthenticated, user, router]);

  return (
    <div className="min-h-screen w-full bg-white flex flex-col lg:flex-row overflow-x-hidden">
      {/* Left Side: Animated Illustration */}
      <div className="hidden lg:flex lg:w-1/2 bg-canvas relative items-center justify-center p-8 lg:sticky lg:top-0 lg:h-screen border-r border-slate-200">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]"></div>

        <AnimatedExamIllustration isHoveringForm={isHoveringForm} />
      </div>

      {/* Right Side: Form Container */}
      <div
        className="w-full lg:w-1/2 flex flex-col items-center justify-center p-4 sm:p-8 md:p-12 min-h-screen overflow-y-auto bg-white relative z-10"
        onMouseEnter={() => setIsHoveringForm(true)}
        onMouseLeave={() => setIsHoveringForm(false)}
        onFocusCapture={() => setIsHoveringForm(true)}
        onBlurCapture={() => setIsHoveringForm(false)}
      >
        <div className="w-full max-w-md my-auto py-6 flex flex-col justify-center space-y-5">
          {/* Logo & Branding */}
          <div className="flex flex-col items-center justify-center text-center space-y-1 mb-1">
            <ZeePrepLogo size="xl" />
            <p className="text-slate-500 text-xs sm:text-sm font-medium">Intelligent Productivity & Diagnostic Portal</p>
          </div>

          <LoginForm />

          <div className="text-center pt-2">
            <p className="text-center text-xs text-slate-400">
              © {new Date().getFullYear()} ZeePrep. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}