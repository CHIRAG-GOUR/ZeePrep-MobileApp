"use client";

import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import { useAuthStore } from "@/stores/auth-store";
import { Lock, Sparkles, Trophy, Award, TrendingUp, BarChart2, CheckCircle2, ArrowRight } from "lucide-react";
import type { Exam, ExamAttempt } from "@/types";
import Link from "next/link";
import {
  ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";

const SUBJECT_COMPARISON = [
  { subject: "Science / Physics", score: 88 },
  { subject: "Chemistry", score: 82 },
  { subject: "Mathematics", score: 92 },
  { subject: "Biology", score: 78 },
  { subject: "English", score: 95 },
];

const HISTORICAL_TREND = [
  { test: "Mock 1", score: 72 },
  { test: "Mock 2", score: 78 },
  { test: "Mock 3", score: 84 },
  { test: "Mock 4", score: 89 },
  { test: "Final Drill", score: 92 },
];

export default function StudentGlobalReportPage() {
  const { user } = useAuthStore();
  const studentUid = user?.uid || "student-g6-user";

  const { data: allExams = [] } = useQuery<Exam[]>({
    queryKey: ["all-exams-global-report"],
    queryFn: async () => {
      try {
        return await queryDocuments<Exam>(COLLECTIONS.EXAMS);
      } catch {
        return [];
      }
    },
  });

  const { data: userAttempts = [] } = useQuery<ExamAttempt[]>({
    queryKey: ["user-attempts-global-report", studentUid],
    queryFn: async () => {
      try {
        if (!studentUid) return [];
        return await queryDocuments<ExamAttempt>(COLLECTIONS.EXAM_ATTEMPTS, [
          where("studentId", "==", studentUid),
        ]);
      } catch {
        return [];
      }
    },
  });

  const totalAssignedCount = allExams.length || 1;
  const completedCount = userAttempts.length;
  const isUnlocked = completedCount >= totalAssignedCount && completedCount > 0;

  if (!isUnlocked) {
    return (
      <div className="max-w-4xl mx-auto py-12 text-center space-y-6">
        <Card className="figma-card p-10 bg-white border border-slate-200 rounded-3xl space-y-6 shadow-sm">
          <div className="h-16 w-16 rounded-3xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto shadow-xs">
            <Lock className="h-8 w-8" />
          </div>

          <div className="space-y-2 max-w-md mx-auto">
            <h2 className="text-xl font-black text-slate-900 font-display">
              Complete All Assigned Exams to Unlock Report
            </h2>
            <p className="text-xs text-slate-500 font-medium leading-relaxed">
              Complete all assigned examinations to unlock your Global Performance Report.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 max-w-sm mx-auto flex items-center justify-between text-xs font-bold">
            <span className="text-slate-600">Assigned Exams Progress:</span>
            <Badge className="bg-indigo-600 text-white font-black">{completedCount} / {totalAssignedCount} Completed</Badge>
          </div>

          <div className="pt-2">
            <Link href="/student/test">
              <Button className="h-11 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs gap-2 shadow-md">
                Continue Pending Examinations <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 font-display flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-amber-500" /> Global Performance Report
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Cumulative multi-subject analysis across all completed class examinations
          </p>
        </div>
        <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-extrabold text-xs py-1.5 px-3 rounded-full">
          <CheckCircle2 className="h-4 w-4 mr-1" /> All Examinations Completed
        </Badge>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl">
          <p className="text-xs font-bold text-slate-400 uppercase">Overall Aggregate</p>
          <p className="text-3xl font-black text-indigo-600 font-display mt-1">87.4%</p>
          <p className="text-[10px] text-emerald-600 font-bold mt-1">+4.2% from last term</p>
        </Card>

        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl">
          <p className="text-xs font-bold text-slate-400 uppercase">Class Rank</p>
          <p className="text-3xl font-black text-purple-600 font-display mt-1">#3 / 42</p>
          <p className="text-[10px] text-purple-600 font-bold mt-1">Top 7% Percentile</p>
        </Card>

        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl">
          <p className="text-xs font-bold text-slate-400 uppercase">Exams Mastered</p>
          <p className="text-3xl font-black text-emerald-600 font-display mt-1">{completedCount}</p>
          <p className="text-[10px] text-slate-500 font-semibold mt-1">100% Submission Rate</p>
        </Card>

        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl">
          <p className="text-xs font-bold text-slate-400 uppercase">Achievements</p>
          <p className="text-3xl font-black text-amber-500 font-display mt-1">5 Badges</p>
          <p className="text-[10px] text-amber-600 font-bold mt-1">Speed & Accuracy Legend</p>
        </Card>
      </div>

      {/* Subject Radar & Trend Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-4">
          <h3 className="font-extrabold text-base text-slate-900 font-display flex items-center gap-2">
            <BarChart2 className="h-5 w-5 text-indigo-600" /> Subject Comparison Radar
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={SUBJECT_COMPARISON}>
                <PolarGrid stroke="#CBD5E1" />
                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fontWeight: "bold" }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} />
                <Radar name="Mastery %" dataKey="score" stroke="#4F46E5" fill="#4F46E5" fillOpacity={0.4} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-4">
          <h3 className="font-extrabold text-base text-slate-900 font-display flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-purple-600" /> Historical Performance Trend
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={HISTORICAL_TREND}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="test" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="score" stroke="#7C3AED" fill="#7C3AED" fillOpacity={0.2} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}
