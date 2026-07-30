"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ExamReportView, QuestionBreakdown } from "@/components/shared/exam-report-view";
import { getDocument, queryDocuments, COLLECTIONS } from "@/lib/firestore";
import { convertSeedToQuestions } from "@/lib/seed-data";
import { useAuthStore } from "@/stores/auth-store";
import type { DiagnosticReportDocument } from "@/services/analytics.service";
import type { ExamAttempt, Question, Exam } from "@/types";

export default function StudentResultDetailPage() {
  const params = useParams();
  const rawId = params?.id;
  const attemptId = Array.isArray(rawId) ? rawId[0] : rawId || "";
  const { user } = useAuthStore();

  const [report, setReport] = useState<DiagnosticReportDocument | null>(null);
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [questionsBreakdown, setQuestionsBreakdown] = useState<QuestionBreakdown[]>([]);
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

        if (att && att.answers) {
           const allQ = await queryDocuments<Question>(COLLECTIONS.QUESTIONS, []);
           const seedQ = convertSeedToQuestions();
           
           if (att.examId) {
             const ex = await getDocument<Exam>(COLLECTIONS.EXAMS, att.examId);
             setExam(ex);
           }

           const breakdown: QuestionBreakdown[] = att.answers.map(ans => {
             let q = allQ.find(q => q.id === ans.questionId);
             if (!q) {
               q = seedQ.find(q => q.id === ans.questionId);
             }
             return {
                id: ans.questionId,
                questionText: q?.questionText || "Unknown Question",
                subject: q?.subjectId || "Science",
                chapter: q?.chapterId || "Chapter",
                topic: q?.topicId || "Topic",
                difficulty: Number(q?.difficulty) === 1 ? "level_1" : Number(q?.difficulty) === 2 ? "level_2" : "level_3",
                userAnswer: Array.isArray(ans.selectedAnswer) ? ans.selectedAnswer.join(", ") : (ans.selectedAnswer || "Not Answered"),
                correctAnswer: Array.isArray(q?.correctAnswer) ? q.correctAnswer.join(", ") : (q?.correctAnswer || ""),
                isCorrect: ans.isCorrect,
                timeSpentSeconds: Math.round((ans.timeSpentMs || 0) / 1000)
             };
           });
           setQuestionsBreakdown(breakdown);
        }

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

  let level1Acc = 0;
  let level2Acc = 0;
  let level3Acc = 0;
  if (questionsBreakdown.length > 0) {
     const calcAcc = (level: string) => {
        const levelQs = questionsBreakdown.filter(q => q.difficulty === level);
        if (levelQs.length === 0) return 0;
        const correct = levelQs.filter(q => q.isCorrect).length;
        return Math.round((correct / levelQs.length) * 100);
     };
     level1Acc = calcAcc("level_1");
     level2Acc = calcAcc("level_2");
     level3Acc = calcAcc("level_3");
  }

  return (
    <ExamReportView
      assessmentId={attemptId}
      studentName={studentName}
      studentRole={user?.role || "student"}
      examTitle={exam?.title || "Mock Examination"}
      totalQuestions={report?.totalQuestions || attempt?.answers.length || 0}
      correctCount={report?.correct || attempt?.correctCount || 0}
      incorrectCount={report?.incorrect || attempt?.incorrectCount || 0}
      skippedCount={report?.skipped || attempt?.skippedCount || 0}
      totalTimeSpentSeconds={Math.round((report?.totalTimeMs || attempt?.totalTimeMs || 0) / 1000)}
      level1Accuracy={level1Acc}
      level2Accuracy={level2Acc}
      level3Accuracy={level3Acc}
      questions={questionsBreakdown}
      performanceSummary={report?.performanceSummary}
      teacherNotes={report?.teacherNotes}
      overallRemarks={report?.overallRemarks}
    />
  );
}
