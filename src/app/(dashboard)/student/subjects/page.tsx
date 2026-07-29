"use client";

import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookOpen, CheckCircle2, Award, Clock } from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";
import { getAssignedSubjectsForStudent, type StreamType } from "@/lib/streams";

export default function StudentSubjectsPage() {
  const { user } = useAuthStore();
  const studentGrade = (user as unknown as Record<string, unknown>)?.grade || "6";
  const studentStream = ((user as unknown as Record<string, unknown>)?.stream || "pcm") as StreamType;

  const assignedSubjects = getAssignedSubjectsForStudent(String(studentGrade), studentStream);

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-black text-slate-900 font-display">My Assigned Subjects</h1>
        <p className="text-xs text-slate-500 mt-1">
          Grade {String(studentGrade)} · Stream: <span className="font-extrabold uppercase text-indigo-600">{String(studentStream)}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
        {assignedSubjects.map((sub, i) => (
          <motion.div
            key={sub.code}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Card className="figma-card p-5 bg-white border border-slate-200 rounded-3xl hover:border-indigo-300 transition-all flex flex-col justify-between h-44">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="h-9 w-9 rounded-2xl bg-indigo-50 text-indigo-600 font-bold flex items-center justify-center">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  {sub.isOptional ? (
                    <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200">
                      Optional
                    </Badge>
                  ) : (
                    <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px] uppercase font-bold">
                      Core
                    </Badge>
                  )}
                </div>
                <h3 className="font-extrabold text-base text-slate-900 font-display">{sub.name}</h3>
                <p className="text-xs text-slate-400 font-mono mt-0.5">{sub.code}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-slate-600">
                <span className="flex items-center gap-1 text-emerald-600">
                  <CheckCircle2 className="h-3.5 w-3.5" /> 82% Avg Score
                </span>
                <span className="text-slate-400 font-normal">3 Exams Done</span>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
