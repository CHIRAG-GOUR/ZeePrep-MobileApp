"use client";

import React, { useState, useEffect } from "react";
import { useThemeStore } from "@/stores/theme-store";
import { useAuthStore } from "@/stores/auth-store";
import { Monitor, BookOpen, Layers, Award, User, LogOut, ShieldCheck, Volume2, Wifi, Folder, Settings } from "lucide-react";
import Link from "next/link";

export function WindowsXPTaskbar() {
  const { theme, toggleTheme } = useThemeStore();
  const { user, logout } = useAuthStore();
  const [startOpen, setStartOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState("");

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  if (theme !== "windows-xp") return null;

  return (
    <>
      {/* Start Menu Popup */}
      {startOpen && (
        <div className="fixed bottom-9 left-0 w-80 bg-white border-2 border-indigo-700 rounded-t-xl shadow-2xl z-[999999] overflow-hidden font-sans border-b-0">
          {/* Start Menu Header */}
          <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-blue-800 p-3 text-white flex items-center gap-3 border-b-2 border-amber-400">
            <div className="h-10 w-10 rounded-lg bg-amber-400 p-0.5 border border-white shadow-md overflow-hidden shrink-0">
              <div className="h-full w-full bg-blue-900 rounded font-black text-white flex items-center justify-center text-lg">
                {user?.name?.[0]?.toUpperCase() || "Z"}
              </div>
            </div>
            <div>
              <p className="font-extrabold text-sm text-white drop-shadow">{user?.name || "ZeePrep Student"}</p>
              <p className="text-[10px] text-blue-200 uppercase tracking-wider font-bold">{user?.role || "Student"} Account</p>
            </div>
          </div>

          {/* Start Menu Content (Two Columns) */}
          <div className="grid grid-cols-2 bg-slate-100 text-xs">
            {/* Left Column (Apps) */}
            <div className="p-2 space-y-1 bg-white border-r border-slate-300">
              <Link href="/student/test" onClick={() => setStartOpen(false)} className="p-2 rounded hover:bg-blue-600 hover:text-white flex items-center gap-2 font-bold text-slate-800 block">
                <BookOpen className="h-4 w-4 text-blue-600" /> Exam Portal
              </Link>
              <Link href="/teacher/questions" onClick={() => setStartOpen(false)} className="p-2 rounded hover:bg-blue-600 hover:text-white flex items-center gap-2 font-bold text-slate-800 block">
                <Layers className="h-4 w-4 text-emerald-600" /> Question Bank
              </Link>
              <Link href="/student/global-report" onClick={() => setStartOpen(false)} className="p-2 rounded hover:bg-blue-600 hover:text-white flex items-center gap-2 font-bold text-slate-800 block">
                <Award className="h-4 w-4 text-amber-500" /> Global Reports
              </Link>
              <Link href="/student/ai-tutor" onClick={() => setStartOpen(false)} className="p-2 rounded hover:bg-blue-600 hover:text-white flex items-center gap-2 font-bold text-slate-800 block">
                <Monitor className="h-4 w-4 text-purple-600" /> AI Tutor
              </Link>
            </div>

            {/* Right Column (Windows Links) */}
            <div className="p-2 space-y-1 bg-blue-50/60 font-semibold text-blue-950">
              <div className="p-1.5 hover:bg-blue-200 rounded cursor-pointer flex items-center gap-1.5">
                <Folder className="h-4 w-4 text-blue-700" /> My Documents
              </div>
              <div className="p-1.5 hover:bg-blue-200 rounded cursor-pointer flex items-center gap-1.5">
                <Monitor className="h-4 w-4 text-blue-700" /> My Computer
              </div>
              <div className="p-1.5 hover:bg-blue-200 rounded cursor-pointer flex items-center gap-1.5">
                <Settings className="h-4 w-4 text-blue-700" /> Control Panel
              </div>
              <div className="p-1.5 hover:bg-blue-200 rounded cursor-pointer flex items-center gap-1.5" onClick={toggleTheme}>
                Switch to Modern Theme
              </div>
            </div>
          </div>

          {/* Start Menu Footer Bar */}
          <div className="bg-gradient-to-r from-blue-800 to-indigo-900 p-2 text-white flex items-center justify-between border-t border-blue-600">
            <button onClick={toggleTheme} className="text-[11px] font-bold flex items-center gap-1 hover:underline">
              <User className="h-3.5 w-3.5 text-amber-300" /> Switch Theme
            </button>
            <button onClick={() => { logout(); setStartOpen(false); }} className="text-[11px] font-bold text-rose-300 flex items-center gap-1 hover:underline">
              <LogOut className="h-3.5 w-3.5" /> Turn Off Computer
            </button>
          </div>
        </div>
      )}

      {/* Taskbar Bar */}
      <div className="theme-xp-taskbar">
        <div className="flex items-center gap-2">
          {/* Start Button */}
          <button onClick={() => setStartOpen(!startOpen)} className="theme-xp-start-btn">
            <span className="text-amber-300 font-black text-xs">❖</span> start
          </button>

          {/* Window Tab */}
          <div className="px-3 py-1 bg-gradient-to-b from-blue-400 to-blue-700 text-white text-xs font-bold rounded border border-blue-900 shadow-inner flex items-center gap-1.5 max-w-[200px] truncate">
            <Monitor className="h-3.5 w-3.5 text-amber-300 shrink-0" />
            <span className="truncate">ZeePrep LMS - Windows XP</span>
          </div>
        </div>

        {/* System Notification Tray */}
        <div className="theme-xp-tray">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
          <Volume2 className="h-3.5 w-3.5 text-slate-200" />
          <Wifi className="h-3.5 w-3.5 text-slate-200" />
          <span className="font-mono text-white text-xs pl-1">{currentTime || "11:49 AM"}</span>
        </div>
      </div>
    </>
  );
}
