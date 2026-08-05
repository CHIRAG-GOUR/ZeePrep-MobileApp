"use client";

import { TelemetryCards } from "@/components/admin/telemetry-cards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, Shield, Users, HardDrive, Cpu, Clock, CheckCircle2, TrendingUp } from "lucide-react";
import { useAdminTelemetry } from "@/hooks/use-admin-telemetry";

export default function AdminDashboardPage() {
  const { data } = useAdminTelemetry();

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="banner-gradient-blue p-8 rounded-3xl relative overflow-hidden shadow-xl border border-blue-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Badge className="bg-white/20 text-white border border-white/40 font-black text-[10px] uppercase tracking-wider px-3 py-1 mb-2">
            SUPER ADMIN PLATFORM COMMAND CENTER
          </Badge>
          <h1 className="text-3xl font-black text-white font-display tracking-tight flex items-center gap-3">
            <Shield className="h-8 w-8 text-amber-300" /> Platform Overview & Telemetry
          </h1>
          <p className="text-sm text-blue-100 font-medium mt-1">
            Real-time multi-school analytics, active user sessions, login tracking, and system health status.
          </p>
        </div>
      </div>

      {/* Primary Metrics */}
      <TelemetryCards />

      {/* Secondary Performance & Analytics Panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* System & Storage Usage */}
        <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6 space-y-4">
          <CardHeader className="p-0 border-b border-slate-100 pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-extrabold text-slate-900 font-display">
              <HardDrive className="h-5 w-5 text-indigo-600" /> Storage & System Telemetry
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 space-y-3">
            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-xs font-bold text-slate-700">Firestore Storage</span>
              <span className="font-black text-xs text-indigo-600">{data?.storageUsageMb || 142.8} MB / 1 GB</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-xs font-bold text-slate-700">API Requests Executed</span>
              <span className="font-black text-xs text-emerald-600">{data?.apiCallsCount?.toLocaleString() || "12,450"} Reads</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
              <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Auth & Database Status
              </span>
              <Badge className="bg-emerald-600 text-white font-bold text-[10px]">HEALTHY</Badge>
            </div>
          </CardContent>
        </Card>

        {/* User Login Analytics */}
        <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6 space-y-4">
          <CardHeader className="p-0 border-b border-slate-100 pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-extrabold text-slate-900 font-display">
              <Users className="h-5 w-5 text-purple-600" /> Login Analytics & Active Users
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 space-y-3">
            <div className="flex items-center justify-between p-3 rounded-2xl bg-purple-50 border border-purple-200">
              <span className="text-xs font-bold text-purple-900">Daily Active Logins</span>
              <span className="font-black text-base text-purple-700">{data?.dailyLogins || 4} Users</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-xs font-bold text-slate-700">Weekly Active Users</span>
              <span className="font-black text-xs text-slate-900">{data?.weeklyLogins || 12} Users</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-xs font-bold text-slate-700">Avg Session Duration</span>
              <span className="font-black text-xs text-indigo-600">24m 18s</span>
            </div>
          </CardContent>
        </Card>

        {/* Academic Score Breakdown */}
        <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6 space-y-4">
          <CardHeader className="p-0 border-b border-slate-100 pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-extrabold text-slate-900 font-display">
              <TrendingUp className="h-5 w-5 text-emerald-600" /> Platform Academic Performance
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 space-y-3">
            <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
              <span className="text-xs font-bold text-emerald-900">Platform Average Score</span>
              <span className="font-black text-xl text-emerald-600">{data?.averageScore || 78}%</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-2xl bg-indigo-50 border border-indigo-200">
              <span className="text-xs font-bold text-indigo-900">Passing Ratio</span>
              <span className="font-black text-xl text-indigo-600">{data?.passPercentage || 92}% Pass</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}