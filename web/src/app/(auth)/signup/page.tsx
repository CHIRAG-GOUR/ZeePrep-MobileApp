"use client";

import { useState } from "react";
import { SignUpForm } from "@/components/auth/signup-form";
import { AnimatedExamIllustration } from "@/components/auth/animated-exam-illustration";

export default function SignUpPage() {
  const [isHoveringForm, setIsHoveringForm] = useState(false);

  return (
    <div className="h-screen w-full overflow-hidden flex flex-col lg:flex-row bg-white">
      {/* Left Side: Animated Illustration */}
      <div className="hidden lg:flex w-1/2 bg-canvas relative items-center justify-center overflow-hidden border-r border-slate-200 p-8">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]"></div>
        
        <AnimatedExamIllustration isHoveringForm={isHoveringForm} />
      </div>

      {/* Right Side: Form */}
      <div 
        className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-8 relative z-10 bg-white overflow-y-auto lg:overflow-hidden h-full"
        onMouseEnter={() => setIsHoveringForm(true)}
        onMouseLeave={() => setIsHoveringForm(false)}
        onFocusCapture={() => setIsHoveringForm(true)}
        onBlurCapture={() => setIsHoveringForm(false)}
      >
        <div className="w-full max-w-md my-auto flex flex-col justify-center h-full max-h-[900px]">
          {/* Logo & Branding */}
          <div className="text-center mb-6">
            <h1 className="text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-[#8a1c24] to-[#c62828] mb-3">
              ZeePrep
            </h1>
            <p className="text-slate-500 text-lg">Intelligent productivity for students</p>
          </div>

          <SignUpForm />
          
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
