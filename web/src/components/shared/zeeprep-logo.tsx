"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { C } from "@/lib/design-tokens";


interface ZeePrepLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
  variant?: "light" | "dark";
  showText?: boolean;
}

export function ZeePrepLogo({
  className,
  size = "md",
  variant = "light",
  showText = true,
}: ZeePrepLogoProps) {
  const iconSizes = {
    sm: "h-7 w-7",
    md: "h-9 w-9",
    lg: "h-11 w-11",
    xl: "h-14 w-14",
  };

  const textSizes = {
    sm: "text-lg",
    md: "text-xl",
    lg: "text-2xl",
    xl: "text-3xl",
  };

  return (
    <div className={cn("flex items-center gap-3 select-none", className)}>
      {/* High-Definition Vector ZeePrep Logo Badge */}
      <div className={cn("relative shrink-0 flex items-center justify-center", iconSizes[size])}>
        <svg viewBox="0 0 512 512" className="w-full h-full drop-shadow-md">
          <defs>
            <linearGradient id="zpBg" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={C.primary} />
              <stop offset="50%" stopColor={C.indigo700} />
              <stop offset="100%" stopColor={C.indigo800} />
            </linearGradient>
            <linearGradient id="zpGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={C.amber400} />
              <stop offset="100%" stopColor={C.amber500} />
            </linearGradient>
            <linearGradient id="zpSparkle" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={C.white} />
              <stop offset="100%" stopColor={C.indigo100} />
            </linearGradient>
          </defs>

          {/* Background Badge Shield */}
          <rect x="32" y="32" width="448" height="448" rx="112" fill="url(#zpBg)" />
          <rect x="40" y="40" width="432" height="432" rx="104" fill="none" stroke={C.indigo400} strokeWidth="10" strokeOpacity="0.4" />

          {/* Cap Roof */}
          <polygon points="256,112 400,184 256,256 112,184" fill="url(#zpGold)" />

          {/* Cap Base */}
          <path d="M168,218 L168,280 C168,320 206,344 256,344 C306,344 344,320 344,280 L344,218 L256,262 Z" fill={C.white} fillOpacity="0.95" />

          {/* Zee Z Stroke */}
          <path d="M200,168 L312,168 L224,248 L312,248" fill="none" stroke={C.indigo950} strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" />

          {/* Sparkle Accent */}
          <path d="M392,104 C392,128 408,144 432,144 C408,144 392,160 392,184 C392,160 376,144 352,144 C376,144 392,128 392,104 Z" fill="url(#zpSparkle)" />
        </svg>
      </div>

      {/* ZeePrep Brand Typography */}
      {showText && (
        <div className="flex flex-col justify-center leading-none">
          <div className={cn("font-black font-display tracking-tight flex items-center", textSizes[size])}>
            <span className={cn(variant === "dark" ? "text-white" : "bg-gradient-to-r from-indigo-700 via-indigo-600 to-purple-700 bg-clip-text text-transparent")}>
              Zee
            </span>
            <span className={cn(variant === "dark" ? "text-amber-400 font-extrabold" : "text-slate-900 font-extrabold")}>
              Prep
            </span>
          </div>
          <span className={cn("text-[9px] font-bold uppercase tracking-widest mt-0.5", variant === "dark" ? "text-indigo-200" : "text-slate-500")}>
            Smart LMS Platform
          </span>
        </div>
      )}
    </div>
  );
}
