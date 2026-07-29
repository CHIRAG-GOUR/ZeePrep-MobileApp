"use client";

import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import { useAuthStore } from "@/stores/auth-store";
import { FileText, Eye, BookOpen, Layers } from "lucide-react";
import Link from "next/link";
import type { ExamAttempt } from "@/types";

export default function StudentReportsPage() {
  const { user } = useAuthStore();
  const studentUid = user?.uid || "";

  const { data: attempts = [], isLoading } = useQuery<ExamAttempt[]>({
    queryKey: ["student-reports-list", studentUid],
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

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-black text-slate-900 font-display">My Exam Reports & Score Audits</h1>
        <p className="text-xs text-slate-500 mt-1">Review diagnostic reports, accuracy breakdowns, and teacher feedback</p>
      </div>

      <Card className="figma-card bg-white border border-slate-200 rounded-3xl">
        <CardHeader>
          <CardTitle className="font-display font-extrabold text-lg text-slate-900 flex items-center gap-2">
            <FileText className="h-5 w-5 text-indigo-600" /> Completed Exam Reports
          </CardTitle>
        </CardHeader>
        <CardContent>
          {attempts.length === 0 ? (
            <div className="p-12 text-center bg-slate-50 rounded-2xl border border-slate-200 border-dashed space-y-3">
              <Layers className="h-10 w-10 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-slate-800">No Exam Reports Available</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                You haven't submitted any exams yet. Complete a mock examination to generate your live diagnostic report.
              </p>
              <div className="pt-2">
                <Link href="/student/test">
                  <button className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-sm">
                    <BookOpen className="h-4 w-4" /> Attempt Active Exam
                  </button>
                </Link>
              </div>
            </div>
          ) : (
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
                          <button className="h-8 px-3 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold text-xs flex items-center gap-1">
                            <Eye className="h-3.5 w-3.5" /> View Report
                          </button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
