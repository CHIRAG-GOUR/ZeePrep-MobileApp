"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, BookOpen, Activity, Plus, FileText } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import { fetchScopedAttempts } from "@/lib/scoped-data";
import Link from "next/link";
import type { Question, ExamAttempt } from "@/types";
import { useAuthStore } from "@/stores/auth-store";

export default function TeacherDashboardPage() {
  const { user } = useAuthStore();
  const isSuperadmin = user?.role === "superadmin";

  const { data: questions = [] } = useQuery<Question[]>({
    queryKey: ["teacher-dashboard-questions", user?.uid],
    queryFn: async () => {
      try {
        const constraints: import("firebase/firestore").QueryConstraint[] = [];
        if (!isSuperadmin && user?.uid) {
          constraints.push(where("createdBy", "==", user.uid));
        }
        return await queryDocuments<Question>(COLLECTIONS.QUESTIONS, constraints);
      } catch {
        return [];
      }
    },
    enabled: !!user?.uid,
  });

  // Attempts for exams this teacher owns or grades they are assigned (rules-scoped).
  const { data: attempts = [] } = useQuery<ExamAttempt[]>({
    queryKey: ["teacher-dashboard-attempts", user?.uid],
    queryFn: async () => {
      try {
        return await fetchScopedAttempts<ExamAttempt>(user);
      } catch {
        return [];
      }
    },
    enabled: !!user?.uid,
  });

  const questionsCount = questions.length;
  const attemptsCount = attempts.length;
  const teacherSubject = (user as unknown as Record<string, string[]>)?.subjectIds?.[0] || "General";
  const teacherSubjects = (user as unknown as Record<string, string[]>)?.subjectIds || [];

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 font-display">Teacher Overview Dashboard</h1>
          <p className="text-xs text-slate-500 mt-1">
            Live Firestore question repository & candidate submissions
            {teacherSubjects.length ? (
               <span className="ml-2 px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px]">
                 {teacherSubject} Teacher
               </span>
            ) : null}
          </p>
        </div>

        <Link href="/teacher/questions">
          <button className="h-10 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md">
            <Plus className="h-4 w-4" /> Upload Questions
          </button>
        </Link>
      </div>
      
      {/* Real Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl">
          <CardContent className="p-0 flex items-center gap-4">
            <div className="h-11 w-11 rounded-2xl bg-indigo-50 flex items-center justify-center">
              <BookOpen className="h-5 w-5 text-indigo-600" />
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900 font-display">{questionsCount}</p>
              <p className="text-xs font-bold text-slate-400 uppercase">Questions Loaded</p>
            </div>
          </CardContent>
        </Card>

        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl">
          <CardContent className="p-0 flex items-center gap-4">
            <div className="h-11 w-11 rounded-2xl bg-emerald-50 flex items-center justify-center">
              <Activity className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900 font-display">{attemptsCount}</p>
              <p className="text-xs font-bold text-slate-400 uppercase">Total Submissions</p>
            </div>
          </CardContent>
        </Card>

        <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl">
          <CardContent className="p-0 flex items-center gap-4">
            <div className="h-11 w-11 rounded-2xl bg-purple-50 flex items-center justify-center">
              <Users className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900 font-display">Active</p>
              <p className="text-xs font-bold text-slate-400 uppercase">Assigned Cohorts</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Live Activity Feed or Clean Empty State */}
      <Card className="figma-card bg-white border border-slate-200 rounded-3xl">
        <CardHeader>
          <CardTitle className="font-display font-extrabold text-lg text-slate-900 flex items-center gap-2">
            <FileText className="h-5 w-5 text-indigo-600" /> Live Student Submissions
          </CardTitle>
        </CardHeader>
        <CardContent>
          {attemptsCount === 0 ? (
            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 border-dashed">
              <p className="text-sm font-bold text-slate-800">No Student Submissions Yet</p>
              <p className="text-xs text-slate-500 mt-1">Student attempt records will appear here automatically upon exam completion.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200">
                    <th className="p-3">Student ID</th>
                    <th className="p-3">Exam ID</th>
                    <th className="p-3">Score</th>
                    <th className="p-3">Accuracy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {attempts.map((att) => (
                    <tr key={att.id} className="hover:bg-slate-50">
                      <td className="p-3 font-bold text-slate-900">{att.studentId}</td>
                      <td className="p-3 font-mono text-slate-600">{att.examId}</td>
                      <td className="p-3 font-black text-indigo-600 font-display">{att.score} / {att.totalMarks}</td>
                      <td className="p-3 font-extrabold text-emerald-600">{att.accuracy}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}