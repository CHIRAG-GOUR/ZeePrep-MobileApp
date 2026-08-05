"use client";

import { useState } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { AnimatedExamIllustration } from "@/components/auth/animated-exam-illustration";
import { ZeePrepLogo } from "@/components/shared/zeeprep-logo";
import { useThemeStore } from "@/stores/theme-store";
import { Button } from "@/components/ui/button";
import { Sun, Moon } from "lucide-react";

export default function LoginPage() {
  const [isHoveringForm, setIsHoveringForm] = useState(false);
  const { theme, toggleTheme } = useThemeStore();

  return (
    <div className="h-screen w-full overflow-hidden flex flex-col lg:flex-row bg-white dark:bg-slate-950 relative">
      {/* Top Floating Day & Night Theme Switcher Button */}
      <div className="absolute top-4 right-4 z-50">
        <Button
          variant="outline"
          size="sm"
          onClick={toggleTheme}
          title="Switch Day / Night Mode"
          className={theme === "dark"
            ? "h-9 px-3 rounded-xl text-xs font-black bg-slate-900 text-amber-300 border border-slate-700 shadow-md gap-1.5 hover:bg-slate-800"
            : "h-9 px-3 rounded-xl text-xs font-extrabold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 gap-1.5"
          }
        >
          {theme === "dark" ? (
            <>
              <Moon className="h-4 w-4 text-amber-400 fill-amber-400" /> Night Mode
            </>
          ) : (
            <>
              <Sun className="h-4 w-4 text-amber-600 fill-amber-500" /> Day Mode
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