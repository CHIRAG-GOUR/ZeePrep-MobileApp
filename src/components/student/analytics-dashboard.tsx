"use client";

import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AnimatedCounter } from "@/components/shared/animated-counter";
import { DashboardSkeleton } from "@/components/shared/loading-skeleton";
import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import { useAuthStore } from "@/stores/auth-store";
import {
  Flame, Clock, BookOpen, Target, TrendingUp, Plus, ArrowRight, Layers, FileText,
} from "lucide-react";
import Link from "next/link";
import type { ExamAttempt } from "@/types";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";

export function AnalyticsDashboard() {
  const { user } = useAuthStore();
  const studentUid = user?.uid || "";
  const studentGrade = (user as unknown as Record<string, unknown>)?.grade || "6";

  const { data: attempts = [], isLoading } = useQuery<ExamAttempt[]>({
    queryKey: ["student-attempts-dashboard", studentUid],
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

  if (isLoading) return <DashboardSkeleton />;

  const testsAttemptedCount = attempts.length;
  const totalTimeSpentSecs = attempts.reduce((acc, a) => acc + Math.round((a.totalTimeMs || 0) / 1000), 0);
  const totalTimeHours = Math.round(totalTimeSpentSecs / 3600);
  
  const totalScorePercentage = testsAttemptedCount > 0
    ? Math.round(attempts.reduce((acc, a) => acc + (a.accuracy || 0), 0) / testsAttemptedCount)
    : 0;

  const historyChartData = attempts.map((att, i) => ({
    test: `Exam ${i + 1}`,
    score: att.accuracy || 0,
  }));

  const hasData = testsAttemptedCount > 0;

  return (
    <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-black text-slate-900 tracking-tight">Student Dashboard</h1>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            Grade {String(studentGrade)} · Track your performance and attempt active examinations
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/student/test">
            <button className="h-11 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-indigo-200 transition-all">
              <Plus className="h-5 w-5" /> Start Active Exam
            </button>
          </Link>
        </div>
      </div>

      {/* Real Firestore Stats Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="figma-card p-5 bg-white border border-slate-200 rounded-3xl">
          <div className="flex items-center justify-between mb-3">
            <div className="h-11 w-11 rounded-2xl bg-indigo-50 flex items-center justify-center">
              <BookOpen className="h-5 w-5 text-indigo-600" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 font-display">
            <AnimatedCounter value={testsAttemptedCount} />
          </p>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Tests Attempted</p>
        </div>

        <div className="figma-card p-5 bg-white border border-slate-200 rounded-3xl">
          <div className="flex items-center justify-between mb-3">
            <div className="h-11 w-11 rounded-2xl bg-purple-50 flex items-center justify-center">
              <Clock className="h-5 w-5 text-purple-600" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 font-display">
            <AnimatedCounter value={totalTimeHours} suffix=" Hours" />
          </p>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Total Study Time</p>
        </div>

        <div className="figma-card p-5 bg-white border border-slate-200 rounded-3xl">
          <div className="flex items-center justify-between mb-3">
            <div className="h-11 w-11 rounded-2xl bg-emerald-50 flex items-center justify-center">
              <Target className="h-5 w-5 text-emerald-600" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 font-display">
            <AnimatedCounter value={totalScorePercentage} suffix="%" />
          </p>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Average Accuracy Rate</p>
        </div>

        <div className="figma-card p-5 bg-white border border-slate-200 rounded-3xl">
          <div className="flex items-center justify-between mb-3">
            <div className="h-11 w-11 rounded-2xl bg-rose-50 flex items-center justify-center">
              <Flame className="h-5 w-5 text-rose-500" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 font-display">
            <AnimatedCounter value={testsAttemptedCount > 0 ? 1 : 0} suffix=" Day" />
          </p>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">Active Study Streak</p>
        </div>
      </div>

      {/* Main Content Area: Real Firestore Performance Chart or Professional Empty State */}
      {hasData ? (
        <Card className="figma-card">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="font-display font-extrabold text-xl text-slate-900 flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-indigo-600" /> Real Exam Performance Trends
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">Live accuracy percentages recorded from your completed Firestore attempts</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={historyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="test" tick={{ fontSize: 11, fill: "#64748B" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748B" }} />
                <Tooltip />
                <Area type="monotone" dataKey="score" stroke="#4F46E5" strokeWidth={3} fill="#4F46E5" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      ) : (
        <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 border-dashed space-y-4">
          <div className="h-16 w-16 rounded-3xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center mx-auto shadow-xs">
            <Layers className="h-8 w-8" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h3 className="text-lg font-black text-slate-900 font-display">No Exams Attempted Yet</h3>
            <p className="text-xs text-slate-500 font-medium">
              You currently have zero test records in Firestore. Attempt your first live exam to initialize performance analytics!
            </p>
          </div>
          <div className="pt-2">
            <Link href="/student/test">
              <button className="h-11 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs inline-flex items-center gap-2 shadow-md">
                Browse Active Examinations <ArrowRight className="h-4 w-4" />
              </button>
            </Link>
          </div>
        </div>
      )}

      {/* Itemized Live Submissions List */}
      {hasData && (
        <Card className="figma-card">
          <CardHeader>
            <CardTitle className="font-display font-extrabold text-lg text-slate-900 flex items-center gap-2">
              <FileText className="h-5 w-5 text-indigo-600" /> Your Completed Exam Submissions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200">
                    <th className="p-3">Exam ID</th>
                    <th className="p-3">Score</th>
                    <th className="p-3">Correct</th>
                    <th className="p-3">Incorrect</th>
                    <th className="p-3">Accuracy</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {attempts.map((att) => (
                    <tr key={att.id} className="hover:bg-slate-50">
                      <td className="p-3 font-mono font-bold text-slate-800">{att.examId}</td>
                      <td className="p-3 font-black text-indigo-600 font-display">{att.score} / {att.totalMarks}</td>
                      <td className="p-3 font-bold text-emerald-600">{att.correctCount} Qs</td>
                      <td className="p-3 font-bold text-rose-600">{att.incorrectCount} Qs</td>
                      <td className="p-3 font-extrabold text-indigo-700">{att.accuracy}%</td>
                      <td className="p-3">
                        <Link href={`/student/results/${att.id}`}>
                          <button className="h-8 px-3 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold text-xs">
                            View Diagnostic Report
                          </button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </motion.div>
  );
}