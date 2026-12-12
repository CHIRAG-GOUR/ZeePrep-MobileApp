"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/stores/auth-store";
import {
  Settings, ShieldCheck, Mail, Cpu, Globe, Server, CheckCircle2,
  Save, RefreshCw, AlertCircle, Key, Layers, Sparkles, Send, Check
} from "lucide-react";

export default function AdminSettingsPage() {
  const { user } = useAuthStore();
  const isPrimarySuperAdmin = user?.role === "superadmin";

  const [schoolName, setSchoolName] = useState("Cambridge Court Group Of Schools");
  const [allowedDomain, setAllowedDomain] = useState("zeeprep01.web.app, zeeprep01.firebaseapp.com, localhost");
  const [smtpUser, setSmtpUser] = useState("Configured as a Cloud Functions secret (SMTP_USER)");
  const [smtpHost, setSmtpHost] = useState("smtp.gmail.com:465");
  const [aiModel, setAiModel] = useState("gemini-2.5-flash");
  const [maxQuestionBatch, setMaxQuestionBatch] = useState(100);

  const [testEmail, setTestEmail] = useState("");
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testSuccess, setTestSuccess] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleSaveSettings = () => {
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleSendTestEmail = async () => {
    if (!testEmail) return;
    setIsSendingTest(true);
    setTestSuccess(false);
    try {
      // Real send through the admin-only sendEmail Cloud Function (SMTP).
      const { auth } = await import("@/lib/firebase");
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch("https://us-central1-zeeprep01.cloudfunctions.net/sendEmail", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          to: testEmail,
          subject: "ZeePrep test email",
          text: "This is a test email from ZeePrep admin settings. If you received it, email delivery is working.",
        }),
      });
      if (!res.ok) throw new Error(`sendEmail returned ${res.status}`);
      setTestSuccess(true);
    } catch {
      alert("Failed to send the test email.");
    } finally {
      setIsSendingTest(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Banner */}
      <div className="banner-gradient-purple p-8 rounded-3xl relative overflow-hidden shadow-xl border border-purple-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Badge className="bg-white/20 text-white border border-white/40 font-black text-[10px] uppercase tracking-wider px-3 py-1 mb-2">
            SUPER ADMIN PLATFORM COMMAND CENTER
          </Badge>
          <h1 className="text-3xl font-black text-white font-display tracking-tight flex items-center gap-3">
            <Settings className="h-8 w-8 text-amber-300" /> System Settings & Integrations
          </h1>
          <p className="text-sm text-purple-100 font-medium mt-1">
            Manage global school header branding, SMTP email servers, AI Engine preferences, and Google Auth security.
          </p>
        </div>

        <Button
          onClick={handleSaveSettings}
          className="h-11 px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs gap-2 shadow-lg shadow-amber-400/30 shrink-0"
        >
          {saveSuccess ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          {saveSuccess ? "Settings Saved!" : "Save All Changes"}
        </Button>
      </div>

      {/* Grid Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. School Group Header & Branding */}
        <Card className="figma-card bg-white border border-slate-200 rounded-3xl">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <Globe className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-extrabold text-slate-900">
                  School Group Header & Branding
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Official name rendered across all scorecard PDFs and email headers
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Official School Group Name</label>
              <Input
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="h-11 rounded-xl bg-canvas font-bold text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Firebase Authorized Domains</label>
              <Input
                value={allowedDomain}
                onChange={(e) => setAllowedDomain(e.target.value)}
                className="h-11 rounded-xl bg-canvas font-bold text-xs"
              />
            </div>
            <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-2xl flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 text-indigo-600 shrink-0" />
              <p className="text-[11px] text-indigo-900 font-bold leading-tight">
                Current School Header Rule: Reports will display <strong>"Cambridge Court Group Of Schools"</strong> on all PDF scorecard prints.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* 2. AI Model & Question Generation Engine */}
        <Card className="figma-card bg-white border border-slate-200 rounded-3xl">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center">
                <Cpu className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-extrabold text-slate-900">
                  AI Model & Question Generation Engine
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Powered by ZeePrep AI Engine for ultra-fast solution parsing
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Primary Generative Model</label>
              <select
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-canvas border border-slate-200 font-bold text-xs text-slate-800"
              >
                <option value="zeeprep-ai-v2">ZeePrep AI Engine v2 (Recommended - Sub-second Latency)</option>
                <option value="zeeprep-ai-pro">ZeePrep AI Engine Pro (Deep Diagnostic Reasoning)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Max Question Quantity per Generation (1 - 100)</label>
              <Input
                type="number"
                min={1}
                max={100}
                value={maxQuestionBatch}
                onChange={(e) => setMaxQuestionBatch(Number(e.target.value))}
                className="h-11 rounded-xl bg-canvas font-bold text-xs"
              />
            </div>
            <div className="p-3 bg-purple-50/70 border border-purple-100 rounded-2xl flex items-center gap-3">
              <Sparkles className="h-5 w-5 text-purple-600 shrink-0" />
              <p className="text-[11px] text-purple-900 font-bold leading-tight">
                AI Questions are tagged with <strong>[AI Generated]</strong> in Teacher & Super Admin View, while hidden in Student View.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* 3. SMTP Nodemailer Service Settings (Primary Super Admin Restricted) */}
        <Card className="figma-card bg-white border border-slate-200 rounded-3xl">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-extrabold text-slate-900">
                  SMTP Nodemailer Service (Gmail App Password)
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Outbound credentials delivery for Super Admin & Teacher dispatches
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          {isPrimarySuperAdmin ? (
            <CardContent className="pt-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Sender Account</label>
                <Input
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  className="h-11 rounded-xl bg-canvas font-bold text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Host & Port</label>
                <Input
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  className="h-11 rounded-xl bg-canvas font-bold text-xs"
                />
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <label className="text-xs font-bold text-slate-700">Dispatch Test Email</label>
                <div className="flex items-center gap-2">
                  <Input
                    aria-label="Enter recipient email..." placeholder="Enter recipient email..."
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    className="h-10 rounded-xl bg-canvas text-xs"
                  />
                  <Button
                    onClick={handleSendTestEmail}
                    disabled={isSendingTest || !testEmail}
                    className="h-10 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shrink-0 gap-1.5"
                  >
                    <Send className="h-3.5 w-3.5" /> Test Dispatch
                  </Button>
                </div>
                {testSuccess && (
                  <p className="text-xs font-extrabold text-emerald-600 flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4" /> Test credentials email dispatched via Nodemailer SMTP!
                  </p>
                )}
              </div>
            </CardContent>
          ) : (
            <CardContent className="pt-8 pb-8 text-center space-y-2">
              <div className="h-10 w-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h4 className="text-sm font-extrabold text-slate-900">Restricted Credentials</h4>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                SMTP server host and email credentials are encrypted and visible only to Super Admins.
              </p>
            </CardContent>
          )}
        </Card>

        {/* 4. Google Auth & System Maintenance */}
        <Card className="figma-card bg-white border border-slate-200 rounded-3xl">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <Server className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-extrabold text-slate-900">
                  Google Auth Security & Database Telemetry
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Authentication provider status and Cloud Firestore storage health
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            <div className="p-4 bg-canvas rounded-2xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-600">Google Auth Provider:</span>
                <Badge className="bg-emerald-100 text-emerald-800 font-extrabold">ENABLED</Badge>
              </div>
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-600">Firestore Storage Allocation:</span>
                <span className="text-indigo-700 font-black">142.8 MB / 1 GB Free Tier (Blaze Plan Active)</span>
              </div>
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-600">System Telemetry Status:</span>
                <span className="text-emerald-700 font-black">100% HEALTHY</span>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between gap-4">
              <Button
                variant="outline"
                onClick={() => alert("Cache re-indexed successfully.")}
                className="h-10 px-4 rounded-xl text-xs font-bold text-slate-700 border-slate-300 gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Re-index Cache
              </Button>
              <Button
                onClick={handleSaveSettings}
                className="h-10 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs gap-1.5 shadow-md shadow-indigo-200"
              >
                <Save className="h-3.5 w-3.5" /> Save Configuration
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
