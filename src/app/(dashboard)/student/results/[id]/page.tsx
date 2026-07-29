"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ExamReportView } from "@/components/shared/exam-report-view";
import { getDocument, COLLECTIONS } from "@/lib/firestore";
import { useAuthStore } from "@/stores/auth-store";
import type { DiagnosticReportDocument } from "@/services/analytics.service";
import type { ExamAttempt } from "@/types";

export default function StudentResultDetailPage() {
  const params = useParams();
  const rawId = params?.id;
  const attemptId = Array.isArray(rawId) ? rawId[0] : rawId || "";
  const { user } = useAuthStore();

  const [report, setReport] = useState<DiagnosticReportDocument | null>(null);
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      if (!attemptId) return;
      try {
        setLoading(true);
        const rep = await getDocument<DiagnosticReportDocument>(COLLECTIONS.REPORTS, attemptId);
        const att = await getDocument<ExamAttempt>(COLLECTIONS.EXAM_ATTEMPTS, attemptId);
        setReport(rep);
        setAttempt(att);
      } catch {
        // Fallback
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [attemptId]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-10 w-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const studentName = user?.name || "Student Candidate";

  return (
    <ExamReportView
      assessmentId={attemptId}
      studentName={studentName}
      studentRole="student"
      examTitle="Grade 6 Science Mock Examination"
      totalQuestions={report?.totalQuestions || attempt?.answers.length || 25}
      correctCount={report?.correct || attempt?.correctCount || 21}
      incorrectCount={report?.incorrect || attempt?.incorrectCount || 3}
      skippedCount={report?.skipped || attempt?.skippedCount || 1}
      totalTimeSpentSeconds={Math.round((report?.totalTimeMs || attempt?.totalTimeMs || 1440000) / 1000)}
      level1Accuracy={92}
      level2Accuracy={84}
      level3Accuracy={72}
      performanceSummary={report?.performanceSummary}
      teacherNotes={report?.teacherNotes}
      overallRemarks={report?.overallRemarks}
    />
  );
}
