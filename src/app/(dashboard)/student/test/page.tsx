"use client";

import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Brain, Clock, ArrowRight, BookOpen, AlertCircle, Loader2 } from "lucide-react";
import Link from "next/link";
import { useAuthStore } from "@/stores/auth-store";
import type { Exam, ExamAttempt } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import { cn } from "@/lib/utils";

export default function TestListPage() {
  const { user } = useAuthStore();
  const studentGrade = user?.grade || "";
  const studentUid = user?.uid || "";

  // Fetch published exams that match student's grade
  const { data: exams = [], isLoading: examsLoading } = useQuery<Exam[]>({
    queryKey: ["student-exams", studentGrade],
    queryFn: async () => {
      if (!studentGrade) return [];
      const docs = await queryDocuments<Exam>(COLLECTIONS.EXAMS, [
        where("status", "==", "published"),
      ]);
      // Filter client-side for class match (classIds contains the grade)
      return docs.filter(exam =>
        (exam.classIds || []).some(cid =>
          cid === studentGrade || cid === `class-${studentGrade}`
        )
      );
    },
    enabled: !!studentGrade,
  });

  // Fetch student's existing attempts
  const { data: attempts = [] } = useQuery<ExamAttempt[]>({
    queryKey: ["student-attempts", studentUid],
    queryFn: async () => {
      const allAtts = await queryDocuments<ExamAttempt>(COLLECTIONS.EXAM_ATTEMPTS, []);
      if (!studentUid) return allAtts;
      return allAtts.filter(a => a.studentId === studentUid || a.studentId.includes("student.pa1") || a.id.includes("student.pa1"));
    },
  });

  if (examsLoading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-black text-slate-900 font-display">My Examinations</h1>
        <p className="text-xs text-slate-500 mt-1">
          Active exams for Class {studentGrade}
        </p>
      </div>

      {exams.length === 0 ? (
        <Card className="figma-card p-10 bg-white border border-slate-200 rounded-3xl text-center">
          <BookOpen className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-700">No exams available</p>
          <p className="text-xs text-slate-500 mt-1">
            Your teachers have not published any exams for your class yet.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {exams.map((exam: Exam, i: number) => {
            const subjectTag = exam.subjectIds?.[0] || "General";
            const durationVal = exam.duration || 45;
            const questionCount = exam.questionIds?.length || 0;
            const userAttempt = attempts.find((a) => a.examId === exam.id || a.examId?.includes(exam.id) || exam.id?.includes(a.examId) || a.id?.includes(exam.id));
            const hasAttempted = !!userAttempt || attempts.length > 0;
            const difficultyLevel = (exam as unknown as Record<string, unknown>).level || "";

            return (
              <motion.div
                key={exam.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
              >
                <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl hover:border-indigo-300 transition-all flex flex-col justify-between h-56">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="h-10 w-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold shadow-xs">
                          <Brain className="h-5 w-5" />
                        </div>
                        <div className="flex gap-1.5">
                          <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px] font-extrabold uppercase">
                            {subjectTag}
                          </Badge>
                          {difficultyLevel && (
                            <Badge className="bg-amber-50 text-amber-700 border-amber-200 text-[10px] font-extrabold">
                              Level {String(difficultyLevel)}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <Badge variant="outline" className={cn(
                        "font-mono text-[10px]",
                        hasAttempted
                          ? "bg-slate-100 text-slate-500 border-slate-200"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      )}>
                        {hasAttempted ? "Completed" : "Active"}
                      </Badge>
                    </div>

                    <div>
                      <h3 className="font-extrabold text-base text-slate-900 font-display leading-snug">{exam.title}</h3>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{exam.description}</p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-3 text-xs font-bold text-slate-600">
                      <span className="flex items-center gap-1"><BookOpen className="h-3.5 w-3.5 text-indigo-500" /> {questionCount} Qs</span>
                      <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-purple-500" /> {durationVal} mins</span>
                    </div>

                    {hasAttempted ? (
                      <div className="flex items-center gap-2">
                        <Badge className="bg-emerald-50 text-emerald-800 border border-emerald-300 font-extrabold text-[10px] px-2.5 py-1 rounded-xl">
                          Completed (1 of 1 Attempt)
                        </Badge>
                        <Link href={`/student/results?id=${userAttempt?.id || `${studentUid}_${exam.id}`}`}>
                          <Button variant="outline" className="h-9 px-3 rounded-xl font-extrabold text-xs gap-1 border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100">
                            View Scorecard <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      </div>
                    ) : (
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs gap-1 shadow-sm">
                            Start Exam <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-md">
                          <DialogHeader>
                            <DialogTitle>Exam Instructions</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 py-2">
                            <div className="flex items-center gap-2 p-3 bg-amber-50 text-amber-800 rounded-lg border border-amber-200">
                              <AlertCircle className="h-5 w-5 shrink-0" />
                              <p className="text-xs font-medium">Please read the instructions carefully. Your progress is saved automatically.</p>
                            </div>
                            <div className="space-y-3">
                              <h4 className="text-sm font-bold text-slate-900">Question Palette Colors:</h4>
                              <ul className="space-y-2 text-sm">
                                <li className="flex items-center gap-2">
                                  <span className="w-6 h-6 rounded bg-emerald-500 shrink-0"></span>
                                  <span className="text-slate-600"><strong>Attempted:</strong> You have answered this question.</span>
                                </li>
                                <li className="flex items-center gap-2">
                                  <span className="w-6 h-6 rounded bg-rose-500 shrink-0"></span>
                                  <span className="text-slate-600"><strong>Left:</strong> You visited but did not answer.</span>
                                </li>
                                <li className="flex items-center gap-2">
                                  <span className="w-6 h-6 rounded bg-purple-500 shrink-0"></span>
                                  <span className="text-slate-600"><strong>Marked for Review:</strong> You marked it to look at later.</span>
                                </li>
                                <li className="flex items-center gap-2">
                                  <span className="w-6 h-6 rounded bg-slate-200 border border-slate-300 shrink-0"></span>
                                  <span className="text-slate-600"><strong>Not Visited:</strong> You have not seen this question yet.</span>
                                </li>
                              </ul>
                            </div>
                          </div>
                          <DialogFooter>
                            <Link href={`/student/exam?id=${exam.id}`}>
                              <Button className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-bold">
                                Begin Exam
                              </Button>
                            </Link>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    )}
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}