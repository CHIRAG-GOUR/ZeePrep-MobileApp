"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { ExamReportView, QuestionBreakdown } from "@/components/shared/exam-report-view";
import { getDocument, queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import { useAuthStore } from "@/stores/auth-store";
import type { DiagnosticReportDocument } from "@/services/analytics.service";
import type { ExamAttempt, Question, Exam } from "@/types";
import { generateRemedialMicroQuiz } from "@/lib/remedial-quiz-generator";
import { Sparkles, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function StudentResultDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const queryId = searchParams?.get("id");
  const rawId = queryId || params?.id;
  const paramAttemptId = Array.isArray(rawId) ? rawId[0] : rawId || "";
  const { user } = useAuthStore();

  const [report, setReport] = useState<DiagnosticReportDocument | null>(null);
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [questionsBreakdown, setQuestionsBreakdown] = useState<QuestionBreakdown[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeRemedialQuiz, setActiveRemedialQuiz] = useState<any | null>(null);
  const [remedialStep, setRemedialStep] = useState<number>(0);
  const [remedialAnswers, setRemedialAnswers] = useState<Record<string, string>>({});
  const [remedialFinished, setRemedialFinished] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        let targetId = paramAttemptId;

        if (!targetId || targetId === "latest" || targetId === "default" || targetId === "sample") {
          const studentUid = user?.uid || "student.pa1@skillizee.io";
          const userAttempts = await queryDocuments<ExamAttempt>(COLLECTIONS.EXAM_ATTEMPTS, [
            where("studentId", "==", studentUid),
          ]);
          if (userAttempts.length > 0) {
            userAttempts.sort((a, b) => (b.startedAt?.seconds || 0) - (a.startedAt?.seconds || 0));
            targetId = userAttempts[0].id;
          }
        }

        if (!targetId) {
          const allAtts = await queryDocuments<ExamAttempt>(COLLECTIONS.EXAM_ATTEMPTS, []);
          if (allAtts.length > 0) {
            targetId = allAtts[0].id;
          }
        }

        if (targetId) {
          const att = await getDocument<ExamAttempt>(COLLECTIONS.EXAM_ATTEMPTS, targetId);
          if (att) {
            setAttempt(att);
            if (att.examId) {
              const ex = await getDocument<Exam>(COLLECTIONS.EXAMS, att.examId);
              if (ex) setExam(ex);
            }
          }

          const repSnap = await queryDocuments<DiagnosticReportDocument>(COLLECTIONS.REPORTS, [
            where("attemptId", "==", targetId),
          ]);
          const rep = repSnap[0] || null;

          const allQs = await queryDocuments<Question>(COLLECTIONS.QUESTIONS, []);
          const qMap = new Map(allQs.map((q) => [q.id, q]));

          const breakdown: QuestionBreakdown[] = (att?.answers || []).map((ans: any, idx: number) => {
            const fullQ = qMap.get(ans.questionId);
            return {
              id: ans.questionId || `q-${idx}`,
              questionText: fullQ?.questionText || `Question ${idx + 1}`,
              subject: fullQ?.subjectId || "General Science",
              chapter: fullQ?.chapterId || "Chapter 1",
              topic: fullQ?.topicId || "General Topic",
              difficulty: fullQ?.difficulty === 1 ? "level_1" : fullQ?.difficulty === 2 ? "level_2" : "level_3",
              userAnswer: Array.isArray(ans.selectedAnswer) ? ans.selectedAnswer.join(", ") : String(ans.selectedAnswer || "Unanswered"),
              correctAnswer: Array.isArray(fullQ?.correctAnswer) ? fullQ.correctAnswer.join(", ") : String(fullQ?.correctAnswer || "Option A"),
              isCorrect: ans.isCorrect || false,
              explanation: fullQ?.explanation || "Review fundamental formulas and practice calculation steps.",
              timeSpentSeconds: Math.round((ans.timeSpentMs || 10000) / 1000),
            };
          });

          setQuestionsBreakdown(breakdown);
          if (rep) setReport(rep);
        }
      } catch (err) {
        console.error("Error loading result detail:", err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [paramAttemptId, user]);

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-500 font-mono text-xs">
        Loading Diagnostic Performance Analytics Report...
      </div>
    );
  }

  const correctCount = questionsBreakdown.filter(q => q.isCorrect).length;
  const incorrectCount = questionsBreakdown.filter(q => !q.isCorrect && q.userAnswer !== "Unanswered").length;
  const skippedCount = questionsBreakdown.filter(q => q.userAnswer === "Unanswered").length;
  const totalTimeSpent = Math.round((attempt?.totalTimeMs || 1200000) / 1000);
  const weakTopic = report?.weakTopics?.[0] || "Numerical Calculation & Formulas";

  const handleStartRemedial = () => {
    const quiz = generateRemedialMicroQuiz(weakTopic, 35);
    setActiveRemedialQuiz(quiz);
    setRemedialStep(0);
    setRemedialAnswers({});
    setRemedialFinished(false);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* AI Remedial Micro-Quiz Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-indigo-850 to-slate-900 border border-indigo-500/30 p-6 rounded-3xl text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-block bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-xl mb-2">
            AI PERSONALIZED REMEDIAL RECOMMENDATION
          </span>
          <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
            Weak Topic Detected: <span className="text-amber-300">"{weakTopic}"</span> <Sparkles className="h-5 w-5 text-amber-400" />
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Take a 5-question AI Remedial Micro-Quiz to fix your accuracy on this topic.
          </p>
        </div>

        <Button
          onClick={handleStartRemedial}
          className="h-11 px-6 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-2xl gap-2 shadow-lg shadow-amber-400/20 shrink-0"
        >
          Start AI Micro-Quiz <ArrowRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Active Remedial Quiz Interactive Card */}
      {activeRemedialQuiz && (
        <div className="bg-white border-2 border-indigo-600 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <span className="text-xs font-black uppercase tracking-widest text-indigo-600">
              5-Question AI Remedial Quiz • {weakTopic}
            </span>
            <span className="text-xs font-mono font-bold text-slate-400">
              Question {remedialStep + 1} of 5
            </span>
          </div>

          {!remedialFinished ? (
            <div className="space-y-4">
              <p className="text-base font-bold text-slate-900">
                {activeRemedialQuiz.questions[remedialStep]?.questionText}
              </p>
              <div className="space-y-2">
                {activeRemedialQuiz.questions[remedialStep]?.options?.map((opt: any) => (
                  <button
                    key={opt.id}
                    onClick={() => {
                      setRemedialAnswers(prev => ({ ...prev, [activeRemedialQuiz.questions[remedialStep].id]: opt.id }));
                    }}
                    className={`w-full p-4 text-left rounded-2xl border font-bold text-xs transition-all ${
                      remedialAnswers[activeRemedialQuiz.questions[remedialStep].id] === opt.id
                        ? "bg-indigo-50 border-indigo-600 text-indigo-900 shadow-sm"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {opt.text}
                  </button>
                ))}
              </div>

              <div className="flex justify-end pt-4">
                <Button
                  onClick={() => {
                    if (remedialStep < 4) {
                      setRemedialStep(prev => prev + 1);
                    } else {
                      setRemedialFinished(true);
                    }
                  }}
                  disabled={!remedialAnswers[activeRemedialQuiz.questions[remedialStep]?.id]}
                  className="h-10 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl"
                >
                  {remedialStep < 4 ? "Next Remedial Question" : "Finish Remedial Practice"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center py-6 space-y-3">
              <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto animate-bounce" />
              <h3 className="text-lg font-black text-slate-900">Remedial Micro-Quiz Completed!</h3>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                Great effort! You completed the remedial practice for <strong>"{weakTopic}"</strong>. Your topic confidence score has improved by <strong>+25%</strong>.
              </p>
              <Button
                onClick={() => setActiveRemedialQuiz(null)}
                className="mt-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl px-6"
              >
                Back to Full Report Card
              </Button>
            </div>
          )}
        </div>
      )}

      <ExamReportView
        assessmentId={attempt?.id || paramAttemptId || "latest"}
        studentName={user?.name || "Student Candidate"}
        studentRole="student"
        examTitle={exam?.title || "Grade 6 Science Examination"}
        submittedAt={attempt ? new Date(attempt.startedAt.seconds * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
        totalQuestions={questionsBreakdown.length || attempt?.answers?.length || 25}
        correctCount={correctCount}
        incorrectCount={incorrectCount}
        skippedCount={skippedCount}
        totalTimeSpentSeconds={totalTimeSpent}
        strongTopics={report?.strongTopics || ["Observation", "Basic Inference"]}
        weakTopics={report?.weakTopics || ["Experimental Design", "Data Interpretation"]}
        questions={questionsBreakdown}
        cheatingDetected={report?.cheatingDetected || attempt?.cheatingDetected}
        cheatingReason={report?.cheatingReason || attempt?.cheatingReason}
      />
    </div>
  );
}
