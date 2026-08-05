"use client";

import { useState } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { AnimatedExamIllustration } from "@/components/auth/animated-exam-illustration";
import { ZeePrepLogo } from "@/components/shared/zeeprep-logo";
import { useThemeStore } from "@/stores/theme-store";
import { Button } from "@/components/ui/button";
import { Sparkles, Monitor } from "lucide-react";

export default function LoginPage() {
  const [isHoveringForm, setIsHoveringForm] = useState(false);
  const { theme, toggleTheme } = useThemeStore();

  return (
    <div className="h-screen w-full overflow-hidden flex flex-col lg:flex-row bg-white relative">
      {/* Top Floating Theme Switcher Button */}
      <div className="absolute top-4 right-4 z-50">
        <Button
          variant="outline"
          size="sm"
          onClick={toggleTheme}
          className={theme === "windows-xp"
            ? "h-9 px-3 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-500 text-white border-2 border-blue-800 shadow-md gap-1.5"
            : "h-9 px-3 rounded-xl text-xs font-extrabold bg-white hover:bg-indigo-50 text-indigo-700 border border-slate-200 shadow-xs gap-1.5"
          }
        >
          {theme === "windows-xp" ? (
            <>
              <Monitor className="h-4 w-4 text-amber-300" /> Windows XP Mode
            </>
          ) : (
            <>
              <Monitor className="h-4 w-4 text-indigo-600" /> Modern Theme
            </>
          )}
        </Button>
      </div>

      {/* Left Side: Animated Illustration */}
      <div className="hidden lg:flex w-1/2 bg-slate-50 relative items-center justify-center overflow-hidden border-r border-slate-200 p-8">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]"></div>

        <AnimatedExamIllustration isHoveringForm={isHoveringForm} />
      </div>

      {/* Right Side: Form */}
      <div
        className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-8 relative z-10 bg-white overflow-y-auto lg:overflow-hidden h-full"
        onMouseEnter={() => setIsHoveringForm(true)}
        onMouseLeave={() => setIsHoveringForm(false)}
      >
        <div className="w-full max-w-md my-auto flex flex-col justify-center h-full max-h-[900px]">
          {/* Logo & Branding */}
          <div className="flex flex-col items-center justify-center text-center mb-6">
            <ZeePrepLogo size="xl" />
            <p className="text-slate-500 text-sm font-medium mt-2">Intelligent Productivity & Diagnostic Portal</p>
          </div>

          <LoginForm />

          <div className="mt-8 text-center">
            <p className="text-center text-xs text-slate-400 mt-4">
              © {new Date().getFullYear()} ZeePrep. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}