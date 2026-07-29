"use client";

import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PlusCircle, BookOpen, Clock, Users, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useAssessments } from "@/hooks/use-assessments";
import { GRADE_6_SCIENCE_EXAM } from "@/lib/seed-data";
import type { Exam } from "@/types";

export default function TeacherAssessmentsPage() {
  const { data: exams = [] } = useAssessments();
  const allExams = exams.length > 0 ? exams : [GRADE_6_SCIENCE_EXAM];

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 font-display">Active Examinations Management</h1>
          <p className="text-xs text-slate-500 mt-1">Review live student exams, cohorts, and scheduled windows</p>
        </div>

        <Link href="/teacher/assessments/create">
          <Button className="h-10 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs gap-1.5 shadow-md">
            <PlusCircle className="h-4 w-4" /> Create New Exam
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {allExams.map((exam: Exam, i: number) => {
          const gradeTag = ((exam as unknown) as Record<string, unknown>).grade || "6";
          const subjectTag = exam.subjectIds?.[0] || "Science";
          const durationVal = exam.duration || 45;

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
                    <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px] font-extrabold uppercase">
                      Grade {String(gradeTag)} {subjectTag}
                    </Badge>
                    <Badge variant="outline" className="font-mono text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
                      Published
                    </Badge>
                  </div>

                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 font-display leading-snug">{exam.title}</h3>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{exam.description || "Active assessment configured for enrolled cohorts."}</p>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-3 text-xs font-bold text-slate-600">
                    <span className="flex items-center gap-1"><BookOpen className="h-3.5 w-3.5 text-indigo-500" /> 25 Qs</span>
                    <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-purple-500" /> {durationVal} mins</span>
                    <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5 text-emerald-500" /> All Students</span>
                  </div>

                  <Link href="/admin/reports">
                    <Button variant="outline" className="h-9 px-3 rounded-xl font-bold text-xs gap-1">
                      View Reports <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
