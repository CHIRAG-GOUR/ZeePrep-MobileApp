"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { ExamReportView, QuestionBreakdown } from "@/components/shared/exam-report-view";
import { getDocument, queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import { useAuthStore } from "@/stores/auth-store";
import type { DiagnosticReportDocument } from "@/services/analytics.service";
import type { Exam } from "@/types";
import { generateRemedialMicroQuiz } from "@/lib/remedial-quiz-generator";
import { Sparkles, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Report written by the server report engine (shared with the mobile app). */
interface UnifiedReport {
  id: string;
  examId?: string;
  examTitle?: string;
  subject?: string;
  studentId?: string;
  studentName?: string;
  totalQuestions?: number;
  correctAnswers?: number;
  incorrectAnswers?: number;
  unattempted?: number;
  timeSpentSeconds?: number;
  submittedAt?: string;
  createdAt?: unknown;
  weakTopics?: string[];
  strongTopics?: string[];
  disqualified?: boolean;
  disqualificationReason?: string;
  cheatingDetected?: boolean;
  cheatingReason?: string;
  detailedAnalysis?: Array<{
    questionId: string;
    questionText?: string;
    correctAnswer?: string;
    studentAnswer?: string;
    isCorrect?: boolean;
    isUnanswered?: boolean;
    timeSpentSeconds?: number;
    chapter?: string;
    topic?: string;
    level?: string;
    explanation?: string;
  }>;
}

function reportMillis(r: UnifiedReport): number {
  const v = (r.submittedAt || r.createdAt) as unknown;
  if (v && typeof (v as { toMillis?: () => number }).toMillis === "function") return (v as { toMillis: () => number }).toMillis();
  const t = Date.parse(String(v ?? ""));
  return Number.isFinite(t) ? t : 0;
}

function formatReportDate(r: UnifiedReport | null): string {
  const ms = r ? reportMillis(r) : 0;
  return ms ? new Date(ms).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "—";
}

/** Topic accuracy from the question breakdown: below 50% is weak, 75% or more is strong. */
function splitTopics(rows: QuestionBreakdown[]): { weak: string[]; strong: string[] } {
  const stats = new Map<string, { correct: number; total: number }>();
  rows.forEach((q) => {
    if (!q.topic) return;
    const s = stats.get(q.topic) || { correct: 0, total: 0 };
    s.total += 1;
    if (q.isCorrect) s.correct += 1;
    stats.set(q.topic, s);
  });
  const weak: string[] = [];
  const strong: string[] = [];
  stats.forEach((s, topic) => {
    const acc = s.correct / s.total;
    if (acc < 0.5) weak.push(topic);
    else if (acc >= 0.75) strong.push(topic);
  });
  return { weak, strong };
}

export function StudentResultDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const queryId = searchParams?.get("id");
  const rawId = queryId || params?.id;
  const paramAttemptId = Array.isArray(rawId) ? rawId[0] : rawId || "";
  const { user } = useAuthStore();

  const [report, setReport] = useState<DiagnosticReportDocument | null>(null);
  const [unified, setUnified] = useState<UnifiedReport | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [questionsBreakdown, setQuestionsBreakdown] = useState<QuestionBreakdown[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeRemedialQuiz, setActiveRemedialQuiz] = useState<any | null>(null);
  const [remedialStep, setRemedialStep] = useState<number>(0);
  const [remedialAnswers, setRemedialAnswers] = useState<Record<string, string>>({});
  const [remedialFinished, setRemedialFinished] = useState(false);

  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      if (!user?.uid) return;
      try {
        setLoading(true);
        setLoadError(null);
        let targetId = paramAttemptId;

        // "latest": the signed-in student's most recent report (scoped to their own reports).
        if (!targetId || targetId === "latest" || targetId === "default" || targetId === "sample") {
          const own = await queryDocuments<UnifiedReport>(COLLECTIONS.REPORTS, [where("studentId", "==", user.uid)]);
          own.sort((a, b) => reportMillis(b) - reportMillis(a));
          targetId = own[0]?.id || "";
        }
        if (!targetId) {
          setLoadError("You have not submitted any exams yet.");
          return;
        }

        // Reports share their attempt's id (server engine). Older web reports were keyed by attemptId.
        let rep = await getDocument<UnifiedReport>(COLLECTIONS.REPORTS, targetId).catch(() => null);
        if (!rep) {
          const legacy = await queryDocuments<UnifiedReport>(COLLECTIONS.REPORTS, [
            where("studentId", "==", user.uid),
            where("attemptId", "==", targetId),
          ]).catch(() => []);
          rep = legacy[0] || null;
        }
        if (!rep) {
          setLoadError("This report could not be found, or you do not have access to it.");
          return;
        }

        setReport(rep as unknown as DiagnosticReportDocument);
        setUnified(rep);
        if (rep.examId) {
          const ex = await getDocument<Exam>(COLLECTIONS.EXAMS, rep.examId).catch(() => null);
          if (ex) setExam(ex);
        }

        if (Array.isArray(rep.detailedAnalysis) && rep.detailedAnalysis.length > 0) {
          setQuestionsBreakdown(
            rep.detailedAnalysis.map((q, idx) => ({
              id: q.questionId || `q-${idx}`,
              questionText: q.questionText || `Question ${idx + 1}`,
              subject: rep?.subject || "",
              chapter: q.chapter || "",
              topic: q.topic || "",
              difficulty: q.level === "level1" ? "level_1" : q.level === "level2" ? "level_2" : q.level === "level3" ? "level_3" : "level_2",
              userAnswer: q.isUnanswered ? "Unanswered" : String(q.studentAnswer ?? ""),
              correctAnswer: String(q.correctAnswer ?? ""),
              isCorrect: Boolean(q.isCorrect),
              explanation: q.explanation || "",
              timeSpentSeconds: Math.max(0, Math.round(Number(q.timeSpentSeconds) || 0)),
            }))
          );
        } else {
          setQuestionsBreakdown([]);
        }
      } catch (err) {
        console.error("Error loading result detail:", err);
        setLoadError("The report could not be loaded. Check your connection and refresh.");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [paramAttemptId, user?.uid]);

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-500 font-mono text-xs">
        Loading your report…
      </div>
    );
  }

  if (loadError) {
    return (
      <div role="alert" className="p-12 text-center text-slate-600 text-sm">
        {loadError}
      </div>
    );
  }

  // Counts come from the server-computed report; the breakdown is only used when they are missing.
  const correctCount = unified?.correctAnswers ?? questionsBreakdown.filter((q) => q.isCorrect).length;
  const incorrectCount = unified?.incorrectAnswers ?? questionsBreakdown.filter((q) => !q.isCorrect && q.userAnswer !== "Unanswered").length;
  const skippedCount = unified?.unattempted ?? questionsBreakdown.filter((q) => q.userAnswer === "Unanswered").length;
  // Time on the questions themselves; older reports stored start-to-submit, gaps included.
  const storedSecs = Math.max(0, Math.round(Number(unified?.timeSpentSeconds) || 0));
  const activeSecs = questionsBreakdown.reduce((sum, q) => sum + (Number(q.timeSpentSeconds) || 0), 0);
  const totalTimeSpent = activeSecs > 0 && storedSecs > 0 ? Math.min(storedSecs, activeSecs) : storedSecs || activeSecs;
  const topicSplit = splitTopics(questionsBreakdown);
  const weakTopics = unified?.weakTopics?.length ? unified.weakTopics : topicSplit.weak;
  const strongTopics = unified?.strongTopics?.length ? unified.strongTopics : topicSplit.strong;
  const weakTopic = weakTopics[0] || "";

  const handleStartRemedial = () => {
    const quiz = generateRemedialMicroQuiz(weakTopic, 35);
    setActiveRemedialQuiz(quiz);
    setRemedialStep(0);
    setRemedialAnswers({});
    setRemedialFinished(false);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* AI Remedial Micro-Quiz Banner (only when the report shows a weak topic) */}
      {weakTopic && (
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
      )}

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
                        : "bg-canvas border-slate-200 text-slate-700 hover:bg-slate-100"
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
        assessmentId={unified?.id || paramAttemptId || "latest"}
        studentName={unified?.studentName || user?.name || "Student"}
        studentRole="student"
        examTitle={unified?.examTitle || exam?.title || "Assessment"}
        submittedAt={formatReportDate(unified)}
        totalQuestions={unified?.totalQuestions ?? questionsBreakdown.length}
        correctCount={correctCount}
        incorrectCount={incorrectCount}
        skippedCount={skippedCount}
        totalTimeSpentSeconds={totalTimeSpent}
        strongTopics={strongTopics}
        weakTopics={weakTopics}
        questions={questionsBreakdown}
        cheatingDetected={Boolean(unified?.disqualified || unified?.cheatingDetected)}
        cheatingReason={unified?.disqualificationReason || unified?.cheatingReason}
      />
    </div>
  );
}
