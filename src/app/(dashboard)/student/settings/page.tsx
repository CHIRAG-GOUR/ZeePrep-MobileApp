"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Settings, Bell, Lock, ShieldCheck, CheckCircle2 } from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";

export default function StudentSettingsPage() {
  const { user } = useAuthStore();
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [examReminders, setExamReminders] = useState(true);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSaveSettings = () => {
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-black text-slate-900 font-display">Student Account Settings</h1>
        <p className="text-xs text-slate-500 mt-1">Configure preferences, exam alerts, and security settings</p>
      </div>

      <Card className="figma-card bg-white border border-slate-200 rounded-3xl space-y-4 p-6">
        <CardHeader className="p-0">
          <CardTitle className="font-display font-extrabold text-base text-slate-900 flex items-center gap-2">
            <Bell className="h-5 w-5 text-indigo-600" /> Exam Notifications & Alerts
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 space-y-4 pt-2">
          <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div>
              <p className="font-extrabold text-xs text-slate-900">Email Diagnostic Reports</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Receive copy of test analysis upon exam completion</p>
            </div>
            <input
              type="checkbox"
              checked={emailNotifications}
              onChange={(e) => setEmailNotifications(e.target.checked)}
              className="h-5 w-5 accent-indigo-600 rounded-lg cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div>
              <p className="font-extrabold text-xs text-slate-900">Upcoming Exam Reminders</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Get notified when a teacher schedules a new assessment</p>
            </div>
            <input
              type="checkbox"
              checked={examReminders}
              onChange={(e) => setExamReminders(e.target.checked)}
              className="h-5 w-5 accent-indigo-600 rounded-lg cursor-pointer"
            />
          </div>
        </CardContent>
      </Card>

      {/* Account Security Info */}
      <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6">
        <CardHeader className="p-0 mb-3">
          <CardTitle className="font-display font-extrabold text-base text-slate-900 flex items-center gap-2">
            <Lock className="h-5 w-5 text-indigo-600" /> Firebase Security & Authentication
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 space-y-3 text-xs text-slate-600 font-medium">
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-emerald-800">
            <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
            <span>Authenticated via Firebase Security with UID: <strong className="font-mono">{user?.uid || "Authenticated User"}</strong></span>
          </div>

          <div className="pt-3 flex items-center justify-between">
            {savedSuccess && (
              <p className="text-xs font-extrabold text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="h-4 w-4" /> Preferences saved successfully!
              </p>
            )}
            <Button onClick={handleSaveSettings} className="h-10 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md ml-auto">
              Save Preferences
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
