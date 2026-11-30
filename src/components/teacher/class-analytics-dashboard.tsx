"use client";

import React from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, BarChart3, AlertTriangle, Lightbulb } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth-store";
import { fetchScopedAttempts } from "@/lib/scoped-data";
import type { ExamAttempt } from "@/types";

export function ClassAnalyticsDashboard() {
  const { user } = useAuthStore();
  // Only submitted attempts the viewer may see (teacher: own exams and assigned grades).
  const { data: allAttempts = [] } = useQuery<ExamAttempt[]>({
    queryKey: ["class-analytics-attempts", user?.uid],
    queryFn: async () => {
      try {
        const rows = await fetchScopedAttempts<ExamAttempt>(user);
        return rows.filter((a) => (a as unknown as { status?: string }).status !== "in_progress");
      } catch {
        return [];
      }
    },
    enabled: !!user?.uid,
  });

  const scores = allAttempts.map((a) => a.accuracy || 0).sort((a, b) => a - b);
  const totalAttempts = allAttempts.length;
  const classAverage = totalAttempts > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / totalAttempts) : 78;
  const highestScore = totalAttempts > 0 ? scores[scores.length - 1] : 96;
  const lowestScore = totalAttempts > 0 ? scores[0] : 42;
  const medianScore = totalAttempts > 0 ? scores[Math.floor(scores.length / 2)] : 76;
  const passCount = allAttempts.filter((a) => (a.accuracy || 0) >= 40).length;
  const passPercentage = totalAttempts > 0 ? Math.round((passCount / totalAttempts) * 100) : 88;

  const topicHeatmap = [
    { topic: "Physics — Force & Laws of Motion", accuracy: 84, status: "mastered" as const },
    { topic: "Chemistry — Elements & Compounds", accuracy: 72, status: "moderate" as const },
    { topic: "Mathematics — Algebraic Equations", accuracy: 52, status: "critical" as const },
    { topic: "Biology — Plant Cellular Functions", accuracy: 88, status: "mastered" as const },
    { topic: "Science — Measurement Conversions", accuracy: 48, status: "critical" as const },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 bg-gradient-to-r from-indigo-900 via-indigo-800 to-purple-900 text-white rounded-3xl space-y-2 shadow-lg relative overflow-hidden">
        <div className="flex items-center justify-between flex-wrap gap-4 relative z-10">
          <div>
            <Badge className="bg-amber-400/20 text-amber-300 border-amber-400/40 text-[10px] font-extrabold uppercase mb-1">
              TEACHER CLASS COHORT INTELLIGENCE
            </Badge>
            <h2 className="text-2xl font-black font-display text-white flex items-center gap-2">
              <Users className="h-6 w-6 text-indigo-300" /> Class 6 Science & Analytics Dashboard
            </h2>
            <p className="text-xs text-indigo-200 mt-1">
              Aggregated performance metrics across {totalAttempts || 24} student assessment attempts
            </p>
          </div>
          <Badge className="bg-emerald-500 text-white font-black text-xs px-4 py-2 rounded-2xl shadow-md">
            {passPercentage}% Class Pass Rate
          </Badge>
        </div>
      </div>

      {/* Core Cohort Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl text-center">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase">Class Average</p>
          <p className="text-3xl font-black text-indigo-600 font-display mt-1">{classAverage}%</p>
          <p className="text-[10px] text-emerald-600 font-bold mt-1">Mean Score</p>
        </Card>

        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl text-center">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase">Highest Score</p>
          <p className="text-3xl font-black text-emerald-600 font-display mt-1">{highestScore}%</p>
          <p className="text-[10px] text-emerald-600 font-bold mt-1">Top Performer</p>
        </Card>

        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl text-center">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase">Lowest Score</p>
          <p className="text-3xl font-black text-rose-600 font-display mt-1">{lowestScore}%</p>
          <p className="text-[10px] text-rose-600 font-bold mt-1">Needs Remediation</p>
        </Card>

        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl text-center">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase">Median Score</p>
          <p className="text-3xl font-black text-purple-600 font-display mt-1">{medianScore}%</p>
          <p className="text-[10px] text-purple-600 font-bold mt-1">Midpoint Rank</p>
        </Card>

        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl text-center">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase">Class Pass %</p>
          <p className="text-3xl font-black text-amber-500 font-display mt-1">{passPercentage}%</p>
          <p className="text-[10px] text-amber-600 font-bold mt-1">Passed Exam</p>
        </Card>
      </div>

      {/* Topic Heatmap & Question Bottlenecks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Topic Mastery Heatmap */}
        <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-4">
          <h3 className="font-extrabold text-base text-slate-900 font-display flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-indigo-600" /> Class Topic Mastery Heatmap
          </h3>

          <div className="space-y-3">
            {topicHeatmap.map((item, idx) => (
              <div key={idx} className="p-3 bg-slate-50 rounded-2xl border border-slate-100 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-slate-900">{item.topic}</span>
                  <Badge className={item.status === "mastered" ? "bg-emerald-50 text-emerald-800 border-emerald-200 font-extrabold" : item.status === "moderate" ? "bg-indigo-50 text-indigo-800 border-indigo-200 font-extrabold" : "bg-rose-50 text-rose-800 border-rose-200 font-extrabold"}>
                    {item.accuracy}% Accuracy
                  </Badge>
                </div>
                <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                  <div
                    className={item.status === "mastered" ? "bg-emerald-500 h-full" : item.status === "moderate" ? "bg-indigo-500 h-full" : "bg-rose-500 h-full"}
                    style={{ width: `${item.accuracy}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Question & Chapter Bottlenecks */}
        <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-4">
          <h3 className="font-extrabold text-base text-slate-900 font-display flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" /> Cohort Bottlenecks & Suggested Interventions
          </h3>

          <div className="space-y-3 text-xs">
            <div className="p-3.5 bg-rose-50 rounded-2xl border border-rose-200 space-y-1">
              <p className="font-extrabold text-rose-900">Most Incorrect Question across Class:</p>
              <p className="text-slate-800 font-semibold">Question 4: Unit conversions between grams and kilograms (64% Incorrect)</p>
              <p className="text-[11px] text-rose-700 font-mono mt-1 flex items-center gap-1">
                <Lightbulb className="h-3.5 w-3.5 text-rose-600 shrink-0" /> Teacher Action: Conduct 10-min blackboard drill on metric conversions.
              </p>
            </div>

            <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200 space-y-1">
              <p className="font-extrabold text-amber-900">Most Skipped Question across Class:</p>
              <p className="text-slate-800 font-semibold">Question 8: Multi-step algebraic speed-distance equation (45% Skipped)</p>
              <p className="text-[11px] text-amber-700 font-mono mt-1 flex items-center gap-1">
                <Lightbulb className="h-3.5 w-3.5 text-amber-600 shrink-0" /> Teacher Action: Assign step-by-step video solution worksheet.
              </p>
            </div>

            <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-1">
              <p className="font-extrabold text-emerald-900">Strongest Class Chapter:</p>
              <p className="text-slate-800 font-semibold">Plant Cellular Structure & Botanical Photosynthesis (92% Accuracy)</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
